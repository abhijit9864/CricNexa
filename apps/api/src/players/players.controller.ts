import { Body, ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { BattingStyle, BowlingStyle, PlayingRole, RoleName } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { AuthUser, CurrentUser, ResponseMessage, Roles } from '../common/decorators';

@Controller('players')
export class PlayersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ResponseMessage('Players retrieved.')
  async list(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('role') role?: PlayingRole,
  ) {
    // Strictly isolate players per organization / owner account
    const where: Record<string, unknown> = { deletedAt: null };
    if (user.role !== RoleName.SUPER_ADMIN) {
      where.ownerId = user.id;
    }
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
        teams: p.teams.map((t) => ({
          ...t.team,
          isCaptain: t.isCaptain,
          isViceCaptain: t.isViceCaptain,
        })),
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
  async getById(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const player = await this.prisma.player.findFirst({
      where: { id, deletedAt: null },
      include: {
        teams: { where: { leftAt: null }, include: { team: true } },
        battingScores: { include: { innings: { include: { match: { include: { teamA: true, teamB: true } } } } }, take: 20 },
        bowlingScores: { include: { innings: { include: { match: { include: { teamA: true, teamB: true } } } } }, take: 20 },
      },
    });
    if (!player) throw new NotFoundException('Player not found.');
    if (player.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only view players in your own organization.');
    }
    return player;
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post()
  @ResponseMessage('Player created successfully.')
  async create(
    @CurrentUser() user: AuthUser,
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
      isCaptain?: boolean;
      isViceCaptain?: boolean;
    },
  ) {
    // Duplicate player prevention scoped strictly within this organizer's players
    if (body.phone?.trim()) {
      const dup = await this.prisma.player.findFirst({
        where: { ownerId: user.id, phone: body.phone.trim(), deletedAt: null },
      });
      if (dup) {
        throw new ConflictException(`A player with mobile number ${body.phone} is already registered in your organization (${dup.fullName}).`);
      }
    }
    if (body.email?.trim()) {
      const dup = await this.prisma.player.findFirst({
        where: { ownerId: user.id, email: body.email.trim().toLowerCase(), deletedAt: null },
      });
      if (dup) {
        throw new ConflictException(`A player with email ${body.email} is already registered in your organization (${dup.fullName}).`);
      }
    }

    if (body.teamId) {
      const team = await this.prisma.team.findFirst({ where: { id: body.teamId, deletedAt: null } });
      if (!team) throw new NotFoundException('Selected team not found.');
      if (team.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
        throw new ForbiddenException('You can only assign players to your own teams.');
      }
      if (body.isCaptain) {
        const existingCap = await this.prisma.teamPlayer.findFirst({
          where: { teamId: body.teamId, leftAt: null, isCaptain: true },
          include: { player: { select: { fullName: true } } },
        });
        if (existingCap) {
          throw new ConflictException(
            `Captain (C) is already assigned to ${existingCap.player.fullName} on ${team.name}.`,
          );
        }
      }
      if (body.isViceCaptain) {
        const existingVc = await this.prisma.teamPlayer.findFirst({
          where: { teamId: body.teamId, leftAt: null, isViceCaptain: true },
          include: { player: { select: { fullName: true } } },
        });
        if (existingVc) {
          throw new ConflictException(
            `Vice Captain (VC) is already assigned to ${existingVc.player.fullName} on ${team.name}.`,
          );
        }
      }
    }

    const player = await this.prisma.player.create({
      data: {
        ownerId: user.id,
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
      const makeCaptain = Boolean(body.isCaptain);
      const makeViceCaptain = !makeCaptain && Boolean(body.isViceCaptain);
      await this.prisma.$transaction(async (tx) => {
        if (makeCaptain) {
          await tx.teamPlayer.updateMany({ where: { teamId: body.teamId, isCaptain: true }, data: { isCaptain: false } });
          await tx.team.update({ where: { id: body.teamId }, data: { captainName: player.fullName } });
        }
        if (makeViceCaptain) {
          await tx.teamPlayer.updateMany({ where: { teamId: body.teamId, isViceCaptain: true }, data: { isViceCaptain: false } });
          await tx.team.update({ where: { id: body.teamId }, data: { viceCaptain: player.fullName } });
        }
        await tx.teamPlayer.create({
          data: {
            teamId: body.teamId!,
            playerId: player.id,
            jerseyNumber: body.jerseyNumber ?? null,
            isCaptain: makeCaptain,
            isViceCaptain: makeViceCaptain,
          },
        });
      });
    }
    return player;
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Patch(':id')
  @ResponseMessage('Player updated successfully.')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      fullName?: string;
      phone?: string;
      city?: string;
      battingStyle?: BattingStyle;
      bowlingStyle?: BowlingStyle;
      playingRole?: PlayingRole;
      jerseyNumber?: number | null;
      teamId?: string | null;
      isCaptain?: boolean;
      isViceCaptain?: boolean;
    },
  ) {
    const existing = await this.prisma.player.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Player not found.');
    if (existing.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only edit players in your own organization.');
    }

    if (body.teamId) {
      const targetTeam = await this.prisma.team.findFirst({ where: { id: body.teamId, deletedAt: null } });
      if (!targetTeam) throw new NotFoundException('Selected team not found.');
      if (targetTeam.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
        throw new ForbiddenException('You can only assign players to your own teams.');
      }
      if (body.isCaptain) {
        const existingCap = await this.prisma.teamPlayer.findFirst({
          where: { teamId: body.teamId, leftAt: null, isCaptain: true, NOT: { playerId: id } },
          include: { player: { select: { fullName: true } } },
        });
        if (existingCap) {
          throw new ConflictException(
            `Captain (C) is already assigned to ${existingCap.player.fullName} on ${targetTeam.name}.`,
          );
        }
      }
      if (body.isViceCaptain) {
        const existingVc = await this.prisma.teamPlayer.findFirst({
          where: { teamId: body.teamId, leftAt: null, isViceCaptain: true, NOT: { playerId: id } },
          include: { player: { select: { fullName: true } } },
        });
        if (existingVc) {
          throw new ConflictException(
            `Vice Captain (VC) is already assigned to ${existingVc.player.fullName} on ${targetTeam.name}.`,
          );
        }
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.player.update({
        where: { id },
        data: {
          ...(typeof body.fullName === 'string' ? { fullName: body.fullName.trim() } : {}),
          ...(body.phone !== undefined ? { phone: body.phone ? String(body.phone).trim() : null } : {}),
          ...(body.city !== undefined ? { city: body.city ? String(body.city).trim() : null } : {}),
          ...(body.battingStyle ? { battingStyle: body.battingStyle } : {}),
          ...(body.bowlingStyle ? { bowlingStyle: body.bowlingStyle } : {}),
          ...(body.playingRole ? { playingRole: body.playingRole } : {}),
          ...(body.jerseyNumber !== undefined ? { jerseyNumber: body.jerseyNumber } : {}),
        },
      });

      // Handle team reassignment & leadership role updates when teamId is explicitly sent
      if (body.teamId !== undefined) {
        const currentMemberships = await tx.teamPlayer.findMany({
          where: { playerId: id, leftAt: null },
        });

        for (const m of currentMemberships) {
          if (m.teamId !== body.teamId) {
            await tx.teamPlayer.update({
              where: { id: m.id },
              data: { leftAt: new Date(), isCaptain: false, isViceCaptain: false },
            });
            if (m.isCaptain) {
              await tx.team.update({ where: { id: m.teamId }, data: { captainName: null } });
            }
            if (m.isViceCaptain) {
              await tx.team.update({ where: { id: m.teamId }, data: { viceCaptain: null } });
            }
          }
        }

        if (body.teamId) {
          const makeCaptain = Boolean(body.isCaptain);
          const makeViceCaptain = !makeCaptain && Boolean(body.isViceCaptain);

          if (makeCaptain) {
            await tx.teamPlayer.updateMany({
              where: { teamId: body.teamId, isCaptain: true, NOT: { playerId: id } },
              data: { isCaptain: false },
            });
            await tx.team.update({ where: { id: body.teamId }, data: { captainName: updated.fullName } });
          } else {
            const wasCap = currentMemberships.find((m) => m.teamId === body.teamId && m.isCaptain);
            if (wasCap) await tx.team.update({ where: { id: body.teamId }, data: { captainName: null } });
          }

          if (makeViceCaptain) {
            await tx.teamPlayer.updateMany({
              where: { teamId: body.teamId, isViceCaptain: true, NOT: { playerId: id } },
              data: { isViceCaptain: false },
            });
            await tx.team.update({ where: { id: body.teamId }, data: { viceCaptain: updated.fullName } });
          } else {
            const wasVc = currentMemberships.find((m) => m.teamId === body.teamId && m.isViceCaptain);
            if (wasVc) await tx.team.update({ where: { id: body.teamId }, data: { viceCaptain: null } });
          }

          await tx.teamPlayer.upsert({
            where: { teamId_playerId: { teamId: body.teamId, playerId: id } },
            update: {
              leftAt: null,
              jerseyNumber: updated.jerseyNumber,
              isCaptain: makeCaptain,
              isViceCaptain: makeViceCaptain,
            },
            create: {
              teamId: body.teamId,
              playerId: id,
              jerseyNumber: updated.jerseyNumber,
              isCaptain: makeCaptain,
              isViceCaptain: makeViceCaptain,
            },
          });
        }
      }

      return updated;
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Player archived.')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const existing = await this.prisma.player.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Player not found.');
    if (existing.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only archive players in your own organization.');
    }
    await this.prisma.player.update({ where: { id }, data: { deletedAt: new Date() } });
    return { deleted: true };
  }
}
