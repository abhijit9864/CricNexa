import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Prisma, RoleName } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { AuthUser, CurrentUser, ResponseMessage, Roles } from '../common/decorators';

@Roles(RoleName.SUPER_ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  @ResponseMessage('Admin platform overview retrieved.')
  async getOverview() {
    const [
      usersCount,
      tournamentsCount,
      matchesCount,
      liveMatchesCount,
      paymentsAgg,
      activeStreams,
      recentAudit,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.tournament.count({ where: { deletedAt: null } }),
      this.prisma.match.count({ where: { deletedAt: null } }),
      this.prisma.match.count({ where: { deletedAt: null, status: 'LIVE' } }),
      this.prisma.payment.aggregate({ where: { status: 'CAPTURED' }, _sum: { amountInr: true }, _count: true }),
      this.prisma.cameraStream.count({ where: { status: 'LIVE' } }),
      this.prisma.auditLog.findMany({
        include: { actor: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    return {
      usersCount,
      tournamentsCount,
      matchesCount,
      liveMatchesCount,
      revenueInr: paymentsAgg._sum.amountInr ?? 0,
      successfulPaymentsCount: paymentsAgg._count,
      activeStreams,
      recentAudit,
    };
  }

  @Get('users')
  @ResponseMessage('Users list retrieved.')
  async listUsers() {
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isSuspended: true,
        suspendedReason: true,
        isEmailVerified: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { name: true } },
        subscriptions: {
          where: { status: 'ACTIVE' },
          take: 1,
          include: { plan: { select: { code: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Patch('users/:id/suspend')
  @ResponseMessage('User suspension status updated.')
  async toggleSuspend(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() body: { isSuspended: boolean; reason?: string },
  ) {
    const user = await this.prisma.user.update({
      where: { id },
      data: { isSuspended: body.isSuspended, suspendedReason: body.isSuspended ? body.reason || 'Suspended by administrator' : null },
      select: { id: true, email: true, isSuspended: true, suspendedReason: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: body.isSuspended ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED',
        entityType: 'User',
        entityId: id,
        metadata: { reason: body.reason },
      },
    });
    return user;
  }

  @Get('plans')
  @ResponseMessage('Configurable subscription plans retrieved.')
  async listPlans() {
    return this.prisma.subscriptionPlan.findMany({ orderBy: { monthlyPriceInr: 'asc' } });
  }

  @Patch('plans/:id')
  @ResponseMessage('Subscription plan updated.')
  async updatePlan(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const updated = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(typeof body.monthlyPriceInr === 'number' ? { monthlyPriceInr: body.monthlyPriceInr } : {}),
        ...(typeof body.annualPriceInr === 'number' ? { annualPriceInr: body.annualPriceInr } : {}),
        ...(body.maxActiveTournaments !== undefined ? { maxActiveTournaments: body.maxActiveTournaments === null ? null : Number(body.maxActiveTournaments) } : {}),
        ...(body.maxTeamsPerTournament !== undefined ? { maxTeamsPerTournament: body.maxTeamsPerTournament === null ? null : Number(body.maxTeamsPerTournament) } : {}),
        ...(body.maxPlayersPerTeam !== undefined ? { maxPlayersPerTeam: body.maxPlayersPerTeam === null ? null : Number(body.maxPlayersPerTeam) } : {}),
        ...(typeof body.maxSimultaneousCameras === 'number' ? { maxSimultaneousCameras: body.maxSimultaneousCameras } : {}),
        ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
      },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'PLAN_UPDATED',
        entityType: 'SubscriptionPlan',
        entityId: id,
        metadata: body as Prisma.InputJsonValue,
      },
    });
    return updated;
  }

  @Get('payments')
  @ResponseMessage('Payment transactions retrieved.')
  async listPayments() {
    return this.prisma.payment.findMany({
      include: { user: { select: { fullName: true, email: true } }, invoice: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Get('streams')
  @ResponseMessage('Camera streams monitoring list retrieved.')
  async listStreams() {
    return this.prisma.cameraStream.findMany({
      include: {
        match: { select: { id: true, status: true, teamA: { select: { name: true } }, teamB: { select: { name: true } } } },
        sources: { select: { id: true, label: true, type: true, status: true, isPrimary: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  @Get('settings')
  @ResponseMessage('Platform settings retrieved.')
  async listSettings() {
    return this.prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
  }

  @Post('settings')
  @ResponseMessage('Platform setting saved.')
  async saveSetting(@Body() body: { key: string; value: Prisma.InputJsonValue; description?: string }) {
    return this.prisma.platformSetting.upsert({
      where: { key: body.key },
      update: { value: body.value, ...(body.description ? { description: body.description } : {}) },
      create: { key: body.key, value: body.value, description: body.description },
    });
  }
}
