import { ExtraType, WicketType } from './enums';

export interface DeliveryInput {
  id: string;
  sequenceNumber: number;
  batsmanId: string;
  nonStrikerId: string;
  bowlerId: string;
  runsOffBat: number;
  extraRuns: number;
  extraType: ExtraType;
  penaltyRuns: number;
  isWicket: boolean;
  wicketType: WicketType;
  dismissedPlayerId?: string | null;
  fielderId?: string | null;
  nextBatsmanId?: string | null;
  commentaryText?: string | null;
  isDeleted?: boolean;
}

export interface BattingLine {
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  isRetiredHurt: boolean;
  wicketType: WicketType;
  dismissalBowlerId: string | null;
  dismissalFielderId: string | null;
  battingOrder: number;
}

export interface BowlingLine {
  playerId: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  economy: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  runs: number;
  overs: string;
  dismissedPlayerId: string;
  wicketType: WicketType;
  bowlerId: string;
}

export interface PartnershipSummary {
  batterOneId: string;
  batterTwoId: string;
  runs: number;
  balls: number;
  wicketNumber: number;
  isCurrent: boolean;
}

export interface RecentBallChip {
  deliveryId: string;
  label: string;
  runs: number;
  extraType: ExtraType;
  isWicket: boolean;
  isBoundary: boolean;
  overBall: string;
}

export interface InningsCalculation {
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  overs: string;
  oversDecimal: number;
  runRate: number;
  extrasTotal: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penalties: number;
  currentStrikerId: string | null;
  currentNonStrikerId: string | null;
  currentBowlerId: string | null;
  batting: BattingLine[];
  bowling: BowlingLine[];
  fallOfWickets: FallOfWicket[];
  partnerships: PartnershipSummary[];
  currentPartnership: PartnershipSummary | null;
  lastSixBalls: RecentBallChip[];
  isAllOut: boolean;
  isOversComplete: boolean;
  requiredRunRate: number | null;
  runsRemaining: number | null;
  ballsRemaining: number | null;
}

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInOver = legalBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function isLegalDelivery(extraType: ExtraType): boolean {
  return extraType !== ExtraType.WIDE && extraType !== ExtraType.NO_BALL && extraType !== ExtraType.PENALTY;
}

export function isBowlerWicket(wicketType: WicketType): boolean {
  return (
    wicketType === WicketType.BOWLED ||
    wicketType === WicketType.CAUGHT ||
    wicketType === WicketType.LBW ||
    wicketType === WicketType.STUMPED ||
    wicketType === WicketType.HIT_WICKET
  );
}

export function doesWicketCountAsFall(wicketType: WicketType): boolean {
  return wicketType !== WicketType.NONE && wicketType !== WicketType.RETIRED_HURT;
}

export function buildBallLabel(d: DeliveryInput): string {
  if (d.isWicket) {
    if (d.wicketType === WicketType.RETIRED_HURT) return 'RH';
    if (d.runsOffBat > 0) return `W+${d.runsOffBat}`;
    if (d.extraType === ExtraType.WIDE) return 'W+WD';
    if (d.extraType === ExtraType.NO_BALL) return 'W+NB';
    return 'W';
  }
  switch (d.extraType) {
    case ExtraType.WIDE:
      return d.extraRuns > 1 ? `${d.extraRuns}WD` : 'WD';
    case ExtraType.NO_BALL:
      return d.runsOffBat > 0 ? `${d.runsOffBat}+NB` : 'NB';
    case ExtraType.BYE:
      return `${d.extraRuns}B`;
    case ExtraType.LEG_BYE:
      return `${d.extraRuns}LB`;
    case ExtraType.PENALTY:
      return `${d.penaltyRuns}P`;
    default:
      return String(d.runsOffBat);
  }
}

