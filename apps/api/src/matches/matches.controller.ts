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
    }
    return this.prisma.match.findMany({
      where,
      include: {
        tournament: { select: { id: true, name: true } },
        teamA: true,
        teamB: true,
        innings: { orderBy: { inningsNumber: 'asc' } },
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
    const format = body.format ?? TournamentFormat.T20;
    return this.prisma.match.create({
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
      },
      include: { teamA: true, teamB: true, tournament: true },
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
    return this.prisma.match.update({
      where: { id },
      data: {
        ...(body.venue ? { venue: body.venue.trim() } : {}),
        ...(body.scheduledAt ? { scheduledAt: new Date(body.scheduledAt) } : {}),
        ...(typeof body.oversPerInnings === 'number' ? { oversPerInnings: body.oversPerInnings } : {}),
        ...(body.roundName !== undefined ? { roundName: body.roundName.trim() } : {}),
        ...(body.status ? { status: body.status } : {}),
      },
      include: { teamA: true, teamB: true, tournament: true },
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
