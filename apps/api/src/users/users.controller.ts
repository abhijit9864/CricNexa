import { Body, Controller, Get, Patch } from '@nestjs/common';
import { MatchStatus } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AuthUser, CurrentUser, ResponseMessage } from '../common/decorators';

@Controller('users')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  @Get('dashboard')
  @ResponseMessage('Dashboard overview retrieved.')
  async getDashboard(@CurrentUser() user: AuthUser) {
    const isAdmin = user.role === 'SUPER_ADMIN';
    const tournamentWhere = isAdmin ? { deletedAt: null } : { organizerId: user.id, deletedAt: null };
    const teamWhere = isAdmin ? { deletedAt: null } : { ownerId: user.id, deletedAt: null };

    const [
      totalTournaments,
      activeTournaments,
      totalTeams,
      totalPlayers,
      upcomingMatches,
      liveMatches,
      recentActivity,
      subscriptionSummary,
    ] = await Promise.all([
      this.prisma.tournament.count({ where: tournamentWhere }),
      this.prisma.tournament.count({ where: { ...tournamentWhere, status: 'ACTIVE' } }),
      this.prisma.team.count({ where: teamWhere }),
      this.prisma.player.count({ where: isAdmin ? { deletedAt: null } : { ownerId: user.id, deletedAt: null } }),
      this.prisma.match.findMany({
        where: {
          deletedAt: null,
          status: { in: [MatchStatus.SCHEDULED, MatchStatus.TOSS_DONE] },
          ...(isAdmin ? {} : { tournament: { organizerId: user.id } }),
        },
        include: { teamA: true, teamB: true, tournament: true },
        orderBy: { scheduledAt: 'asc' },
        take: 5,
      }),
      this.prisma.match.findMany({
        where: {
          deletedAt: null,
          status: { in: [MatchStatus.LIVE, MatchStatus.INNINGS_BREAK] },
          ...(isAdmin ? {} : { tournament: { organizerId: user.id } }),
        },
        include: { teamA: true, teamB: true, tournament: true, innings: { orderBy: { inningsNumber: 'asc' } } },
        take: 5,
      }),
      this.prisma.auditLog.findMany({
        where: isAdmin ? {} : { actorId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.subscriptions.getMySubscriptionSummary(user.id),
    ]);

    return {
      metrics: {
        totalTournaments,
        activeTournaments,
        totalTeams,
        totalPlayers,
        upcomingMatchesCount: upcomingMatches.length,
        liveMatchesCount: liveMatches.length,
      },
      subscription: subscriptionSummary,
      upcomingMatches,
      liveMatches,
      recentActivity,
    };
  }

  @Patch('profile')
  @ResponseMessage('Profile updated successfully.')
  async updateProfile(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      fullName?: string;
      phone?: string;
      avatarUrl?: string;
      organizationName?: string;
      city?: string;
      state?: string;
      bio?: string;
      website?: string;
    },
  ) {
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.fullName ? { fullName: body.fullName.trim() } : {}),
        ...(body.phone !== undefined ? { phone: body.phone?.trim() || null } : {}),
        ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl?.trim() || null } : {}),
      },
      select: { id: true, fullName: true, email: true, phone: true, avatarUrl: true },
    });

    if (body.organizationName || body.city || body.state || body.bio || body.website) {
      await this.prisma.organizerProfile.upsert({
        where: { userId: user.id },
        update: {
          ...(body.organizationName ? { organizationName: body.organizationName.trim() } : {}),
          ...(body.city !== undefined ? { city: body.city?.trim() || null } : {}),
          ...(body.state !== undefined ? { state: body.state?.trim() || null } : {}),
          ...(body.bio !== undefined ? { bio: body.bio?.trim() || null } : {}),
          ...(body.website !== undefined ? { website: body.website?.trim() || null } : {}),
        },
        create: {
          userId: user.id,
          organizationName: body.organizationName?.trim() || `${updated.fullName}'s Organization`,
          city: body.city?.trim() || null,
          state: body.state?.trim() || null,
          bio: body.bio?.trim() || null,
          website: body.website?.trim() || null,
        },
      });
    }

    return updated;
  }
}