export function generateAutoCommentary(
  d: DeliveryInput,
  names: { batsman?: string; bowler?: string; fielder?: string; dismissed?: string },
): string {
  if (d.commentaryText && d.commentaryText.trim().length > 0) return d.commentaryText.trim();
  const batter = names.batsman || 'Batter';
  const bowler = names.bowler || 'Bowler';
  const fielder = names.fielder || 'fielder';
  const dismissed = names.dismissed || batter;

  if (d.isWicket) {
    switch (d.wicketType) {
      case WicketType.BOWLED:
        return `OUT! Bowled! ${bowler} crashes through ${dismissed}'s defense.`;
      case WicketType.CAUGHT:
        return `OUT! Caught! ${dismissed} skies it and ${fielder} completes the catch off ${bowler}.`;
      case WicketType.LBW:
        return `OUT! LBW! ${bowler} traps ${dismissed} right in front of the stumps.`;
      case WicketType.STUMPED:
        return `OUT! Stumped! Sharp work by ${fielder} off ${bowler} to dismiss ${dismissed}.`;
      case WicketType.RUN_OUT:
        return `OUT! Run out! Brilliant throw by ${fielder} catches ${dismissed} short of the crease.`;
      case WicketType.HIT_WICKET:
        return `OUT! Hit wicket! ${dismissed} dislodges the bails off ${bowler}.`;
      case WicketType.RETIRED_HURT:
        return `${dismissed} retires hurt and walks off the field.`;
      default:
        return `OUT! ${dismissed} is dismissed off ${bowler}.`;
    }
  }
  if (d.extraType === ExtraType.WIDE) return `Wide ball from ${bowler}. ${d.extraRuns} extra added.`;
  if (d.extraType === ExtraType.NO_BALL) {
    return d.runsOffBat > 0
      ? `No ball from ${bowler}! ${batter} takes ${d.runsOffBat} off the bat.`
      : `No ball from ${bowler}. Free hit coming up!`;
  }
  if (d.extraType === ExtraType.BYE) return `${d.extraRuns} bye(s) taken cleanly.`;
  if (d.extraType === ExtraType.LEG_BYE) return `${d.extraRuns} leg bye(s) off the pads.`;
  if (d.extraType === ExtraType.PENALTY) return `Penalty: ${d.penaltyRuns} runs awarded.`;

  if (d.runsOffBat === 6) return `SIX! ${batter} launches ${bowler} high over the boundary!`;
  if (d.runsOffBat === 4) return `FOUR! Crisp stroke by ${batter} off ${bowler} finds the rope.`;
  if (d.runsOffBat === 0) return `Dot ball. ${bowler} keeps it tight to ${batter}.`;
  return `${batter} plays ${bowler} for ${d.runsOffBat} run${d.runsOffBat > 1 ? 's' : ''}.`;
}

/**
 * Pure deterministic cricket innings calculator.
 * Always recomputes from the ordered delivery ledger so undo, edit, and
 * correction operations never drift state.
 */
