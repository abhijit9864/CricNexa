import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Prisma, RoleName } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { AuthUser, CurrentUser, ResponseMessage, Roles } from '../common/decorators';

@Roles(RoleName.SUPER_ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  @ResponseMessage('Super Admin SaaS overview retrieved.')
  async getOverview() {
    const [
      totalOrganizers,
      activeOrganizers,
      deactivatedOrganizers,
      totalUsers,
      capturedAgg,
      failedPaymentsCount,
      activeSubscriptions,
      invoicesCount,
      planBreakdownRaw,
      recentPayments,
      recentAudit,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null, role: { name: RoleName.ORGANIZER } } }),
      this.prisma.user.count({ where: { deletedAt: null, role: { name: RoleName.ORGANIZER }, isSuspended: false } }),
      this.prisma.user.count({ where: { deletedAt: null, role: { name: RoleName.ORGANIZER }, isSuspended: true } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.payment.aggregate({ where: { status: 'CAPTURED' }, _sum: { amountInr: true }, _count: true }),
      this.prisma.payment.count({ where: { status: 'FAILED' } }),
      this.prisma.subscription.findMany({
        where: { status: 'ACTIVE' },
        include: { plan: { select: { code: true, name: true, monthlyPriceInr: true, annualPriceInr: true } } },
      }),
      this.prisma.invoice.count(),
      this.prisma.subscription.groupBy({
        by: ['planId'],
        where: { status: 'ACTIVE' },
        _count: true,
      }),
      this.prisma.payment.findMany({
        where: { status: 'CAPTURED' },
        select: { amountInr: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.auditLog.findMany({
        include: { actor: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    const plans = await this.prisma.subscriptionPlan.findMany({ orderBy: { monthlyPriceInr: 'asc' } });
    const planCountMap = new Map(planBreakdownRaw.map((p) => [p.planId, p._count]));

    const planDistribution = plans.map((plan) => ({
      planId: plan.id,
      code: plan.code,
      name: plan.name,
      activeCount: planCountMap.get(plan.id) ?? 0,
    }));

    // Estimated MRR from active paid subscriptions
    const estimatedMrrInr = activeSubscriptions.reduce((sum, sub) => {
      if (sub.billingCycle === 'ANNUAL') return sum + Math.round(sub.plan.annualPriceInr / 12);
      return sum + sub.plan.monthlyPriceInr;
    }, 0);

    // Aggregate revenue by month (last 6 months)
    const monthlyMap = new Map<string, number>();
    for (const p of recentPayments) {
      const key = p.createdAt.toISOString().slice(0, 7); // YYYY-MM
      monthlyMap.set(key, (monthlyMap.get(key) ?? 0) + p.amountInr);
    }
    const monthlyRevenue = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, amountInr]) => ({ month, amountInr }));

    return {
      totalOrganizers,
      activeOrganizers,
      deactivatedOrganizers,
      totalUsers,
      revenueInr: capturedAgg._sum.amountInr ?? 0,
      estimatedMrrInr,
      successfulPaymentsCount: capturedAgg._count,
      failedPaymentsCount,
      activeSubscriptionsCount: activeSubscriptions.length,
      invoicesCount,
      planDistribution,
      monthlyRevenue,
      recentAudit,
    };
  }

  @Get('organizers')
  @ResponseMessage('Organizers list retrieved.')
  async listOrganizers() {
    const organizers = await this.prisma.user.findMany({
      where: { deletedAt: null, role: { name: RoleName.ORGANIZER } },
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
        organizerProfile: { select: { organizationName: true, city: true, state: true, verified: true } },
        subscriptions: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { plan: { select: { code: true, name: true } } },
        },
        payments: {
          where: { status: 'CAPTURED' },
          select: { amountInr: true },
        },
        _count: { select: { tournaments: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return organizers.map((o) => ({
      id: o.id,
      fullName: o.fullName,
      email: o.email,
      phone: o.phone,
      isActive: !o.isSuspended,
      isSuspended: o.isSuspended,
      suspendedReason: o.suspendedReason,
      isEmailVerified: o.isEmailVerified,
      lastLoginAt: o.lastLoginAt,
      createdAt: o.createdAt,
      organizationName: o.organizerProfile?.organizationName || '—',
      city: o.organizerProfile?.city || '—',
      state: o.organizerProfile?.state || '',
      planCode: o.subscriptions[0]?.plan?.code || 'FREE',
      planName: o.subscriptions[0]?.plan?.name || 'Free',
      tournamentsCount: o._count.tournaments,
      totalPaidInr: o.payments.reduce((s, p) => s + p.amountInr, 0),
    }));
  }

  @Patch('users/:id/suspend')
  @ResponseMessage('Organizer account status updated.')
  async toggleSuspend(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() body: { isSuspended: boolean; reason?: string },
  ) {
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        isSuspended: body.isSuspended,
        suspendedReason: body.isSuspended ? body.reason || 'Deactivated by Super Admin' : null,
      },
      select: { id: true, email: true, isSuspended: true, suspendedReason: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: body.isSuspended ? 'ORGANIZER_DEACTIVATED' : 'ORGANIZER_ACTIVATED',
        entityType: 'User',
        entityId: id,
        metadata: { reason: body.reason },
      },
    });
    return user;
  }

  @Get('subscriptions')
  @ResponseMessage('Subscriptions retrieved.')
  async listSubscriptions() {
    return this.prisma.subscription.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, organizerProfile: { select: { organizationName: true } } } },
        plan: { select: { code: true, name: true, monthlyPriceInr: true, annualPriceInr: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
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
        ...(body.maxActiveTournaments !== undefined
          ? { maxActiveTournaments: body.maxActiveTournaments === null ? null : Number(body.maxActiveTournaments) }
          : {}),
        ...(body.maxTeamsPerTournament !== undefined
          ? { maxTeamsPerTournament: body.maxTeamsPerTournament === null ? null : Number(body.maxTeamsPerTournament) }
          : {}),
        ...(body.maxPlayersPerTeam !== undefined
          ? { maxPlayersPerTeam: body.maxPlayersPerTeam === null ? null : Number(body.maxPlayersPerTeam) }
          : {}),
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
      include: {
        user: { select: { fullName: true, email: true, organizerProfile: { select: { organizationName: true } } } },
        invoice: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
  }

  @Get('audit-logs')
  @ResponseMessage('Audit logs retrieved.')
  async listAuditLogs() {
    return this.prisma.auditLog.findMany({
      include: { actor: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Get('settings')
  @ResponseMessage('Platform settings retrieved.')
  async listSettings() {
    return this.prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
  }

  @Post('settings')
  @ResponseMessage('Platform setting saved.')
  async saveSetting(
    @CurrentUser() actor: AuthUser,
    @Body() body: { key: string; value: Prisma.InputJsonValue; description?: string },
  ) {
    const saved = await this.prisma.platformSetting.upsert({
      where: { key: body.key },
      update: { value: body.value, ...(body.description ? { description: body.description } : {}) },
      create: { key: body.key, value: body.value, description: body.description },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'PLATFORM_SETTING_UPDATED',
        entityType: 'PlatformSetting',
        entityId: saved.id,
        metadata: { key: body.key, value: body.value },
      },
    });
    return saved;
  }
}
