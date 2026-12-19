import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateInnings,
  calculateMatchResult,
  calculateNrr,
  DeliveryInput,
  ExtraType,
  isWithinLimit,
  WicketType,
} from './index';

function ball(overrides: Partial<DeliveryInput> & { sequenceNumber: number }): DeliveryInput {
  return {
    id: `d-${overrides.sequenceNumber}`,
    batsmanId: 'bat-1',
    nonStrikerId: 'bat-2',
    bowlerId: 'bowl-1',
    runsOffBat: 0,
    extraRuns: 0,
    extraType: ExtraType.NONE,
    penaltyRuns: 0,
    isWicket: false,
    wicketType: WicketType.NONE,
    ...overrides,
  };
}

describe('CricNexa Scoring Engine', () => {
  it('calculates legal deliveries, boundaries, strike rotation, and over rollover', () => {
    const deliveries: DeliveryInput[] = [
      ball({ sequenceNumber: 1, runsOffBat: 4, batsmanId: 'bat-1', nonStrikerId: 'bat-2' }),
      ball({ sequenceNumber: 2, runsOffBat: 1, batsmanId: 'bat-1', nonStrikerId: 'bat-2' }), // rotates to bat-2
      ball({ sequenceNumber: 3, runsOffBat: 6, batsmanId: 'bat-2', nonStrikerId: 'bat-1' }),
      ball({ sequenceNumber: 4, runsOffBat: 0, batsmanId: 'bat-2', nonStrikerId: 'bat-1' }),
      ball({ sequenceNumber: 5, runsOffBat: 2, batsmanId: 'bat-2', nonStrikerId: 'bat-1' }),
      ball({ sequenceNumber: 6, runsOffBat: 0, batsmanId: 'bat-2', nonStrikerId: 'bat-1' }), // end of over -> swaps back to bat-1
    ];

    const res = calculateInnings(deliveries, { oversLimit: 20 });
    assert.equal(res.totalRuns, 13);
    assert.equal(res.totalWickets, 0);
    assert.equal(res.legalBalls, 6);
    assert.equal(res.overs, '1.0');
    assert.equal(res.runRate, 13);
    assert.equal(res.currentStrikerId, 'bat-1');
    assert.equal(res.currentNonStrikerId, 'bat-2');

    const bat1 = res.batting.find((b) => b.playerId === 'bat-1');
    const bat2 = res.batting.find((b) => b.playerId === 'bat-2');
    assert.equal(bat1?.runs, 5);
    assert.equal(bat1?.fours, 1);
    assert.equal(bat2?.runs, 8);
    assert.equal(bat2?.sixes, 1);
  });

  it('handles wides, no-balls, byes, leg-byes, penalties, and maidens correctly', () => {
    const deliveries: DeliveryInput[] = [
      ball({ sequenceNumber: 1, extraType: ExtraType.WIDE, extraRuns: 1 }),
      ball({ sequenceNumber: 2, extraType: ExtraType.NO_BALL, extraRuns: 1, runsOffBat: 4 }),
      ball({ sequenceNumber: 3, extraType: ExtraType.BYE, extraRuns: 2 }),
      ball({ sequenceNumber: 4, extraType: ExtraType.LEG_BYE, extraRuns: 1 }),
      ball({ sequenceNumber: 5, extraType: ExtraType.PENALTY, penaltyRuns: 5 }),
      // Bowler 2 bowls a maiden over
      ball({ sequenceNumber: 6, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 7, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 8, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 9, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 10, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 11, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 12, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 13, bowlerId: 'bowl-2', runsOffBat: 0 }),
      ball({ sequenceNumber: 14, bowlerId: 'bowl-2', runsOffBat: 0 }),
    ];

    const res = calculateInnings(deliveries, { oversLimit: 20 });
    assert.equal(res.totalRuns, 14); // 1+1+4+2+1+5
    assert.equal(res.wides, 1);
    assert.equal(res.noBalls, 1);
    assert.equal(res.byes, 2);
    assert.equal(res.legByes, 1);
    assert.equal(res.penalties, 5);
    assert.equal(res.extrasTotal, 10);
    assert.equal(res.legalBalls, 11);
    assert.equal(res.overs, '1.5');

    const bowl1 = res.bowling.find((b) => b.playerId === 'bowl-1');
    assert.equal(bowl1?.runsConceded, 6); // 1 wide + 1 nb + 4 bat; byes/lb/penalty excluded
  });

  it('tracks wickets, bowler credit, retired hurt, fall of wickets, and recalculates on undo', () => {
    const deliveries: DeliveryInput[] = [
      ball({ sequenceNumber: 1, runsOffBat: 4 }),
      ball({
        sequenceNumber: 2,
        isWicket: true,
        wicketType: WicketType.CAUGHT,
        dismissedPlayerId: 'bat-1',
        fielderId: 'fld-1',
        nextBatsmanId: 'bat-3',
      }),
      ball({
        sequenceNumber: 3,
        batsmanId: 'bat-3',
        nonStrikerId: 'bat-2',
        isWicket: true,
        wicketType: WicketType.RUN_OUT,
        dismissedPlayerId: 'bat-2',
        fielderId: 'fld-2',
        nextBatsmanId: 'bat-4',
      }),
      ball({
        sequenceNumber: 4,
        batsmanId: 'bat-3',
        nonStrikerId: 'bat-4',
        isWicket: true,
        wicketType: WicketType.RETIRED_HURT,
        dismissedPlayerId: 'bat-3',
        nextBatsmanId: 'bat-5',
      }),
    ];

    const res = calculateInnings(deliveries, { oversLimit: 10 });
    assert.equal(res.totalWickets, 2); // retired hurt does not count as fall of wicket
    assert.equal(res.fallOfWickets.length, 2);
    const bowl1 = res.bowling.find((b) => b.playerId === 'bowl-1');
    assert.equal(bowl1?.wickets, 1); // caught credited, run out NOT credited

    const bat3 = res.batting.find((b) => b.playerId === 'bat-3');
    assert.equal(bat3?.isRetiredHurt, true);
    assert.equal(bat3?.isOut, false);

    // Undo last two balls
    const undone = calculateInnings(deliveries.slice(0, 2), { oversLimit: 10 });
    assert.equal(undone.totalWickets, 1);
    assert.equal(undone.currentStrikerId, 'bat-3');
  });

  it('calculates required run rate, match result, NRR, and subscription limits', () => {
    const chase = calculateInnings([ball({ sequenceNumber: 1, runsOffBat: 6 })], {
      oversLimit: 2,
      targetRuns: 18,
    });
    assert.equal(chase.runsRemaining, 12);
    assert.equal(chase.ballsRemaining, 11);
    assert.equal(chase.requiredRunRate, 6.55);

    const winByWickets = calculateMatchResult({
      teamAName: 'Pune Lions',
      teamBName: 'Mumbai Strikers',
      firstInningsTeamName: 'Pune Lions',
      secondInningsTeamName: 'Mumbai Strikers',
      firstInningsRuns: 150,
      secondInningsRuns: 151,
      secondInningsWickets: 4,
    });
    assert.equal(winByWickets.resultText, 'Mumbai Strikers won by 6 wickets');

    assert.equal(calculateNrr(160, 20, 140, 20), 1);
    assert.equal(isWithinLimit(0, 1), true);
    assert.equal(isWithinLimit(1, 1), false);
    assert.equal(isWithinLimit(99, null), true);
  });
});