export function calculateInnings(
  rawDeliveries: DeliveryInput[],
  options: {
    oversLimit: number;
    maxWickets?: number;
    targetRuns?: number | null;
    openingStrikerId?: string | null;
    openingNonStrikerId?: string | null;
    openingBowlerId?: string | null;
  },
): InningsCalculation {
  const maxWickets = options.maxWickets ?? 10;
  const deliveries = rawDeliveries
    .filter((d) => !d.isDeleted)
    .slice()
    .sort((a, b) => a.sequenceNumber - b.sequenceNumber);

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;
  let penalties = 0;

  let currentStrikerId: string | null = options.openingStrikerId ?? null;
  let currentNonStrikerId: string | null = options.openingNonStrikerId ?? null;
  let currentBowlerId: string | null = options.openingBowlerId ?? null;

  const battingMap = new Map<string, BattingLine>();
  const bowlingMap = new Map<string, BowlingLine>();
  const overRunsByBowlerOver = new Map<string, { bowlerId: string; runs: number; legalBalls: number }>();

  let orderCounter = 1;
  const ensureBatter = (playerId: string): BattingLine => {
    let line = battingMap.get(playerId);
    if (!line) {
      line = {
        playerId,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        isRetiredHurt: false,
        wicketType: WicketType.NONE,
        dismissalBowlerId: null,
        dismissalFielderId: null,
        battingOrder: orderCounter++,
      };
      battingMap.set(playerId, line);
    }
    return line;
  };

  const ensureBowler = (playerId: string): BowlingLine => {
    let line = bowlingMap.get(playerId);
    if (!line) {
      line = {
        playerId,
        legalBalls: 0,
        overs: '0.0',
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        economy: 0,
      };
      bowlingMap.set(playerId, line);
    }
    return line;
  };

  if (currentStrikerId) ensureBatter(currentStrikerId);
  if (currentNonStrikerId) ensureBatter(currentNonStrikerId);

  const fallOfWickets: FallOfWicket[] = [];
  const partnerships: PartnershipSummary[] = [];
  let activePartnership: PartnershipSummary | null =
    currentStrikerId && currentNonStrikerId
      ? {
          batterOneId: currentStrikerId,
          batterTwoId: currentNonStrikerId,
          runs: 0,
          balls: 0,
          wicketNumber: 1,
          isCurrent: true,
        }
      : null;

  const recentChips: RecentBallChip[] = [];

  for (const d of deliveries) {
    const batter = ensureBatter(d.batsmanId);
    ensureBatter(d.nonStrikerId);
    const bowler = ensureBowler(d.bowlerId);

    currentStrikerId = d.batsmanId;
    currentNonStrikerId = d.nonStrikerId;
    currentBowlerId = d.bowlerId;

    if (!activePartnership) {
      activePartnership = {
        batterOneId: d.batsmanId,
        batterTwoId: d.nonStrikerId,
        runs: 0,
        balls: 0,
        wicketNumber: totalWickets + 1,
        isCurrent: true,
      };
    }

    const ballRuns = d.runsOffBat + d.extraRuns + d.penaltyRuns;
    totalRuns += ballRuns;
    activePartnership.runs += ballRuns;

    const legal = isLegalDelivery(d.extraType);
    const overIndex = Math.floor(legalBalls / 6);
    const overKey = `${overIndex}:${d.bowlerId}`;

    // Extras tally
    if (d.extraType === ExtraType.WIDE) {
      wides += d.extraRuns;
      bowler.wides += d.extraRuns;
    } else if (d.extraType === ExtraType.NO_BALL) {
      noBalls += d.extraRuns;
      bowler.noBalls += d.extraRuns;
    } else if (d.extraType === ExtraType.BYE) {
      byes += d.extraRuns;
    } else if (d.extraType === ExtraType.LEG_BYE) {
      legByes += d.extraRuns;
    } else if (d.extraType === ExtraType.PENALTY) {
      penalties += d.penaltyRuns;
    }

    // Batter stats
    if (d.extraType !== ExtraType.WIDE && d.extraType !== ExtraType.PENALTY) {
      batter.balls += 1;
      activePartnership.balls += 1;
    }
    if (d.extraType === ExtraType.NONE || d.extraType === ExtraType.NO_BALL) {
      batter.runs += d.runsOffBat;
      if (d.runsOffBat === 4) batter.fours += 1;
      if (d.runsOffBat === 6) batter.sixes += 1;
    }

    // Bowler runs conceded (byes, leg byes, penalties not charged to bowler)
    let bowlerChargedRuns = 0;
    if (d.extraType === ExtraType.NONE) {
      bowlerChargedRuns = d.runsOffBat;
    } else if (d.extraType === ExtraType.WIDE) {
      bowlerChargedRuns = d.extraRuns;
    } else if (d.extraType === ExtraType.NO_BALL) {
      bowlerChargedRuns = d.runsOffBat + d.extraRuns;
    }
    bowler.runsConceded += bowlerChargedRuns;

    if (legal) {
      legalBalls += 1;
      bowler.legalBalls += 1;
      const ov = overRunsByBowlerOver.get(overKey) ?? { bowlerId: d.bowlerId, runs: 0, legalBalls: 0 };
      ov.runs += bowlerChargedRuns;
      ov.legalBalls += 1;
      overRunsByBowlerOver.set(overKey, ov);
    } else if (d.extraType !== ExtraType.PENALTY) {
      const ov = overRunsByBowlerOver.get(overKey) ?? { bowlerId: d.bowlerId, runs: 0, legalBalls: 0 };
      ov.runs += bowlerChargedRuns;
      overRunsByBowlerOver.set(overKey, ov);
    }

    recentChips.push({
      deliveryId: d.id,
      label: buildBallLabel(d),
      runs: ballRuns,
      extraType: d.extraType,
      isWicket: d.isWicket && d.wicketType !== WicketType.RETIRED_HURT,
      isBoundary:
        (d.extraType === ExtraType.NONE || d.extraType === ExtraType.NO_BALL) &&
        (d.runsOffBat === 4 || d.runsOffBat === 6),
      overBall: formatOvers(legalBalls),
    });

    // Determine physical run swaps for strike rotation
    const runningRuns =
      d.extraType === ExtraType.BYE || d.extraType === ExtraType.LEG_BYE
        ? d.extraRuns
        : d.extraType === ExtraType.WIDE
          ? Math.max(0, d.extraRuns - 1)
          : d.extraType === ExtraType.PENALTY
            ? 0
            : d.runsOffBat;

    if (runningRuns % 2 === 1) {
      const tmp = currentStrikerId;
      currentStrikerId = currentNonStrikerId;
      currentNonStrikerId = tmp;
    }

    // Wicket handling
    if (d.isWicket && d.wicketType !== WicketType.NONE) {
      const dismissedId = d.dismissedPlayerId ?? d.batsmanId;
      const dismissedLine = ensureBatter(dismissedId);

      if (d.wicketType === WicketType.RETIRED_HURT) {
        dismissedLine.isRetiredHurt = true;
        dismissedLine.wicketType = WicketType.RETIRED_HURT;
      } else {
        dismissedLine.isOut = true;
        dismissedLine.wicketType = d.wicketType;
        dismissedLine.dismissalBowlerId = isBowlerWicket(d.wicketType) ? d.bowlerId : null;
        dismissedLine.dismissalFielderId = d.fielderId ?? null;
        if (isBowlerWicket(d.wicketType)) {
          bowler.wickets += 1;
        }
        totalWickets += 1;
        fallOfWickets.push({
          wicketNumber: totalWickets,
          runs: totalRuns,
          overs: formatOvers(legalBalls),
          dismissedPlayerId: dismissedId,
          wicketType: d.wicketType,
          bowlerId: d.bowlerId,
        });
      }

      if (activePartnership) {
        activePartnership.isCurrent = false;
        partnerships.push(activePartnership);
        activePartnership = null;
      }

      if (d.nextBatsmanId) {
        ensureBatter(d.nextBatsmanId);
        if (dismissedId === currentStrikerId) {
          currentStrikerId = d.nextBatsmanId;
        } else if (dismissedId === currentNonStrikerId) {
          currentNonStrikerId = d.nextBatsmanId;
        }
        if (currentStrikerId && currentNonStrikerId) {
          activePartnership = {
            batterOneId: currentStrikerId,
            batterTwoId: currentNonStrikerId,
            runs: 0,
            balls: 0,
            wicketNumber: totalWickets + 1,
            isCurrent: true,
          };
        }
      } else {
        if (dismissedId === currentStrikerId) currentStrikerId = null;
        if (dismissedId === currentNonStrikerId) currentNonStrikerId = null;
      }
    }

    // End of over strike swap
    if (legal && legalBalls % 6 === 0) {
      const tmp = currentStrikerId;
      currentStrikerId = currentNonStrikerId;
      currentNonStrikerId = tmp;
    }
  }

  // Maidens
  for (const ov of overRunsByBowlerOver.values()) {
    if (ov.legalBalls === 6 && ov.runs === 0) {
      const bowler = bowlingMap.get(ov.bowlerId);
      if (bowler) bowler.maidens += 1;
    }
  }

  // Finalize derived metrics
  const batting = Array.from(battingMap.values())
    .sort((a, b) => a.battingOrder - b.battingOrder)
    .map((line) => ({
      ...line,
      strikeRate: line.balls > 0 ? Number(((line.runs / line.balls) * 100).toFixed(2)) : 0,
    }));

  const bowling = Array.from(bowlingMap.values()).map((line) => ({
    ...line,
    overs: formatOvers(line.legalBalls),
    economy: line.legalBalls > 0 ? Number((line.runsConceded / (line.legalBalls / 6)).toFixed(2)) : 0,
  }));

  if (activePartnership) {
    partnerships.push(activePartnership);
  }

  const oversDecimal = Number((legalBalls / 6).toFixed(4));
  const runRate = legalBalls > 0 ? Number((totalRuns / (legalBalls / 6)).toFixed(2)) : 0;
  const maxBalls = options.oversLimit * 6;
  const isOversComplete = legalBalls >= maxBalls;
  const isAllOut = totalWickets >= maxWickets;

  let requiredRunRate: number | null = null;
  let runsRemaining: number | null = null;
  let ballsRemaining: number | null = null;

  if (options.targetRuns !== null && options.targetRuns !== undefined) {
    runsRemaining = Math.max(0, options.targetRuns - totalRuns);
    ballsRemaining = Math.max(0, maxBalls - legalBalls);
    if (runsRemaining === 0) {
      requiredRunRate = 0;
    } else if (ballsRemaining > 0) {
      requiredRunRate = Number((runsRemaining / (ballsRemaining / 6)).toFixed(2));
    } else {
      requiredRunRate = null;
    }
  }

  return {
    totalRuns,
    totalWickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    oversDecimal,
    runRate,
    extrasTotal: wides + noBalls + byes + legByes + penalties,
    wides,
    noBalls,
    byes,
    legByes,
    penalties,
    currentStrikerId,
    currentNonStrikerId,
    currentBowlerId,
    batting,
    bowling,
    fallOfWickets,
    partnerships,
    currentPartnership: activePartnership,
    lastSixBalls: recentChips.slice(-6),
    isAllOut,
    isOversComplete,
    requiredRunRate,
    runsRemaining,
    ballsRemaining,
  };
}

