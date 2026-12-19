import { BadRequestException, ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { BillingCycle, PlanCode, RoleName, SubscriptionStatus } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { CryptoService } from '../common/crypto.service';
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './auth.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly crypto: CryptoService,
  ) {}

  private accessSecret() {
    return process.env.JWT_ACCESS_SECRET || 'cricnexa-dev-access-secret-min-32-chars';
  }

  private refreshSecret() {
    return process.env.JWT_REFRESH_SECRET || 'cricnexa-dev-refresh-secret-min-32-chars';
  }

  async issueTokens(userId: string, email: string, role: RoleName, userAgent?: string, ipAddress?: string) {
    const accessToken = this.jwtService.sign(
      { sub: userId, email, role },
      { secret: this.accessSecret(), expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as '15m' },
    );
    const rawRefresh = this.crypto.randomToken(40);
    const tokenHash = this.crypto.sha256(rawRefresh);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: { userId, tokenHash, userAgent, ipAddress, expiresAt },
    });

    return { accessToken, refreshToken: rawRefresh, expiresAt };
  }

  async register(dto: RegisterDto, userAgent?: string, ipAddress?: string) {
    const emailNormalized = dto.email.trim().toLowerCase();
    const existingEmail = await this.prisma.user.findUnique({ where: { email: emailNormalized } });
    if (existingEmail) {
      throw new ConflictException('An account with this email already exists.');
    }

    const phoneNormalized = dto.phone?.trim() || null;
    if (phoneNormalized) {
      const existingPhone = await this.prisma.user.findUnique({ where: { phone: phoneNormalized } });
      if (existingPhone) {
        throw new ConflictException('An account with this mobile number already exists.');
      }
    }

    // Never allow self-registration as SUPER_ADMIN or SCORER (scorers are created by Organizers)
    const requestedRole = dto.role === RoleName.VIEWER ? RoleName.VIEWER : RoleName.ORGANIZER;

    let role = await this.prisma.role.findUnique({ where: { name: requestedRole } });
    if (!role) {
      role = await this.prisma.role.create({
        data: { name: requestedRole, description: `${requestedRole} role` },
      });
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName: dto.fullName.trim(),
          email: emailNormalized,
          phone: phoneNormalized,
          passwordHash,
          roleId: role.id,
        },
        include: { role: true },
      });

      if (requestedRole === RoleName.ORGANIZER) {
        await tx.organizerProfile.create({
          data: {
            userId: created.id,
            organizationName: dto.organizationName?.trim() || `${created.fullName}'s Cricket Club`,
          },
        });
      }

      // Assign FREE plan by default
      const freePlan = await tx.subscriptionPlan.findUnique({ where: { code: PlanCode.FREE } });
      if (freePlan) {
        await tx.subscription.create({
          data: {
            userId: created.id,
            planId: freePlan.id,
            billingCycle: BillingCycle.MONTHLY,
            status: SubscriptionStatus.ACTIVE,
            currentPeriodStart: new Date(),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: created.id,
          action: 'USER_REGISTERED',
          entityType: 'User',
          entityId: created.id,
          ipAddress,
          userAgent,
        },
      });

      return created;
    });

    // Generate email verification token
    const rawVerify = this.crypto.randomToken(24);
    await this.prisma.verificationToken.create({
      data: {
        userId: user.id,
        purpose: 'EMAIL_VERIFY',
        tokenHash: this.crypto.sha256(rawVerify),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(`[DEV] Email verification token for ${user.email}: ${rawVerify}`);
    }

    const tokens = await this.issueTokens(user.id, user.email, user.role.name, userAgent, ipAddress);
    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role.name,
        isEmailVerified: user.isEmailVerified,
      },
      tokens,
      ...(process.env.NODE_ENV !== 'production' ? { devVerificationToken: rawVerify } : {}),
    };
  }

  async login(dto: LoginDto, userAgent?: string, ipAddress?: string) {
    const identifier = dto.identifier.trim();
    const isEmail = identifier.includes('@');

    const user = await this.prisma.user.findFirst({
      where: isEmail ? { email: identifier.toLowerCase(), deletedAt: null } : { phone: identifier, deletedAt: null },
      include: { role: true, organizerProfile: true },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials.');
    }
    if (user.isSuspended) {
      throw new UnauthorizedException(user.suspendedReason || 'Account is suspended.');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await this.issueTokens(user.id, user.email, user.role.name, userAgent, ipAddress);

    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role.name,
        isEmailVerified: user.isEmailVerified,
        isPhoneVerified: user.isPhoneVerified,
        organizerProfile: user.organizerProfile,
      },
      tokens,
    };
  }

  async refresh(rawToken: string, userAgent?: string, ipAddress?: string) {
    if (!rawToken) throw new UnauthorizedException('Refresh token is required.');
    const tokenHash = this.crypto.sha256(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { role: true } } },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || stored.user.isSuspended) {
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }

    // Rotate refresh token
    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    const tokens = await this.issueTokens(
      stored.user.id,
      stored.user.email,
      stored.user.role.name,
      userAgent,
      ipAddress,
    );
    return { tokens };
  }

  async logout(rawRefreshToken?: string) {
    if (rawRefreshToken) {
      const tokenHash = this.crypto.sha256(rawRefreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { loggedOut: true };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
    if (!user) {
      // Do not leak account existence
      return { requested: true };
    }
    const raw = this.crypto.randomToken(24);
    await this.prisma.verificationToken.create({
      data: {
        userId: user.id,
        purpose: 'PASSWORD_RESET',
        tokenHash: this.crypto.sha256(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(`[DEV] Password reset token for ${user.email}: ${raw}`);
    }
    return {
      requested: true,
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: raw } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.crypto.sha256(dto.token.trim());
    const record = await this.prisma.verificationToken.findFirst({
      where: {
        tokenHash,
        purpose: 'PASSWORD_RESET',
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!record) throw new BadRequestException('Invalid or expired password reset token.');

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      this.prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.refreshToken.updateMany({ where: { userId: record.userId }, data: { revokedAt: new Date() } }),
    ]);

    return { reset: true };
  }

  async verifyEmail(rawToken: string) {
    const tokenHash = this.crypto.sha256(rawToken.trim());
    const record = await this.prisma.verificationToken.findFirst({
      where: { tokenHash, purpose: 'EMAIL_VERIFY', usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!record) throw new BadRequestException('Invalid or expired verification token.');
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { isEmailVerified: true } }),
      this.prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);
    return { verified: true };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: true,
        organizerProfile: true,
        subscriptions: {
          where: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { plan: true },
        },
      },
    });
    if (!user) throw new UnauthorizedException('User not found.');
    const activeSub = user.subscriptions[0] ?? null;
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      role: user.role.name,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      organizerProfile: user.organizerProfile,
      activeSubscription: activeSub,
      createdAt: user.createdAt,
    };
  }
}
