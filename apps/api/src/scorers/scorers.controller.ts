import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { RoleName } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { AuthUser, CurrentUser, ResponseMessage, Roles } from '../common/decorators';

@Controller('scorers')
export class ScorersController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Dedicated endpoint for logged-in Scorers:
   * returns ONLY matches assigned to this scorer.
   */
  @Roles(RoleName.SCORER)
  @Get('my-matches')
  @ResponseMessage('Assigned matches retrieved.')
  async getMyMatches(@CurrentUser() user: AuthUser) {
    return this.prisma.match.findMany({
      where: {
        deletedAt: null,
        assignedScorerId: user.id,
      },
      include: {
        tournament: { select: { id: true, name: true, location: true, format: true } },
        teamA: { select: { id: true, name: true, shortName: true } },
        teamB: { select: { id: true, name: true, shortName: true } },
        innings: { orderBy: { inningsNumber: 'asc' } },
      },
      orderBy: [{ status: 'asc' }, { scheduledAt: 'desc' }],
    });
  }

  /**
   * Organizer lists scorers created inside their own organization.
   */
  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Get()
  @ResponseMessage('Scorers retrieved.')
  async list(@CurrentUser() user: AuthUser) {
    const where: Record<string, unknown> = {
      deletedAt: null,
      role: { name: RoleName.SCORER },
    };
    if (user.role !== RoleName.SUPER_ADMIN) {
      where.createdByOrganizerId = user.id;
    }

    const scorers = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isSuspended: true,
        lastLoginAt: true,
        createdAt: true,
        assignedMatches: {
          where: { deletedAt: null },
          select: {
            id: true,
            status: true,
            roundName: true,
            teamA: { select: { shortName: true } },
            teamB: { select: { shortName: true } },
          },
          orderBy: { scheduledAt: 'desc' },
          take: 10,
        },
        _count: { select: { assignedMatches: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return scorers;
  }

  /**
   * Organizer creates a scorer account (no self-signup for scorers).
   */
  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post()
  @ResponseMessage('Scorer added successfully.')
  async create(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      fullName: string;
      email: string;
      phone?: string;
      password: string;
    },
  ) {
    if (!body.fullName?.trim() || !body.email?.trim() || !body.password || body.password.length < 8) {
      throw new ConflictException('Provide full name, valid email, and a password of at least 8 characters.');
    }

    const emailNormalized = body.email.trim().toLowerCase();
    const existingEmail = await this.prisma.user.findUnique({ where: { email: emailNormalized } });
    if (existingEmail) {
      throw new ConflictException('An account with this email already exists.');
    }

    const phoneNormalized = body.phone?.trim() || null;
    if (phoneNormalized) {
      const existingPhone = await this.prisma.user.findUnique({ where: { phone: phoneNormalized } });
      if (existingPhone) {
        throw new ConflictException('An account with this mobile number already exists.');
      }
    }

    let role = await this.prisma.role.findUnique({ where: { name: RoleName.SCORER } });
    if (!role) {
      role = await this.prisma.role.create({
        data: { name: RoleName.SCORER, description: 'Authorized live match scorer' },
      });
    }

    const passwordHash = await bcrypt.hash(body.password, 10);

    const scorer = await this.prisma.user.create({
      data: {
        fullName: body.fullName.trim(),
        email: emailNormalized,
        phone: phoneNormalized,
        passwordHash,
        roleId: role.id,
        createdByOrganizerId: user.id,
        isEmailVerified: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isSuspended: true,
        createdAt: true,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'SCORER_CREATED',
        entityType: 'User',
        entityId: scorer.id,
        metadata: { email: scorer.email },
      },
    });

    return scorer;
  }

  /**
   * Organizer updates scorer details or resets password.
   */
  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Patch(':id')
  @ResponseMessage('Scorer updated successfully.')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { fullName?: string; phone?: string | null; password?: string; isSuspended?: boolean },
  ) {
    const existing = await this.prisma.user.findFirst({
      where: { id, deletedAt: null, role: { name: RoleName.SCORER } },
    });
    if (!existing) throw new NotFoundException('Scorer not found.');
    if (existing.createdByOrganizerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only manage scorers in your own organization.');
    }

    const data: Record<string, unknown> = {};
    if (body.fullName?.trim()) data.fullName = body.fullName.trim();
    if (body.phone !== undefined) data.phone = body.phone ? body.phone.trim() : null;
    if (typeof body.isSuspended === 'boolean') data.isSuspended = body.isSuspended;
    if (body.password && body.password.length >= 8) {
      data.passwordHash = await bcrypt.hash(body.password, 10);
    }

    return this.prisma.user.update({
      where: { id },
      data,
      select: { id: true, fullName: true, email: true, phone: true, isSuspended: true },
    });
  }

  /**
   * Organizer deletes/archives a scorer and unassigns them from matches.
   */
  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Scorer removed.')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const existing = await this.prisma.user.findFirst({
      where: { id, deletedAt: null, role: { name: RoleName.SCORER } },
    });
    if (!existing) throw new NotFoundException('Scorer not found.');
    if (existing.createdByOrganizerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only remove scorers in your own organization.');
    }

    await this.prisma.$transaction([
      this.prisma.match.updateMany({ where: { assignedScorerId: id }, data: { assignedScorerId: null } }),
      this.prisma.user.update({ where: { id }, data: { deletedAt: new Date(), isSuspended: true } }),
    ]);

    return { deleted: true };
  }
}
