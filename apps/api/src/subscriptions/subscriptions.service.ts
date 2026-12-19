import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BillingCycle, PlanCode, SubscriptionStatus } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicPlans() {
    return this.prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPriceInr: 'asc' },
    });
  }

  async getActivePlanForUser(userId: string) {
    const active = await this.prisma.subscription.findFirst({
      where: {
        userId,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: new Date() } }],
      },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });

    if (active) return { subscription: active, plan: active.plan };

    const freePlan = await this.prisma.subscriptionPlan.findUnique({ where: { code: PlanCode.FREE } });
    if (!freePlan) throw new NotFoundException('FREE subscription plan is not configured in database.');
    return { subscription: null, plan: freePlan };
  }

  async getMySubscriptionSummary(userId: string) {
    const { subscription, plan } = await this.getActivePlanForUser(userId);
    const activeTournaments = await this.prisma.tournament.count({
      where: { organizerId: userId, status: 'ACTIVE', deletedAt: null },
    });
    const totalTeams = await this.prisma.team.count({
      where: { ownerId: userId, deletedAt: null },
    });
    const totalPlayers = await this.prisma.teamPlayer.count({
      where: { team: { ownerId: userId, deletedAt: null }, leftAt: null },
    });

    return {
      subscription,
      plan,
      usage: {
        activeTournaments,
        totalTeams,
        totalPlayers,
      },
    };
  }

  async assertCanCreateTournament(userId: string) {
    const { plan } = await this.getActivePlanForUser(userId);
    if (plan.maxActiveTournaments === null) return;
    const count = await this.prisma.tournament.count({
      where: { organizerId: userId, status: 'ACTIVE', deletedAt: null },
    });
    if (count >= plan.maxActiveTournaments) {
      throw new ForbiddenException(
        `Your ${plan.name} plan allows up to ${plan.maxActiveTournaments} active tournament(s). Upgrade to Pro or Premium to create more.`,
      );
    }
  }

  async assertCanRegisterTeam(organizerId: string, tournamentId: string) {
    const { plan } = await this.getActivePlanForUser(organizerId);
    if (plan.maxTeamsPerTournament === null) return;
    const count = await this.prisma.tournamentRegistration.count({
      where: { tournamentId, status: { in: ['PENDING', 'APPROVED'] } },
    });
    if (count >= plan.maxTeamsPerTournament) {
      throw new ForbiddenException(
        `Your ${plan.name} plan allows up to ${plan.maxTeamsPerTournament} teams per tournament. Upgrade your plan to add more teams.`,
      );
    }
  }

  async assertCanAddPlayerToTeam(ownerId: string, teamId: string) {
    const { plan } = await this.getActivePlanForUser(ownerId);
    if (plan.maxPlayersPerTeam === null) return;
    const count = await this.prisma.teamPlayer.count({
      where: { teamId, leftAt: null },
    });
    if (count >= plan.maxPlayersPerTeam) {
      throw new ForbiddenException(
        `Your ${plan.name} plan allows up to ${plan.maxPlayersPerTeam} players per team. Upgrade your plan to expand rosters.`,
      );
    }
  }

  async assertCanUseCameras(userId: string, currentActiveCameras: number) {
    const { plan } = await this.getActivePlanForUser(userId);
    if (plan.maxSimultaneousCameras <= 0) {
      throw new ForbiddenException(
        'Camera streaming is not included on the Free plan. Upgrade to Pro (1 camera) or Premium (multi-camera).',
      );
    }
    if (currentActiveCameras >= plan.maxSimultaneousCameras) {
      throw new ForbiddenException(
        `Your ${plan.name} plan allows up to ${plan.maxSimultaneousCameras} simultaneous camera stream(s). Upgrade to Premium for multi-camera switching.`,
      );
    }
    return plan;
  }

  async activatePlan(userId: string, planCode: PlanCode, billingCycle: BillingCycle) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { code: planCode } });
    if (!plan) throw new NotFoundException(`Plan ${planCode} not found.`);

    const durationDays = billingCycle === BillingCycle.ANNUAL ? 365 : 30;
    const now = new Date();
    const end = planCode === PlanCode.FREE ? null : new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

    return this.prisma.$transaction(async (tx) => {
      await tx.subscription.updateMany({
        where: { userId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
        data: { status: SubscriptionStatus.CANCELLED, cancelledAt: now },
      });

      return tx.subscription.create({
        data: {
          userId,
          planId: plan.id,
          billingCycle,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: now,
          currentPeriodEnd: end,
        },
        include: { plan: true },
      });
    });
  }

  async cancelSubscription(userId: string) {
    const active = await this.prisma.subscription.findFirst({
      where: { userId, status: SubscriptionStatus.ACTIVE },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    if (!active || active.plan.code === PlanCode.FREE) {
      throw new NotFoundException('No active paid subscription to cancel.');
    }
    return this.prisma.subscription.update({
      where: { id: active.id },
      data: { cancelAtPeriodEnd: true, cancelledAt: new Date() },
      include: { plan: true },
    });
  }
}
