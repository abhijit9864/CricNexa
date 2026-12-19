import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { MatchStatus, RoleName, TournamentFormat } from '@cricnexa/database';
import { FORMAT_OVERS_MAP } from '@cricnexa/shared';
import { PrismaService } from '../common/prisma.service';
import { AuthUser, CurrentUser, Public, ResponseMessage, Roles } from '../common/decorators';

@Controller('matches')
export class MatchesController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('public')
  @ResponseMessage('Public matches retrieved.')
  async listPublic(@Query('status') status?: MatchStatus) {
    const where: Record<string, unknown> = { deletedAt: null, isPublic: true };
    if (status) where.status = status;
    return this.prisma.match.findMany({
      where,
      include: {
        tournament: { select: { id: true, name: true, location: true, format: true, isDemo: true } },
        teamA: { select: { id: true, name: true, shortName: true, logoUrl: true } },
        teamB: { select: { id: true, name: true, shortName: true, logoUrl: true } },
        innings: { orderBy: { inningsNumber: 'asc' } },
        cameraStream: { select: { status: true, provider: true } },
      },
      orderBy: [{ status: 'asc' }, { scheduledAt: 'desc' }],
      take: 30,
    });
  }

  @Get()
  @ResponseMessage('Matches retrieved.')
  async list(
    @CurrentUser() user: AuthUser,
    @Query('tournamentId') tournamentId?: string,
    @Query('status') status?: MatchStatus,
  ) {
    const where: Record<string, unknown> = { deletedAt: null };
    if (tournamentId) where.tournamentId = tournamentId;
    if (status) where.status = status;
    if (user.role === RoleName.ORGANIZER) {
      where.tournament = { organizerId: user.id };
    } else if (user.role === RoleName.SCORER) {
      where.assignedScorerId = user.id;
    }
    return this.prisma.match.findMany({
      where,
      include: {
        tournament: { select: { id: true, name: true } },
        teamA: true,
        teamB: true,
        assignedScorer: { select: { id: true, fullName: true, email: true } },
        innings: { orderBy: { inningsNumber: 'asc' } },
        matchPlayers: { select: { teamId: true, playerId: true, isPlaying: true } },
      },
      orderBy: { scheduledAt: 'desc' },
      take: 100,
    });
  }

  @Public()
  @Get(':id')
  @ResponseMessage('Match details retrieved.')
  async getById(@Param('id') id: string) {
    const match = await this.prisma.match.findFirst({
      where: { id, deletedAt: null },
      include: {
        tournament: true,
        teamA: { include: { roster: { where: { leftAt: null }, include: { player: true } } } },
        teamB: { include: { roster: { where: { leftAt: null }, include: { player: true } } } },
        officials: true,
        innings: {
          orderBy: { inningsNumber: 'asc' },
          include: {
            battingScores: { include: { player: true }, orderBy: { battingOrder: 'asc' } },
            bowlingScores: { include: { player: true } },
            partnerships: true,
          },
        },
        cameraStream: { include: { sources: { select: { id: true, label: true, type: true, isPrimary: true, status: true, resolution: true } } } },
      },
    });
    if (!match) throw new NotFoundException('Match not found.');
    return match;
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post()
  @ResponseMessage('Match created successfully.')
  async create(
    @CurrentUser() user: AuthUser,
    @Body() body: {
      tournamentId: string;
      teamAId: string;
      teamBId: string;
      venue: string;
      scheduledAt: string;
      format?: TournamentFormat;
      oversPerInnings?: number;
      roundName?: string;
      matchNumber?: number;
      teamAPlayerIds?: string[];
      teamBPlayerIds?: string[];
      assignedScorerId?: string | null;
    },
  ) {
    if (body.teamAId === body.teamBId) {
      throw new BadRequestException('A match requires two distinct teams.');
    }
    const tournament = await this.prisma.tournament.findFirst({ where: { id: body.tournamentId, deletedAt: null } });
    if (!tournament) throw new NotFoundException('Tournament not found.');
    if (tournament.organizerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only schedule matches inside your own tournaments.');
    }
    if (body.assignedScorerId) {
      const scorer = await this.prisma.user.findFirst({
        where: { id: body.assignedScorerId, deletedAt: null, role: { name: RoleName.SCORER } },
      });
      if (!scorer || (scorer.createdByOrganizerId !== user.id && user.role !== RoleName.SUPER_ADMIN)) {
        throw new ForbiddenException('You can only assign scorers from your own organization.');
      }
    }
    const teamAIds = Array.from(new Set(body.teamAPlayerIds ?? []));
    const teamBIds = Array.from(new Set(body.teamBPlayerIds ?? []));
    if (teamAIds.length > 11 || teamBIds.length > 11) {
      throw new BadRequestException('Playing XI cannot exceed 11 players per team.');
    }
    const format = body.format ?? TournamentFormat.T20;
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.match.create({
        data: {
          tournamentId: body.tournamentId,
          teamAId: body.teamAId,
          teamBId: body.teamBId,
          venue: body.venue.trim(),
          scheduledAt: new Date(body.scheduledAt),
          format,
          oversPerInnings: body.oversPerInnings ?? FORMAT_OVERS_MAP[format] ?? 20,
          roundName: body.roundName ?? 'League Stage',
          matchNumber: body.matchNumber ?? null,
          assignedScorerId: body.assignedScorerId || null,
        },
        include: {
          teamA: true,
          teamB: true,
          tournament: true,
          assignedScorer: { select: { id: true, fullName: true, email: true } },
        },
      });

      const squadRows = [
        ...teamAIds.map((playerId) => ({ matchId: created.id, teamId: body.teamAId, playerId, isPlaying: true })),
        ...teamBIds.map((playerId) => ({ matchId: created.id, teamId: body.teamBId, playerId, isPlaying: true })),
      ];
      if (squadRows.length > 0) {
        await tx.matchPlayer.createMany({ data: squadRows });
      }
      return created;
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SCORER, RoleName.SUPER_ADMIN)
  @Patch(':id/toss')
  @ResponseMessage('Toss recorded successfully.')
  async recordToss(
    @Param('id') id: string,
    @Body() body: { tossWinnerId: string; tossDecision: 'BAT' | 'BOWL' },
  ) {
    const match = await this.prisma.match.findFirst({ where: { id, deletedAt: null } });
    if (!match) throw new NotFoundException('Match not found.');
    return this.prisma.match.update({
      where: { id },
      data: {
        tossWinnerId: body.tossWinnerId,
        tossDecision: body.tossDecision,
        status: match.status === MatchStatus.SCHEDULED ? MatchStatus.TOSS_DONE : match.status,
      },
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post(':id/officials')
  @ResponseMessage('Match official added.')
  async addOfficial(
    @Param('id') id: string,
    @Body() body: { name: string; role: string; phone?: string },
  ) {
    return this.prisma.matchOfficial.create({
      data: { matchId: id, name: body.name.trim(), role: body.role, phone: body.phone ?? null },
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Patch(':id')
  @ResponseMessage('Match updated successfully.')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      venue?: string;
      scheduledAt?: string;
      oversPerInnings?: number;
      roundName?: string;
      status?: MatchStatus;
      teamAPlayerIds?: string[];
      teamBPlayerIds?: string[];
      assignedScorerId?: string | null;
    },
  ) {
    const existing = await this.prisma.match.findFirst({
      where: { id, deletedAt: null },
      include: { tournament: { select: { organizerId: true } } },
    });
    if (!existing) throw new NotFoundException('Match not found.');
    if (existing.tournament.organizerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only edit matches in your own tournaments.');
    }
    if (body.assignedScorerId) {
      const scorer = await this.prisma.user.findFirst({
        where: { id: body.assignedScorerId, deletedAt: null, role: { name: RoleName.SCORER } },
      });
      if (!scorer || (scorer.createdByOrganizerId !== user.id && user.role !== RoleName.SUPER_ADMIN)) {
        throw new ForbiddenException('You can only assign scorers from your own organization.');
      }
    }

    const updateSquad = body.teamAPlayerIds !== undefined || body.teamBPlayerIds !== undefined;
    if (updateSquad) {
      const aIds = Array.from(new Set(body.teamAPlayerIds ?? []));
      const bIds = Array.from(new Set(body.teamBPlayerIds ?? []));
      if (aIds.length > 11 || bIds.length > 11) {
        throw new BadRequestException('Playing XI cannot exceed 11 players per team.');
      }
      await this.prisma.$transaction(async (tx) => {
        if (body.teamAPlayerIds !== undefined) {
          await tx.matchPlayer.deleteMany({ where: { matchId: id, teamId: existing.teamAId } });
          if (aIds.length > 0) {
            await tx.matchPlayer.createMany({
              data: aIds.map((playerId) => ({ matchId: id, teamId: existing.teamAId, playerId, isPlaying: true })),
            });
          }
        }
        if (body.teamBPlayerIds !== undefined) {
          await tx.matchPlayer.deleteMany({ where: { matchId: id, teamId: existing.teamBId } });
          if (bIds.length > 0) {
            await tx.matchPlayer.createMany({
              data: bIds.map((playerId) => ({ matchId: id, teamId: existing.teamBId, playerId, isPlaying: true })),
            });
          }
        }
      });
    }

    return this.prisma.match.update({
      where: { id },
      data: {
        ...(body.venue ? { venue: body.venue.trim() } : {}),
        ...(body.scheduledAt ? { scheduledAt: new Date(body.scheduledAt) } : {}),
        ...(typeof body.oversPerInnings === 'number' ? { oversPerInnings: body.oversPerInnings } : {}),
        ...(body.roundName !== undefined ? { roundName: body.roundName.trim() } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.assignedScorerId !== undefined ? { assignedScorerId: body.assignedScorerId || null } : {}),
      },
      include: {
        teamA: true,
        teamB: true,
        tournament: true,
        assignedScorer: { select: { id: true, fullName: true, email: true } },
        matchPlayers: true,
      },
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Match archived.')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const existing = await this.prisma.match.findFirst({
      where: { id, deletedAt: null },
      include: { tournament: { select: { organizerId: true } } },
    });
    if (!existing) throw new NotFoundException('Match not found.');
    if (existing.tournament.organizerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only archive matches in your own tournaments.');
    }
    await this.prisma.match.update({ where: { id }, data: { deletedAt: new Date() } });
    return { deleted: true };
  }
}