export function calculateMatchResult(params: {
  teamAName: string;
  teamBName: string;
  firstInningsTeamName: string;
  secondInningsTeamName: string;
  firstInningsRuns: number;
  secondInningsRuns: number;
  secondInningsWickets: number;
  maxWickets?: number;
}): { winnerTeamName: string | null; resultText: string; isTie: boolean } {
  const maxWickets = params.maxWickets ?? 10;
  if (params.secondInningsRuns > params.firstInningsRuns) {
    const wicketsLeft = Math.max(1, maxWickets - params.secondInningsWickets);
    return {
      winnerTeamName: params.secondInningsTeamName,
      resultText: `${params.secondInningsTeamName} won by ${wicketsLeft} wicket${wicketsLeft > 1 ? 's' : ''}`,
      isTie: false,
    };
  }
  if (params.firstInningsRuns > params.secondInningsRuns) {
    const runsDiff = params.firstInningsRuns - params.secondInningsRuns;
    return {
      winnerTeamName: params.firstInningsTeamName,
      resultText: `${params.firstInningsTeamName} won by ${runsDiff} run${runsDiff > 1 ? 's' : ''}`,
      isTie: false,
    };
  }
  return {
    winnerTeamName: null,
    resultText: 'Match Tied',
    isTie: true,
  };
}

export function calculateNrr(
  runsScored: number,
  oversFaced: number,
  runsConceded: number,
  oversBowled: number,
): number {
  const forRate = oversFaced > 0 ? runsScored / oversFaced : 0;
  const againstRate = oversBowled > 0 ? runsConceded / oversBowled : 0;
  return Number((forRate - againstRate).toFixed(3));
}
