'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Maximize2, Minimize2 } from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { BallChip, MatchSnapshot } from '@/components/scoring/types';
import { apiFetch } from '@/lib/api';
import { getLiveSocket } from '@/lib/socket';

export default function TvScoreboardPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [layout, setLayout] = useState<'broadcast' | 'stadium' | 'cream'>('broadcast');
  const [eventFlash, setEventFlash] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    apiFetch<MatchSnapshot>(`/scoring/${matchId}`)
      .then((res) => setSnapshot(res.data ?? null))
      .catch(() => {});

    const socket = getLiveSocket();
    socket.emit('joinMatch', { matchId });
    const handler = (payload: { matchId: string; snapshot: MatchSnapshot; eventTag?: string | null }) => {
      if (payload.matchId === matchId && payload.snapshot) {
        setSnapshot(payload.snapshot);
        if (payload.eventTag && ['FOUR', 'SIX', 'WICKET'].includes(payload.eventTag)) {
          setEventFlash(payload.eventTag);
          setTimeout(() => setEventFlash(null), 2600);
        }
      }
    };
    socket.on('scoreUpdated', handler);
    return () => {
      socket.off('scoreUpdated', handler);
      socket.emit('leaveMatch', { matchId });
    };
  }, [matchId]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const active = snapshot?.activeInnings;
  const isLight = layout === 'cream';

  return (
    <div
      className={`min-h-screen flex flex-col justify-between p-6 sm:p-10 transition-colors relative overflow-hidden ${
        isLight
          ? 'bg-cream text-burgundy'
          : layout === 'stadium'
            ? 'bg-charcoal text-cream'
            : 'bg-burgundy text-cream'
      }`}
    >
      {/* Subtle Event Animation Flash */}
      {eventFlash && (
        <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-crimson/20 backdrop-blur-[2px]">
          <div className="rounded-3xl bg-crimson text-cream px-14 py-8 shadow-elevated animate-score-pop border-2 border-cream">
            <p className="font-display text-6xl sm:text-8xl font-bold tracking-wider">{eventFlash}!</p>
          </div>
        </div>
      )}

      {/* Top Minimal Strip */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <CricNexaLogo variant={isLight ? 'light' : 'dark'} size="md" />
          {snapshot && (
            <div className="hidden sm:block border-l border-current/20 pl-4">
              <p className="text-xs uppercase tracking-[0.2em] opacity-70">{snapshot.match.tournament.name}</p>
              <p className="text-sm font-bold">{snapshot.match.teamA.name} vs {snapshot.match.teamB.name}</p>
            </div>
          )}
        </div>

        {/* Discreet Layout & Fullscreen Controls */}
        <div className="flex items-center gap-2 opacity-60 hover:opacity-100 transition">
          {(['broadcast', 'stadium', 'cream'] as const).map((preset) => (
            <button
              key={preset}
              onClick={() => setLayout(preset)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                layout === preset ? 'bg-crimson text-cream border-crimson' : 'border-current/25'
              }`}
            >
              {preset}
            </button>
          ))}
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-full border border-current/25"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Giant TV Score Area */}
      <div className="my-auto py-8">
        {!snapshot || !active ? (
          <div className="text-center">
            <p className="font-display text-4xl font-bold opacity-80">Waiting for Live Match Feed</p>
            <p className="text-sm opacity-60 mt-2">Scores update automatically the moment the scorer records a ball.</p>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto">
            <p className="text-lg sm:text-2xl font-bold uppercase tracking-[0.18em] text-rose mb-2">
              {active.battingTeam.name} · Innings {active.inningsNumber}
            </p>
            <div className="flex items-baseline flex-wrap gap-6">
              <span className="font-display font-bold leading-none text-[5.5rem] sm:text-[9rem] lg:text-[11rem] tracking-tighter">
                {active.totalRuns}/{active.totalWickets}
              </span>
              <div className="space-y-2">
                <p className={`text-3xl sm:text-5xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                  {active.overs} <span className="text-xl sm:text-2xl font-normal opacity-80">/ {active.oversLimit} ov</span>
                </p>
                <p className="text-lg sm:text-2xl font-semibold opacity-85">
                  CRR {active.runRate.toFixed(2)}
                  {active.requiredRunRate !== null && ` · RRR ${active.requiredRunRate.toFixed(2)}`}
                </p>
              </div>
            </div>

            {active.targetRuns && !snapshot.match.resultText && (
              <p className={`mt-4 text-2xl sm:text-3xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                Target {active.targetRuns} — Need {active.runsRemaining} runs from {active.ballsRemaining} balls
              </p>
            )}
            {snapshot.match.resultText && (
              <p className="mt-4 text-2xl sm:text-4xl font-display font-bold text-rose">{snapshot.match.resultText}</p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Broadcast Ticker Bar */}
      {active && (
        <div
          className={`rounded-3xl border px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
            isLight ? 'bg-white border-cream-border' : 'bg-cream/10 border-cream/15'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-10">
            <div>
              <p className="text-[11px] uppercase tracking-widest opacity-65">Batters</p>
              <p className="text-base sm:text-lg font-bold mt-0.5">
                {active.currentStrikerName || '—'} * · {active.currentNonStrikerName || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest opacity-65">Bowling</p>
              <p className="text-base sm:text-lg font-bold mt-0.5">{active.currentBowlerName || '—'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto">
            <span className="text-xs uppercase tracking-widest opacity-65 mr-2 shrink-0">This Over</span>
            {active.lastSixBalls.map((b) => (
              <BallChip key={b.deliveryId} ball={b} size="lg" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
