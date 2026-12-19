'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface BallChipData {
  deliveryId: string;
  label: string;
  isWicket: boolean;
  isBoundary: boolean;
  extraType: string;
}

export function BallChip({ ball, size = 'md' }: { ball: BallChipData; size?: 'md' | 'lg' }) {
  const tone = ball.isWicket
    ? 'bg-crimson text-cream border-crimson'
    : ball.isBoundary
      ? 'bg-burgundy text-cream border-burgundy'
      : ball.extraType !== 'NONE'
        ? 'bg-rose-light text-burgundy border-rose'
        : ball.label === '0'
          ? 'bg-cream-sand text-charcoal-muted border-cream-border'
          : 'bg-white text-burgundy border-cream-border';

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full border font-display font-bold shrink-0',
        size === 'lg' ? 'h-12 min-w-12 px-2.5 text-base' : 'h-9 min-w-9 px-2 text-xs',
        tone,
      )}
    >
      {ball.label}
    </span>
  );
}

export interface SnapshotInnings {
  id: string;
  inningsNumber: number;
  battingTeam: { id: string; name: string; shortName: string };
  bowlingTeam: { id: string; name: string; shortName: string };
  oversLimit: number;
  targetRuns: number | null;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  requiredRunRate: number | null;
  runsRemaining: number | null;
  ballsRemaining: number | null;
  extrasTotal: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  penalties: number;
  isCompleted: boolean;
  currentStrikerId: string | null;
  currentNonStrikerId: string | null;
  currentBowlerId: string | null;
  currentStrikerName: string | null;
  currentNonStrikerName: string | null;
  currentBowlerName: string | null;
  currentPartnership: { batterOneName: string; batterTwoName: string; runs: number; balls: number } | null;
  lastSixBalls: BallChipData[];
  batting: Array<{
    playerId: string;
    playerName: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    isOut: boolean;
    isRetiredHurt: boolean;
    wicketType: string;
    dismissalBowlerName: string | null;
    dismissalFielderName: string | null;
  }>;
  bowling: Array<{
    playerId: string;
    playerName: string;
    overs: string;
    maidens: number;
    runsConceded: number;
    wickets: number;
    wides: number;
    noBalls: number;
    economy: number;
  }>;
  fallOfWickets: Array<{
    wicketNumber: number;
    runs: number;
    overs: string;
    dismissedPlayerName: string;
    wicketType: string;
  }>;
}

export interface MatchSnapshot {
  match: {
    id: string;
    matchNumber?: number | null;
    roundName?: string | null;
    venue: string;
    scheduledAt: string;
    format: string;
    oversPerInnings: number;
    status: string;
    resultText?: string | null;
    isDemo?: boolean;
    tournament: { id: string; name: string; location: string; format: string };
    teamA: { id: string; name: string; shortName: string; roster: Array<{ playerId: string; player: { id: string; fullName: string } }> };
    teamB: { id: string; name: string; shortName: string; roster: Array<{ playerId: string; player: { id: string; fullName: string } }> };
  };
  innings: SnapshotInnings[];
  activeInnings: SnapshotInnings | null;
  commentary: Array<{ id: string; overBall: string | null; text: string; isEvent: boolean; eventTag: string | null; createdAt: string }>;
  cameraStream?: { status: string; provider: string; playbackUrl?: string | null; sources?: Array<{ id: string; label: string; status: string; isPrimary: boolean; playbackUrl?: string | null }> } | null;
}
