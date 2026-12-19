import { Body, ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { RoleName } from '@cricnexa/database';
import { PrismaService } from '../common/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AuthUser, CurrentUser, ResponseMessage, Roles } from '../common/decorators';

@Controller('teams')
export class TeamsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  @Get()
  @ResponseMessage('Teams retrieved.')
  async list(@CurrentUser() user: AuthUser, @Query('search') search?: string) {
    const where: Record<string, unknown> = { deletedAt: null };
    if (user.role !== RoleName.SUPER_ADMIN) where.ownerId = user.id;
    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { shortName: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }
    return this.prisma.team.findMany({
      where,
      include: {
        roster: { where: { leftAt: null }, include: { player: true } },
        _count: { select: { roster: true, registrations: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get(':id')
  @ResponseMessage('Team details retrieved.')
  async getById(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const team = await this.prisma.team.findFirst({
      where: { id, deletedAt: null },
      include: { roster: { where: { leftAt: null }, include: { player: true } } },
    });
    if (!team) throw new NotFoundException('Team not found.');
    if (team.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only view teams in your own organization.');
    }
    return team;
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post()
  @ResponseMessage('Team created successfully.')
  async create(
    @CurrentUser() user: AuthUser,
    @Body() body: {
      name: string;
      shortName: string;
      logoUrl?: string;
      city?: string;
      captainName?: string;
      viceCaptain?: string;
      managerName?: string;
      managerPhone?: string;
    },
  ) {
    return this.prisma.team.create({
      data: {
        ownerId: user.id,
        name: body.name.trim(),
        shortName: body.shortName.trim().toUpperCase().slice(0, 5),
        logoUrl: body.logoUrl?.trim() || null,
        city: body.city?.trim() || null,
        captainName: body.captainName?.trim() || null,
        viceCaptain: body.viceCaptain?.trim() || null,
        managerName: body.managerName?.trim() || null,
        managerPhone: body.managerPhone?.trim() || null,
      },
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Patch(':id')
  @ResponseMessage('Team updated successfully.')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    const existing = await this.prisma.team.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('Team not found.');
    if (existing.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only update your own teams.');
    }
    return this.prisma.team.update({
      where: { id },
      data: {
        ...(typeof body.name === 'string' ? { name: body.name.trim() } : {}),
        ...(typeof body.shortName === 'string' ? { shortName: body.shortName.trim().toUpperCase().slice(0, 5) } : {}),
        ...(body.city !== undefined ? { city: body.city ? String(body.city) : null } : {}),
        ...(body.captainName !== undefined ? { captainName: body.captainName ? String(body.captainName) : null } : {}),
        ...(body.viceCaptain !== undefined ? { viceCaptain: body.viceCaptain ? String(body.viceCaptain) : null } : {}),
        ...(body.managerName !== undefined ? { managerName: body.managerName ? String(body.managerName) : null } : {}),
      },
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Post(':id/players')
  @ResponseMessage('Player added to team roster.')
  async addPlayer(
    @CurrentUser() user: AuthUser,
    @Param('id') teamId: string,
    @Body() body: { playerId: string; jerseyNumber?: number; isCaptain?: boolean; isViceCaptain?: boolean },
  ) {
    const team = await this.prisma.team.findFirst({ where: { id: teamId, deletedAt: null } });
    if (!team) throw new NotFoundException('Team not found.');
    if (team.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only manage your own team roster.');
    }

    const player = await this.prisma.player.findFirst({ where: { id: body.playerId, deletedAt: null } });
    if (!player) throw new NotFoundException('Player not found.');
    if (player.ownerId !== team.ownerId && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('You can only add players belonging to your own organization.');
    }

    const exists = await this.prisma.teamPlayer.findUnique({
      where: { teamId_playerId: { teamId, playerId: body.playerId } },
    });
    if (exists && !exists.leftAt) {
      throw new ConflictException('Player is already in this team roster.');
    }

    await this.subscriptions.assertCanAddPlayerToTeam(team.ownerId, teamId);

    const makeCaptain = Boolean(body.isCaptain);
    const makeViceCaptain = !makeCaptain && Boolean(body.isViceCaptain);

    if (makeCaptain) {
      const existingCap = await this.prisma.teamPlayer.findFirst({
        where: { teamId, leftAt: null, isCaptain: true, NOT: { playerId: body.playerId } },
        include: { player: { select: { fullName: true } } },
      });
      if (existingCap) {
        throw new ConflictException(
          `Captain (C) is already assigned to ${existingCap.player.fullName}. Remove them as Captain first.`,
        );
      }
    }
    if (makeViceCaptain) {
      const existingVc = await this.prisma.teamPlayer.findFirst({
        where: { teamId, leftAt: null, isViceCaptain: true, NOT: { playerId: body.playerId } },
        include: { player: { select: { fullName: true } } },
      });
      if (existingVc) {
        throw new ConflictException(
          `Vice Captain (VC) is already assigned to ${existingVc.player.fullName}. Remove them as Vice Captain first.`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (makeCaptain) {
        await tx.team.update({ where: { id: teamId }, data: { captainName: player.fullName } });
      }
      if (makeViceCaptain) {
        await tx.team.update({ where: { id: teamId }, data: { viceCaptain: player.fullName } });
      }

      if (exists) {
        return tx.teamPlayer.update({
          where: { id: exists.id },
          data: {
            leftAt: null,
            jerseyNumber: body.jerseyNumber,
            isCaptain: makeCaptain,
            isViceCaptain: makeViceCaptain,
          },
          include: { player: true },
        });
      }

      return tx.teamPlayer.create({
        data: {
          teamId,
          playerId: body.playerId,
          jerseyNumber: body.jerseyNumber ?? null,
          isCaptain: makeCaptain,
          isViceCaptain: makeViceCaptain,
        },
        include: { player: true },
      });
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Patch(':id/players/:playerId/role')
  @ResponseMessage('Squad leadership role updated.')
  async updatePlayerLeadership(
    @CurrentUser() user: AuthUser,
    @Param('id') teamId: string,
    @Param('playerId') playerId: string,
    @Body() body: { isCaptain?: boolean; isViceCaptain?: boolean },
  ) {
    const team = await this.prisma.team.findFirst({ where: { id: teamId, deletedAt: null } });
    if (!team) throw new NotFoundException('Team not found.');
    if (team.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('Not authorized.');
    }

    const membership = await this.prisma.teamPlayer.findUnique({
      where: { teamId_playerId: { teamId, playerId } },
      include: { player: true },
    });
    if (!membership || membership.leftAt) {
      throw new NotFoundException('Player is not on this team roster.');
    }

    if (body.isCaptain === true) {
      const existingCap = await this.prisma.teamPlayer.findFirst({
        where: { teamId, leftAt: null, isCaptain: true, NOT: { playerId } },
        include: { player: { select: { fullName: true } } },
      });
      if (existingCap) {
        throw new ConflictException(
          `Captain (C) is already assigned to ${existingCap.player.fullName}. Remove them as Captain first.`,
        );
      }
    }
    if (body.isViceCaptain === true) {
      const existingVc = await this.prisma.teamPlayer.findFirst({
        where: { teamId, leftAt: null, isViceCaptain: true, NOT: { playerId } },
        include: { player: { select: { fullName: true } } },
      });
      if (existingVc) {
        throw new ConflictException(
          `Vice Captain (VC) is already assigned to ${existingVc.player.fullName}. Remove them as Vice Captain first.`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (body.isCaptain === true) {
        await tx.teamPlayer.update({
          where: { id: membership.id },
          data: { isCaptain: true, isViceCaptain: false },
        });
        await tx.team.update({
          where: { id: teamId },
          data: {
            captainName: membership.player.fullName,
            ...(membership.isViceCaptain ? { viceCaptain: null } : {}),
          },
        });
      } else if (body.isCaptain === false && membership.isCaptain) {
        await tx.teamPlayer.update({ where: { id: membership.id }, data: { isCaptain: false } });
        await tx.team.update({ where: { id: teamId }, data: { captainName: null } });
      }

      if (body.isViceCaptain === true) {
        await tx.teamPlayer.update({
          where: { id: membership.id },
          data: { isViceCaptain: true, isCaptain: false },
        });
        await tx.team.update({
          where: { id: teamId },
          data: {
            viceCaptain: membership.player.fullName,
            ...(membership.isCaptain ? { captainName: null } : {}),
          },
        });
      } else if (body.isViceCaptain === false && membership.isViceCaptain) {
        await tx.teamPlayer.update({ where: { id: membership.id }, data: { isViceCaptain: false } });
        await tx.team.update({ where: { id: teamId }, data: { viceCaptain: null } });
      }

      return tx.team.findUnique({
        where: { id: teamId },
        include: { roster: { where: { leftAt: null }, include: { player: true } } },
      });
    });
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':id/players/:playerId')
  @ResponseMessage('Player removed from roster.')
  async removePlayer(@CurrentUser() user: AuthUser, @Param('id') teamId: string, @Param('playerId') playerId: string) {
    const team = await this.prisma.team.findFirst({ where: { id: teamId, deletedAt: null } });
    if (!team) throw new NotFoundException('Team not found.');
    if (team.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('Not authorized.');
    }
    await this.prisma.teamPlayer.updateMany({
      where: { teamId, playerId },
      data: { leftAt: new Date() },
    });
    return { removed: true };
  }

  @Roles(RoleName.ORGANIZER, RoleName.SUPER_ADMIN)
  @Delete(':id')
  @ResponseMessage('Team archived.')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const team = await this.prisma.team.findFirst({ where: { id, deletedAt: null } });
    if (!team) throw new NotFoundException('Team not found.');
    if (team.ownerId !== user.id && user.role !== RoleName.SUPER_ADMIN) {
      throw new ForbiddenException('Not authorized.');
    }
    await this.prisma.team.update({ where: { id }, data: { deletedAt: new Date() } });
    return { deleted: true };
  }
}
