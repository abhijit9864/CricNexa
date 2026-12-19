import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ExtraType, MatchStatus, Prisma, RoleName, WicketType } from '@cricnexa/database';
import {
  calculateInnings,
  calculateMatchResult,
  DeliveryInput,
  ExtraType as SharedExtraType,
  generateAutoCommentary,
  WicketType as SharedWicketType,
} from '@cricnexa/shared';
import { PrismaService } from '../common/prisma.service';
import { ScoringGateway } from './scoring.gateway';
import { AuthUser } from '../common/decorators';

@Injectable()
export class ScoringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: ScoringGateway,
  ) {}

  async assertCanScoreMatch(user: AuthUser, matchId: string) {
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, deletedAt: null },
      include: { tournament: { select: { organizerId: true } } },
    });
    if (!match) throw new NotFoundException('Match not found.');
    if (user.role === RoleName.SUPER_ADMIN) return;
    if (user.role === RoleName.ORGANIZER && match.tournament.organizerId === user.id) return;
    if (user.role === RoleName.SCORER && match.assignedScorerId === user.id) return;
    throw new ForbiddenException('You are not authorized to score this match. Only the organizer or assigned scorer may score.');
  }

  async getMatchSnapshot(matchId: string) {
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, deletedAt: null },
      include: {
        tournament: { select: { id: true, name: true, location: true, format: true, oversPerInnings: true, isDemo: true } },
        teamA: { include: { roster: { where: { leftAt: null }, include: { player: true } } } },
        teamB: { include: { roster: { where: { leftAt: null }, include: { player: true } } } },
        matchPlayers: { where: { isPlaying: true }, select: { teamId: true, playerId: true } },
        innings: {
          orderBy: { inningsNumber: 'asc' },
          include: {
            deliveries: { where: { isDeleted: false }, orderBy: { sequenceNumber: 'asc' } },
          },
        },
        commentary: { orderBy: { createdAt: 'desc' }, take: 60 },
        cameraStream: {
          include: {
            sources: { select: { id: true, label: true, type: true, isPrimary: true, status: true, resolution: true, playbackUrl: true } },
          },
        },
      },
    });
    if (!match) throw new NotFoundException('Match not found.');

    const playerNameMap = new Map<string, string>();
    for (const r of match.teamA.roster) playerNameMap.set(r.playerId, r.player.fullName);
    for (const r of match.teamB.roster) playerNameMap.set(r.playerId, r.player.fullName);

    // Filter scoring rosters to the match's selected Playing XI when defined
    const xiTeamAIds = new Set(match.matchPlayers.filter((mp) => mp.teamId === match.teamAId).map((mp) => mp.playerId));
    const xiTeamBIds = new Set(match.matchPlayers.filter((mp) => mp.teamId === match.teamBId).map((mp) => mp.playerId));
    const filteredTeamARoster = xiTeamAIds.size > 0 ? match.teamA.roster.filter((r) => xiTeamAIds.has(r.playerId)) : match.teamA.roster;
    const filteredTeamBRoster = xiTeamBIds.size > 0 ? match.teamB.roster.filter((r) => xiTeamBIds.has(r.playerId)) : match.teamB.roster;

    const inningsSnapshots = match.innings.map((inn) => {
      const calc = calculateInnings(
        inn.deliveries.map((d): DeliveryInput => ({
          id: d.id,
          sequenceNumber: d.sequenceNumber,
          batsmanId: d.batsmanId,
          nonStrikerId: d.nonStrikerId,
          bowlerId: d.bowlerId,
          runsOffBat: d.runsOffBat,
          extraRuns: d.extraRuns,
          extraType: d.extraType as SharedExtraType,
          penaltyRuns: d.penaltyRuns,
          isWicket: d.isWicket,
          wicketType: d.wicketType as SharedWicketType,
          dismissedPlayerId: d.dismissedPlayerId,
          fielderId: d.fielderId,
          nextBatsmanId: d.nextBatsmanId,
          commentaryText: d.commentaryText,
          isDeleted: d.isDeleted,
        })),
        {
          oversLimit: inn.oversLimit,
          targetRuns: inn.targetRuns,
          openingStrikerId: inn.openingStrikerId,
          openingNonStrikerId: inn.openingNonStrikerId,
          openingBowlerId: inn.openingBowlerId,
        },
      );

      const battingTeam = inn.battingTeamId === match.teamAId ? match.teamA : match.teamB;
      const bowlingTeam = inn.bowlingTeamId === match.teamAId ? match.teamA : match.teamB;

      return {
        id: inn.id,
        inningsNumber: inn.inningsNumber,
        battingTeam: { id: battingTeam.id, name: battingTeam.name, shortName: battingTeam.shortName },
        bowlingTeam: { id: bowlingTeam.id, name: bowlingTeam.name, shortName: bowlingTeam.shortName },
        oversLimit: inn.oversLimit,
        targetRuns: inn.targetRuns,
        isCompleted: inn.isCompleted,
        ...calc,
        batting: calc.batting.map((b) => ({
          ...b,
          playerName: playerNameMap.get(b.playerId) || 'Batter',
          dismissalBowlerName: b.dismissalBowlerId ? playerNameMap.get(b.dismissalBowlerId) || null : null,
          dismissalFielderName: b.dismissalFielderId ? playerNameMap.get(b.dismissalFielderId) || null : null,
        })),
        bowling: calc.bowling.map((bw) => ({
          ...bw,
          playerName: playerNameMap.get(bw.playerId) || 'Bowler',
        })),
        fallOfWickets: calc.fallOfWickets.map((f) => ({
          ...f,
          dismissedPlayerName: playerNameMap.get(f.dismissedPlayerId) || 'Batter',
          bowlerName: playerNameMap.get(f.bowlerId) || 'Bowler',
        })),
        currentPartnership: calc.currentPartnership
          ? {
              ...calc.currentPartnership,
              batterOneName: playerNameMap.get(calc.currentPartnership.batterOneId) || 'Batter',
              batterTwoName: playerNameMap.get(calc.currentPartnership.batterTwoId) || 'Batter',
            }
          : null,
        currentStrikerName: calc.currentStrikerId ? playerNameMap.get(calc.currentStrikerId) || null : null,
        currentNonStrikerName: calc.currentNonStrikerId ? playerNameMap.get(calc.currentNonStrikerId) || null : null,
        currentBowlerName: calc.currentBowlerId ? playerNameMap.get(calc.currentBowlerId) || null : null,
      };
    });

    const activeInnings = inningsSnapshots.find((i) => !i.isCompleted) ?? inningsSnapshots[inningsSnapshots.length - 1] ?? null;

    return {
      match: {
        id: match.id,
        matchNumber: match.matchNumber,
        roundName: match.roundName,
        venue: match.venue,
        scheduledAt: match.scheduledAt,
        format: match.format,
        oversPerInnings: match.oversPerInnings,
        status: match.status,
        tossWinnerId: match.tossWinnerId,
        tossDecision: match.tossDecision,
        winnerTeamId: match.winnerTeamId,
        resultText: match.resultText,
        isDemo: match.isDemo,
        tournament: match.tournament,
        teamA: { ...match.teamA, roster: filteredTeamARoster },
        teamB: { ...match.teamB, roster: filteredTeamBRoster },
      },
      innings: inningsSnapshots,
      activeInnings,
      commentary: match.commentary,
      cameraStream: match.cameraStream,
    };
  }

  private async syncInningsAggregates(tx: Prisma.TransactionClient, inningsId: string) {
    const innings = await tx.innings.findUniqueOrThrow({
      where: { id: inningsId },
      include: { deliveries: { where: { isDeleted: false }, orderBy: { sequenceNumber: 'asc' } } },
    });

    const calc = calculateInnings(
      innings.deliveries.map((d) => ({
        id: d.id,
        sequenceNumber: d.sequenceNumber,
        batsmanId: d.batsmanId,
        nonStrikerId: d.nonStrikerId,
        bowlerId: d.bowlerId,
        runsOffBat: d.runsOffBat,
        extraRuns: d.extraRuns,
        extraType: d.extraType as SharedExtraType,
        penaltyRuns: d.penaltyRuns,
        isWicket: d.isWicket,
        wicketType: d.wicketType as SharedWicketType,
        dismissedPlayerId: d.dismissedPlayerId,
        fielderId: d.fielderId,
        nextBatsmanId: d.nextBatsmanId,
        commentaryText: d.commentaryText,
        isDeleted: d.isDeleted,
      })),
      {
        oversLimit: innings.oversLimit,
        targetRuns: innings.targetRuns,
        openingStrikerId: innings.openingStrikerId,
        openingNonStrikerId: innings.openingNonStrikerId,
        openingBowlerId: innings.openingBowlerId,
      },
    );

    await tx.innings.update({
      where: { id: inningsId },
      data: {
        totalRuns: calc.totalRuns,
        totalWickets: calc.totalWickets,
        legalBalls: calc.legalBalls,
        extrasWides: calc.wides,
        extrasNoBalls: calc.noBalls,
        extrasByes: calc.byes,
        extrasLegByes: calc.legByes,
        extrasPenalty: calc.penalties,
        currentStrikerId: calc.currentStrikerId,
        currentNonStrikerId: calc.currentNonStrikerId,
        currentBowlerId: calc.currentBowlerId,
      },
    });

    await tx.battingScore.deleteMany({ where: { inningsId } });
    if (calc.batting.length > 0) {
      await tx.battingScore.createMany({
        data: calc.batting.map((b) => ({
          inningsId,
          playerId: b.playerId,
          battingOrder: b.battingOrder,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          strikeRate: b.strikeRate,
          isOut: b.isOut,
          isRetiredHurt: b.isRetiredHurt,
          wicketType: b.wicketType as WicketType,
          dismissalBowlerId: b.dismissalBowlerId,
          dismissalFielderId: b.dismissalFielderId,
        })),
      });
    }

    await tx.bowlingScore.deleteMany({ where: { inningsId } });
    if (calc.bowling.length > 0) {
      await tx.bowlingScore.createMany({
        data: calc.bowling.map((bw) => ({
          inningsId,
          playerId: bw.playerId,
          legalBalls: bw.legalBalls,
          overs: bw.overs,
          maidens: bw.maidens,
          runsConceded: bw.runsConceded,
          wickets: bw.wickets,
          wides: bw.wides,
          noBalls: bw.noBalls,
          economy: bw.economy,
        })),
      });
    }

    await tx.partnership.deleteMany({ where: { inningsId } });
    if (calc.partnerships.length > 0) {
      await tx.partnership.createMany({
        data: calc.partnerships.map((p) => ({
          inningsId,
          wicketNumber: p.wicketNumber,
          batterOneId: p.batterOneId,
          batterTwoId: p.batterTwoId,
          runs: p.runs,
          balls: p.balls,
          isCurrent: p.isCurrent,
        })),
      });
    }

    return calc;
  }

  async startInnings(
    matchId: string,
    body: {
      inningsNumber: number;
      battingTeamId: string;
      bowlingTeamId: string;
      openingStrikerId: string;
      openingNonStrikerId: string;
      openingBowlerId: string;
    },
  ) {
    const match = await this.prisma.match.findFirst({ where: { id: matchId, deletedAt: null }, include: { innings: true } });
    if (!match) throw new NotFoundException('Match not found.');

    const existing = match.innings.find((i) => i.inningsNumber === body.inningsNumber);
    if (existing) {
      throw new BadRequestException(`Innings ${body.inningsNumber} has already been started.`);
    }

    const firstInnings = match.innings.find((i) => i.inningsNumber === 1);
    const targetRuns = body.inningsNumber === 2 && firstInnings ? firstInnings.totalRuns + 1 : null;

    await this.prisma.$transaction(async (tx) => {
      if (body.inningsNumber === 2 && firstInnings && !firstInnings.isCompleted) {
        await tx.innings.update({ where: { id: firstInnings.id }, data: { isCompleted: true, completedAt: new Date() } });
      }
      await tx.innings.create({
        data: {
          matchId,
          inningsNumber: body.inningsNumber,
          battingTeamId: body.battingTeamId,
          bowlingTeamId: body.bowlingTeamId,
          oversLimit: match.oversPerInnings,
          targetRuns,
          openingStrikerId: body.openingStrikerId,
          openingNonStrikerId: body.openingNonStrikerId,
          openingBowlerId: body.openingBowlerId,
          currentStrikerId: body.openingStrikerId,
          currentNonStrikerId: body.openingNonStrikerId,
          currentBowlerId: body.openingBowlerId,
        },
      });
      await tx.match.update({
        where: { id: matchId },
        data: { status: MatchStatus.LIVE, startedAt: match.startedAt ?? new Date() },
      });
      await tx.commentary.create({
        data: {
          matchId,
          text: targetRuns
            ? `Innings 2 begins! Target set at ${targetRuns} runs from ${match.oversPerInnings} overs.`
            : `Match starts! First innings is underway.`,
          isEvent: true,
          eventTag: 'INNINGS',
        },
      });
    });

    const snapshot = await this.getMatchSnapshot(matchId);
    this.gateway.emitScoreUpdate(matchId, snapshot, 'INNINGS');
    return snapshot;
  }

  async recordDelivery(
    user: AuthUser,
    matchId: string,
    body: {
      inningsId: string;
      batsmanId: string;
      nonStrikerId: string;
      bowlerId: string;
      runsOffBat?: number;
      extraRuns?: number;
      extraType?: ExtraType;
      penaltyRuns?: number;
      isWicket?: boolean;
      wicketType?: WicketType;
      dismissedPlayerId?: string;
      fielderId?: string;
      nextBatsmanId?: string;
      commentaryText?: string;
    },
  ) {
    const innings = await this.prisma.innings.findFirst({
      where: { id: body.inningsId, matchId },
      include: { match: { include: { teamA: true, teamB: true } }, deliveries: { orderBy: { sequenceNumber: 'desc' }, take: 1 } },
    });
    if (!innings) throw new NotFoundException('Innings not found for this match.');
    if (innings.isCompleted) throw new BadRequestException('This innings is already completed.');

    const sequenceNumber = (innings.deliveries[0]?.sequenceNumber ?? 0) + 1;
    const extraType = body.extraType ?? ExtraType.NONE;
    const runsOffBat = Math.max(0, Number(body.runsOffBat) || 0);
    const extraRuns = Math.max(0, Number(body.extraRuns) || 0);
    const penaltyRuns = Math.max(0, Number(body.penaltyRuns) || 0);
    const isWicket = Boolean(body.isWicket) && body.wicketType !== WicketType.NONE;
    const wicketType = isWicket ? body.wicketType ?? WicketType.BOWLED : WicketType.NONE;

    const legal = extraType !== ExtraType.WIDE && extraType !== ExtraType.NO_BALL && extraType !== ExtraType.PENALTY;
    const nextLegal = innings.legalBalls + (legal ? 1 : 0);
    const overNumber = Math.floor(innings.legalBalls / 6);
    const ballInOver = legal ? ((nextLegal - 1) % 6) + 1 : innings.legalBalls % 6;

    // Fetch names for commentary
    const playerIds = [body.batsmanId, body.bowlerId, body.fielderId, body.dismissedPlayerId].filter(Boolean) as string[];
    const players = await this.prisma.player.findMany({ where: { id: { in: playerIds } }, select: { id: true, fullName: true } });
    const nameMap = new Map(players.map((p) => [p.id, p.fullName]));

    const commentary = generateAutoCommentary(
      {
        id: 'pending',
        sequenceNumber,
        batsmanId: body.batsmanId,
        nonStrikerId: body.nonStrikerId,
        bowlerId: body.bowlerId,
        runsOffBat,
        extraRuns,
        extraType: extraType as SharedExtraType,
        penaltyRuns,
        isWicket,
        wicketType: wicketType as SharedWicketType,
        dismissedPlayerId: body.dismissedPlayerId,
        fielderId: body.fielderId,
        commentaryText: body.commentaryText,
      },
      {
        batsman: nameMap.get(body.batsmanId),
        bowler: nameMap.get(body.bowlerId),
        fielder: body.fielderId ? nameMap.get(body.fielderId) : undefined,
        dismissed: body.dismissedPlayerId ? nameMap.get(body.dismissedPlayerId) : undefined,
      },
    );

    const eventTag = isWicket && wicketType !== WicketType.RETIRED_HURT
      ? 'WICKET'
      : runsOffBat === 6
        ? 'SIX'
        : runsOffBat === 4
          ? 'FOUR'
          : null;

    await this.prisma.$transaction(async (tx) => {
      const delivery = await tx.delivery.create({
        data: {
          inningsId: innings.id,
          sequenceNumber,
          overNumber,
          ballInOver,
          batsmanId: body.batsmanId,
          nonStrikerId: body.nonStrikerId,
          bowlerId: body.bowlerId,
          runsOffBat,
          extraRuns,
          extraType,
          penaltyRuns,
          isWicket,
          wicketType,
          dismissedPlayerId: isWicket ? body.dismissedPlayerId || body.batsmanId : null,
          fielderId: body.fielderId || null,
          nextBatsmanId: body.nextBatsmanId || null,
          commentaryText: commentary,
          scoredById: user.id,
        },
      });

      await tx.commentary.create({
        data: {
          matchId,
          inningsId: innings.id,
          deliveryId: delivery.id,
          overBall: `${overNumber}.${ballInOver}`,
          text: commentary,
          isEvent: Boolean(eventTag),
          eventTag,
        },
      });

      const calc = await this.syncInningsAggregates(tx, innings.id);

      // Check auto innings completion or chase victory
      const targetReached = innings.targetRuns !== null && calc.totalRuns >= innings.targetRuns;
      if (calc.isAllOut || calc.isOversComplete || targetReached) {
        await tx.innings.update({
          where: { id: innings.id },
          data: { isCompleted: true, completedAt: new Date() },
        });

        if (innings.inningsNumber === 1) {
          await tx.match.update({ where: { id: matchId }, data: { status: MatchStatus.INNINGS_BREAK } });
        } else if (innings.inningsNumber === 2) {
          const first = await tx.innings.findFirst({ where: { matchId, inningsNumber: 1 } });
          if (first) {
            const firstTeam = first.battingTeamId === innings.match.teamAId ? innings.match.teamA : innings.match.teamB;
            const secondTeam = innings.battingTeamId === innings.match.teamAId ? innings.match.teamA : innings.match.teamB;
            const result = calculateMatchResult({
              teamAName: innings.match.teamA.name,
              teamBName: innings.match.teamB.name,
              firstInningsTeamName: firstTeam.name,
              secondInningsTeamName: secondTeam.name,
              firstInningsRuns: first.totalRuns,
              secondInningsRuns: calc.totalRuns,
              secondInningsWickets: calc.totalWickets,
            });
            const winnerTeamId = result.winnerTeamName === firstTeam.name ? firstTeam.id : result.winnerTeamName === secondTeam.name ? secondTeam.id : null;
            await tx.match.update({
              where: { id: matchId },
              data: {
                status: MatchStatus.COMPLETED,
                completedAt: new Date(),
                winnerTeamId,
                resultText: result.resultText,
              },
            });
          }
        }
      }
    });

    const snapshot = await this.getMatchSnapshot(matchId);
    this.gateway.emitScoreUpdate(matchId, snapshot, eventTag);
    return snapshot;
  }

  async undoLastDelivery(user: AuthUser, matchId: string, inningsId: string, reason = 'Scorer undo') {
    const last = await this.prisma.delivery.findFirst({
      where: { inningsId, isDeleted: false },
      orderBy: { sequenceNumber: 'desc' },
    });
    if (!last) throw new BadRequestException('No deliveries available to undo.');

    await this.prisma.$transaction(async (tx) => {
      await tx.delivery.update({ where: { id: last.id }, data: { isDeleted: true } });
      await tx.innings.update({ where: { id: inningsId }, data: { isCompleted: false, completedAt: null } });
      await tx.match.update({ where: { id: matchId }, data: { status: MatchStatus.LIVE, winnerTeamId: null, resultText: null } });
      await tx.commentary.deleteMany({ where: { deliveryId: last.id } });
      await tx.scoreCorrection.create({
        data: {
          deliveryId: last.id,
          matchId,
          inningsId,
          action: 'UNDO',
          reason,
          previousState: last as unknown as Prisma.InputJsonValue,
          correctedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'DELIVERY_UNDONE',
          entityType: 'Delivery',
          entityId: last.id,
          metadata: { matchId, inningsId, reason },
        },
      });
      await this.syncInningsAggregates(tx, inningsId);
    });

    const snapshot = await this.getMatchSnapshot(matchId);
    this.gateway.emitScoreUpdate(matchId, snapshot, 'UNDO');
    return snapshot;
  }

  async completeInnings(matchId: string, inningsId: string) {
    const innings = await this.prisma.innings.findFirst({ where: { id: inningsId, matchId } });
    if (!innings) throw new NotFoundException('Innings not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.innings.update({ where: { id: inningsId }, data: { isCompleted: true, completedAt: new Date() } });
      if (innings.inningsNumber === 1) {
        await tx.match.update({ where: { id: matchId }, data: { status: MatchStatus.INNINGS_BREAK } });
      }
    });

    const snapshot = await this.getMatchSnapshot(matchId);
    this.gateway.emitScoreUpdate(matchId, snapshot, 'INNINGS');
    return snapshot;
  }

  async getCorrectionAudit(matchId: string) {
    return this.prisma.scoreCorrection.findMany({
      where: { matchId },
      include: { correctedBy: { select: { id: true, fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
