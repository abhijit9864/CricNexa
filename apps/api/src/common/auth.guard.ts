import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { RoleName } from '@cricnexa/database';
import { PrismaService } from './prisma.service';
import { AuthUser, IS_PUBLIC_KEY, ROLES_KEY } from './decorators';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const req = context.switchToHttp().getRequest();
    const authHeader: string | undefined = req.headers?.authorization;
    const cookieToken: string | undefined = req.cookies?.cn_access_token;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : cookieToken;

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Authentication required. Please log in.');
    }

    try {
      const payload = this.jwtService.verify<{ sub: string; email: string; role: RoleName }>(token, {
        secret: process.env.JWT_ACCESS_SECRET || 'cricnexa-dev-access-secret-min-32-chars',
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { role: true },
      });
      if (!user || user.deletedAt) {
        if (isPublic) return true;
        throw new UnauthorizedException('Account not found.');
      }
      if (user.isSuspended) {
        throw new ForbiddenException(user.suspendedReason || 'Your account has been suspended.');
      }
      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role.name,
      };
      req.user = authUser;
      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      if (isPublic) return true;
      throw new UnauthorizedException('Invalid or expired session token.');
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<RoleName[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const req = context.switchToHttp().getRequest();
    const user: AuthUser | undefined = req.user;
    if (!user) throw new UnauthorizedException('Authentication required.');

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException('You do not have permission to perform this action.');
    }
    return true;
  }
}
