import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { BattingStyle, BowlingStyle, PlayingRole, RoleName } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { ResponseMessage, Roles } from '../common/decorators';

@Controller('players')
export class PlayersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ResponseMessage('Players retrieved.')
  async list(@Query('search') search?: string, @Query('role') role?: PlayingRole) {
    const where: Record<string, unknown> = { deletedAt: null };
    if (role) where.playingRole = role;
    if (search?.trim()) {
      where.OR = [
        { fullName: { contains: search.trim(), mode: 'insensitive' } },
        { phone: { contains: search.trim(), mode: 'insensitive' } },
        { city: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const players = await this.prisma.player.findMany({
      where,
      include: {
        teams: { where: { leftAt: null }, include: { team: { select: { id: true, name: true, shortName: true } } } },
        battingScores: { select: { runs: true, balls: true, fours: true, sixes: true, isOut: true } },
        bowlingScores: { select: { legalBalls: true, runsConceded: true, wickets: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return players.map((p) => {
      const totalRuns = p.battingScores.reduce((s, b) => s + b.runs, 0);
      const totalBalls = p.battingScores.reduce((s, b) => s + b.balls, 0);
      const totalWickets = p.bowlingScores.reduce((s, b) => s + b.wickets, 0);
      const totalConceded = p.bowlingScores.reduce((s, b) => s + b.runsConceded, 0);
      const totalLegalBalls = p.bowlingScores.reduce((s, b) => s + b.legalBalls, 0);
      return {
        id: p.id,
        fullName: p.fullName,
        phone: p.phone,
        email: p.email,
        city: p.city,
        photoUrl: p.photoUrl,
        dateOfBirth: p.dateOfBirth,
        battingStyle: p.battingStyle,
        bowlingStyle: p.bowlingStyle,
        playingRole: p.playingRole,
        jerseyNumber: p.jerseyNumber,
        teams: p.teams.map((t) => t.team),
        stats: {
          matches: Math.max(p.battingScores.length, p.bowlingScores.length),
          runs: totalRuns,
          strikeRate: totalBalls > 0 ? Number(((totalRuns / totalBalls) * 100).toFixed(2)) : 0,
          fours: p.battingScores.reduce((s, b) => s + b.fours, 0),
          sixes: p.battingScores.reduce((s, b) => s + b.sixes, 0),
          wickets: totalWickets,
          economy: totalLegalBalls > 0 ? Number((totalConceded / (totalLegalBalls / 6)).toFixed(2)) : 0,
        },
      };
    });
  }

  @Get(':id')
  @ResponseMessage('Player profile retrieved.')
  async getById(@Param('id') id: string) {
    const player = await this.prisma.player.findFirst({
      where: { id, deletedAt: null },
      include: {
        teams: { where: { leftAt: null }, include: { team: true } },
        battingScores: { include: { innings: { include: { match: { include: { teamA: true, teamB: true } } } } }, take: 20 },
        bowlingScores: { include: { innings: { include: { match: { include: { teamA: true, teamB: true } } } } }, take: 20 },
      },
    });
    if (!player) throw new NotFoundException('Player not found.');
    return player;
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post()
  @ResponseMessage('Player created successfully.')
  async create(
    @Body() body: {
      fullName: string;
      phone?: string;
      email?: string;
      city?: string;
      photoUrl?: string;
      dateOfBirth?: string;
      battingStyle?: BattingStyle;
      bowlingStyle?: BowlingStyle;
      playingRole?: PlayingRole;
      jerseyNumber?: number;
      teamId?: string;
    },
  ) {
    // Duplicate player prevention by phone or email
    if (body.phone?.trim()) {
      const dup = await this.prisma.player.findFirst({ where: { phone: body.phone.trim(), deletedAt: null } });
      if (dup) throw new ConflictException(`A player with mobile number ${body.phone} is already registered (${dup.fullName}).`);
    }
    if (body.email?.trim()) {
      const dup = await this.prisma.player.findFirst({ where: { email: body.email.trim().toLowerCase(), deletedAt: null } });
      if (dup) throw new ConflictException(`A player with email ${body.email} is already registered (${dup.fullName}).`);
    }

    const player = await this.prisma.player.create({
      data: {
        fullName: body.fullName.trim(),
        phone: body.phone?.trim() || null,
        email: body.email?.trim().toLowerCase() || null,
        city: body.city?.trim() || null,
        photoUrl: body.photoUrl?.trim() || null,
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        battingStyle: body.battingStyle ?? BattingStyle.RIGHT_HAND,
        bowlingStyle: body.bowlingStyle ?? BowlingStyle.RIGHT_ARM_MEDIUM,
        playingRole: body.playingRole ?? PlayingRole.BATTER,
        jerseyNumber: body.jerseyNumber ?? null,
      },
    });

    if (body.teamId) {
      await this.prisma.teamPlayer.create({
        data: { teamId: body.teamId, playerId: player.id, jerseyNumber: body.jerseyNumber ?? null },
      });
    }
    return player;
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Patch(':id')
  @ResponseMessage('Player updated successfully.')
  async update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const existing = await this.prisma.player.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Player not found.');
    return this.prisma.player.update({
      where: { id },
      data: {
        ...(typeof body.fullName === 'string' ? { fullName: body.fullName.trim() } : {}),
        ...(body.phone !== undefined ? { phone: body.phone ? String(body.phone).trim() : null } : {}),
        ...(body.city !== undefined ? { city: body.city ? String(body.city).trim() : null } : {}),
        ...(body.battingStyle ? { battingStyle: body.battingStyle as BattingStyle } : {}),
        ...(body.bowlingStyle ? { bowlingStyle: body.bowlingStyle as BowlingStyle } : {}),
        ...(body.playingRole ? { playingRole: body.playingRole as PlayingRole } : {}),
        ...(typeof body.jerseyNumber === 'number' ? { jerseyNumber: body.jerseyNumber } : {}),
      },
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Player archived.')
  async remove(@Param('id') id: string) {
    await this.prisma.player.update({ where: { id }, data: { deletedAt: new Date() } });
    return { deleted: true };
  }
}
