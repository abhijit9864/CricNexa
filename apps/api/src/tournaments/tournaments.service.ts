import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MatchStatus, TournamentFormat, TournamentStructure, TournamentVisibility, RegistrationStatus } from '@cricnexa/database';
import { calculateNrr, FORMAT_OVERS_MAP } from '@cricnexa/shared';
import { PrismaService } from '../common/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AuthUser } from '../common/decorators';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    Math.random().toString(36).slice(2, 7)
  );
}

@Injectable()
export class TournamentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  async list(params: { search?: string; visibility?: string; organizerId?: string; page?: number; limit?: number; onlyPublic?: boolean }) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.limit) || 12));
    const where: Record<string, unknown> = { deletedAt: null };

    if (params.onlyPublic) {
      where.visibility = TournamentVisibility.PUBLIC;
    } else if (params.visibility) {
      where.visibility = params.visibility;
    }
    if (params.organizerId) {
      where.organizerId = params.organizerId;
    }
    if (params.search?.trim()) {
      where.OR = [
        { name: { contains: params.search.trim(), mode: 'insensitive' } },
        { location: { contains: params.search.trim(), mode: 'insensitive' } },
        { city: { contains: params.search.trim(), mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.tournament.findMany({
        where,
        include: {
          organizer: { select: { id: true, fullName: true, organizerProfile: true } },
          _count: { select: { registrations: true, matches: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.tournament.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  }

  async getById(id: string) {
    const tournament = await this.prisma.tournament.findFirst({
      where: { id, deletedAt: null },
      include: {
        organizer: { select: { id: true, fullName: true, organizerProfile: true } },
        registrations: {
          include: {
            team: {
              include: {
                _count: { select: { roster: true } },
              },
            },
          },
          orderBy: { registeredAt: 'asc' },
        },
        matches: {
          where: { deletedAt: null },
          include: {
            teamA: true,
            teamB: true,
            innings: { orderBy: { inningsNumber: 'asc' } },
          },
          orderBy: [{ matchNumber: 'asc' }, { scheduledAt: 'asc' }],
        },
      },
    });
    if (!tournament) throw new NotFoundException('Tournament not found.');
    const pointsTable = await this.computePointsTable(tournament.id);
    return { ...tournament, pointsTable };
  }

  async create(user: AuthUser, body: {
    name: string;
    description?: string;
    logoUrl?: string;
    bannerUrl?: string;
    location: string;
    city?: string;
    state?: string;
    startDate: string;
    endDate: string;
    format?: TournamentFormat;
    structure?: TournamentStructure;
    oversPerInnings?: number;
    maxTeams?: number;
    registrationStatus?: RegistrationStatus;
    visibility?: TournamentVisibility;
    customBrandColor?: string;
  }) {
    await this.subscriptions.assertCanCreateTournament(user.id);

    const format = body.format ?? TournamentFormat.T20;
    const overs = body.oversPerInnings ?? FORMAT_OVERS_MAP[format] ?? 20;
    if (overs < 1 || overs > 100) throw new BadRequestException('Overs per innings must be between 1 and 100.');

    const created = await this.prisma.tournament.create({
      data: {
        organizerId: user.id,
        name: body.name.trim(),
        slug: slugify(body.name),
        description: body.description?.trim() || null,
        logoUrl: body.logoUrl?.trim() || null,
        bannerUrl: body.bannerUrl?.trim() || null,
        location: body.location.trim(),
        city: body.city?.trim() || null,
        state: body.state?.trim() || null,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        format,
        structure: body.structure ?? TournamentStructure.LEAGUE_KNOCKOUT,
        oversPerInnings: overs,
        maxTeams: body.maxTeams ?? null,
        registrationStatus: body.registrationStatus ?? RegistrationStatus.OPEN,
        visibility: body.visibility ?? TournamentVisibility.PUBLIC,
        customBrandColor: body.customBrandColor ?? null,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'TOURNAMENT_CREATED',
        entityType: 'Tournament',
        entityId: created.id,
        metadata: { name: created.name, format: created.format },
      },
    });
    return created;
  }

  async update(user: AuthUser, id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.tournament.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Tournament not found.');
    if (existing.organizerId !== user.id && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('You can only edit your own tournaments.');
    }

    return this.prisma.tournament.update({
      where: { id },
      data: {
        ...(typeof body.name === 'string' ? { name: body.name.trim() } : {}),
        ...(body.description !== undefined ? { description: body.description ? String(body.description) : null } : {}),
        ...(typeof body.location === 'string' ? { location: body.location.trim() } : {}),
        ...(body.city !== undefined ? { city: body.city ? String(body.city) : null } : {}),
        ...(body.state !== undefined ? { state: body.state ? String(body.state) : null } : {}),
        ...(body.startDate ? { startDate: new Date(String(body.startDate)) } : {}),
        ...(body.endDate ? { endDate: new Date(String(body.endDate)) } : {}),
        ...(body.format ? { format: body.format as TournamentFormat } : {}),
        ...(body.structure ? { structure: body.structure as TournamentStructure } : {}),
        ...(typeof body.oversPerInnings === 'number' ? { oversPerInnings: body.oversPerInnings } : {}),
        ...(body.registrationStatus ? { registrationStatus: body.registrationStatus as RegistrationStatus } : {}),
        ...(body.visibility ? { visibility: body.visibility as TournamentVisibility } : {}),
        ...(typeof body.status === 'string' ? { status: body.status } : {}),
        ...(body.championTeamId !== undefined ? { championTeamId: body.championTeamId ? String(body.championTeamId) : null } : {}),
      },
    });
  }

  async remove(user: AuthUser, id: string) {
    const existing = await this.prisma.tournament.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Tournament not found.');
    if (existing.organizerId !== user.id && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('You can only delete your own tournaments.');
    }
    await this.prisma.tournament.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
    return { deleted: true, id };
  }

  async registerTeam(user: AuthUser, tournamentId: string, teamId: string, groupName?: string) {
    const tournament = await this.prisma.tournament.findFirst({ where: { id: tournamentId, deletedAt: null } });
    if (!tournament) throw new NotFoundException('Tournament not found.');
    if (tournament.organizerId !== user.id && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only the organizer can register teams directly.');
    }
    const team = await this.prisma.team.findFirst({ where: { id: teamId, deletedAt: null } });
    if (!team) throw new NotFoundException('Team not found.');

    const already = await this.prisma.tournamentRegistration.findUnique({
      where: { tournamentId_teamId: { tournamentId, teamId } },
    });
    if (already) throw new BadRequestException('Team is already registered in this tournament.');

    // Enforce backend subscription plan limit
    await this.subscriptions.assertCanRegisterTeam(tournament.organizerId, tournamentId);

    return this.prisma.tournamentRegistration.create({
      data: { tournamentId, teamId, groupName: groupName || 'Group A', status: 'APPROVED' },
      include: { team: true },
    });
  }

  async generateFixtures(user: AuthUser, tournamentId: string, mode: 'LEAGUE' | 'KNOCKOUT' = 'LEAGUE') {
    const tournament = await this.prisma.tournament.findFirst({
      where: { id: tournamentId, deletedAt: null },
      include: { registrations: { where: { status: 'APPROVED' }, include: { team: true } } },
    });
    if (!tournament) throw new NotFoundException('Tournament not found.');
    if (tournament.organizerId !== user.id && user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Not authorized to generate fixtures for this tournament.');
    }

    const teams = tournament.registrations.map((r) => r.team);
    if (teams.length < 2) {
      throw new BadRequestException('Register at least 2 teams before generating fixtures.');
    }

    const existingCount = await this.prisma.match.count({ where: { tournamentId, deletedAt: null } });
    let matchNumber = existingCount + 1;
    const baseDate = new Date(tournament.startDate);
    const createdMatches = [];

    if (mode === 'KNOCKOUT') {
      for (let i = 0; i < teams.length - 1; i += 2) {
        const scheduledAt = new Date(baseDate.getTime() + (matchNumber - 1) * 24 * 60 * 60 * 1000);
        const m = await this.prisma.match.create({
          data: {
            tournamentId,
            matchNumber,
            roundName: teams.length <= 2 ? 'Final' : teams.length <= 4 ? 'Semi Final' : 'Knockout',
            teamAId: teams[i].id,
            teamBId: teams[i + 1].id,
            venue: tournament.location,
            scheduledAt,
            format: tournament.format,
            oversPerInnings: tournament.oversPerInnings,
            status: MatchStatus.SCHEDULED,
          },
          include: { teamA: true, teamB: true },
        });
        createdMatches.push(m);
        matchNumber++;
      }
    } else {
      // Round-robin league fixtures
      for (let i = 0; i < teams.length; i++) {
        for (let j = i + 1; j < teams.length; j++) {
          const scheduledAt = new Date(baseDate.getTime() + (matchNumber - 1) * 12 * 60 * 60 * 1000);
          const m = await this.prisma.match.create({
            data: {
              tournamentId,
              matchNumber,
              roundName: 'League Stage',
              teamAId: teams[i].id,
              teamBId: teams[j].id,
              venue: tournament.location,
              scheduledAt,
              format: tournament.format,
              oversPerInnings: tournament.oversPerInnings,
              status: MatchStatus.SCHEDULED,
            },
            include: { teamA: true, teamB: true },
          });
          createdMatches.push(m);
          matchNumber++;
        }
      }
    }

    return { generatedCount: createdMatches.length, matches: createdMatches };
  }

  async computePointsTable(tournamentId: string) {
    const registrations = await this.prisma.tournamentRegistration.findMany({
      where: { tournamentId, status: 'APPROVED' },
      include: { team: true },
    });
    const matches = await this.prisma.match.findMany({
      where: { tournamentId, deletedAt: null, status: MatchStatus.COMPLETED },
      include: { innings: true },
    });

    const table = new Map<string, {
      teamId: string;
      teamName: string;
      shortName: string;
      played: number;
      won: number;
      lost: number;
      tied: number;
      points: number;
      runsScored: number;
      oversFaced: number;
      runsConceded: number;
      oversBowled: number;
      nrr: number;
    }>();

    for (const r of registrations) {
      table.set(r.teamId, {
        teamId: r.teamId,
        teamName: r.team.name,
        shortName: r.team.shortName,
        played: 0,
        won: 0,
        lost: 0,
        tied: 0,
        points: 0,
        runsScored: 0,
        oversFaced: 0,
        runsConceded: 0,
        oversBowled: 0,
        nrr: 0,
      });
    }

    for (const m of matches) {
      const a = table.get(m.teamAId);
      const b = table.get(m.teamBId);
      if (a) a.played += 1;
      if (b) b.played += 1;

      if (!m.winnerTeamId) {
        if (a) { a.tied += 1; a.points += 1; }
        if (b) { b.tied += 1; b.points += 1; }
      } else if (m.winnerTeamId === m.teamAId) {
        if (a) { a.won += 1; a.points += 2; }
        if (b) { b.lost += 1; }
      } else if (m.winnerTeamId === m.teamBId) {
        if (b) { b.won += 1; b.points += 2; }
        if (a) { a.lost += 1; }
      }

      for (const inn of m.innings) {
        const bat = table.get(inn.battingTeamId);
        const bowl = table.get(inn.bowlingTeamId);
        const overs = inn.legalBalls / 6;
        if (bat) {
          bat.runsScored += inn.totalRuns;
          bat.oversFaced += inn.totalWickets >= 10 ? inn.oversLimit : overs;
        }
        if (bowl) {
          bowl.runsConceded += inn.totalRuns;
          bowl.oversBowled += inn.totalWickets >= 10 ? inn.oversLimit : overs;
        }
      }
    }

    return Array.from(table.values())
      .map((row) => ({
        ...row,
        nrr: calculateNrr(row.runsScored, row.oversFaced, row.runsConceded, row.oversBowled),
      }))
      .sort((x, y) => y.points - x.points || y.nrr - x.nrr || y.won - x.won);
  }
}
