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
        ) : (() => {
          const strikerRow = active.batting.find((b) => b.playerId === active.currentStrikerId);
          const nonStrikerRow = active.batting.find((b) => b.playerId === active.currentNonStrikerId);
          const currentBatters = [
            ...(strikerRow ? [{ ...strikerRow, onStrike: true }] : []),
            ...(nonStrikerRow && nonStrikerRow.playerId !== strikerRow?.playerId
              ? [{ ...nonStrikerRow, onStrike: false }]
              : []),
          ];
          const bowlerRow = active.bowling.find((bw) => bw.playerId === active.currentBowlerId);

          return (
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left: Giant Team Score */}
            <div className="lg:col-span-6">
              <p className={`text-lg sm:text-2xl font-bold uppercase tracking-[0.18em] mb-2 ${isLight ? 'text-crimson' : 'text-rose'}`}>
                {active.battingTeam.name} · Innings {active.inningsNumber}
              </p>
              <div className="flex items-baseline flex-wrap gap-6">
                <span className="font-display font-extrabold leading-none text-[5.5rem] sm:text-[8.5rem] xl:text-[10.5rem] tracking-tighter">
                  {active.totalRuns}/{active.totalWickets}
                </span>
                <div className="space-y-1.5">
                  <p className={`text-3xl sm:text-4xl xl:text-5xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                    {active.overs}{' '}
                    <span className="text-xl sm:text-2xl font-normal opacity-80">/ {active.oversLimit} ov</span>
                  </p>
                  <p className="text-lg sm:text-2xl font-bold opacity-85">
                    CRR {active.runRate.toFixed(2)}
                    {active.requiredRunRate !== null && ` · RRR ${active.requiredRunRate.toFixed(2)}`}
                  </p>
                </div>
              </div>

              {active.targetRuns && !snapshot.match.resultText && (
                <p className={`mt-4 text-xl sm:text-2xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                  Target {active.targetRuns} — Need {active.runsRemaining} runs from {active.ballsRemaining} balls
                </p>
              )}
              {snapshot.match.resultText && (
                <p className={`mt-4 text-2xl sm:text-3xl font-display font-bold ${isLight ? 'text-crimson' : 'text-rose'}`}>
                  {snapshot.match.resultText}
                </p>
              )}
            </div>

            {/* Right: Live Batsmen Stats Table (Runs, Balls, 4s, 6s, SR) */}
            <div className="lg:col-span-6">
              <div
                className={`rounded-3xl border p-5 sm:p-7 backdrop-blur-sm ${
                  isLight
                    ? 'bg-white border-cream-border shadow-elevated'
                    : 'bg-white/5 border-white/15 shadow-elevated'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <p className={`text-xs font-bold uppercase tracking-[0.2em] ${isLight ? 'text-crimson' : 'text-rose'}`}>
                    At The Crease
                  </p>
                  {active.currentPartnership && (
                    <span className={`text-xs font-bold px-3 py-1 rounded-full ${isLight ? 'bg-cream-sand text-burgundy' : 'bg-white/10 text-cream'}`}>
                      P&apos;ship: {active.currentPartnership.runs} ({active.currentPartnership.balls})
                    </span>
                  )}
                </div>

                {currentBatters.length === 0 ? (
                  <p className="text-sm opacity-70 py-4">Waiting for opening batters...</p>
                ) : (
                  <table className="w-full text-left">
                    <thead>
                      <tr
                        className={`text-[11px] sm:text-xs font-bold uppercase tracking-widest border-b ${
                          isLight ? 'border-cream-border text-charcoal-light' : 'border-white/15 text-rose/80'
                        }`}
                      >
                        <th className="pb-3 pr-3">Batsman</th>
                        <th className="pb-3 px-2 text-right">R</th>
                        <th className="pb-3 px-2 text-right">B</th>
                        <th className="pb-3 px-2 text-right">4s</th>
                        <th className="pb-3 px-2 text-right">6s</th>
                        <th className="pb-3 pl-2 text-right">SR</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isLight ? 'divide-cream-border/70' : 'divide-white/10'}`}>
                      {currentBatters.map((b) => (
                        <tr key={b.playerId}>
                          <td className="py-4 pr-3">
                            <div className="flex items-center gap-2">
                              {b.onStrike && (
                                <span className={`h-2.5 w-2.5 rounded-full shrink-0 animate-pulse-dot ${isLight ? 'bg-crimson' : 'bg-rose'}`} />
                              )}
                              <span className="font-display text-lg sm:text-2xl font-extrabold truncate">
                                {b.playerName}{b.onStrike ? ' *' : ''}
                              </span>
                            </div>
                          </td>
                          <td className={`py-4 px-2 text-right font-display text-2xl sm:text-3xl font-extrabold ${isLight ? 'text-crimson' : 'text-cream'}`}>
                            {b.runs}
                          </td>
                          <td className="py-4 px-2 text-right font-display text-lg sm:text-xl font-bold opacity-80">
                            {b.balls}
                          </td>
                          <td className="py-4 px-2 text-right font-display text-lg sm:text-xl font-bold opacity-85">
                            {b.fours}
                          </td>
                          <td className="py-4 px-2 text-right font-display text-lg sm:text-xl font-bold opacity-85">
                            {b.sixes}
                          </td>
                          <td className={`py-4 pl-2 text-right font-display text-lg sm:text-xl font-bold ${isLight ? 'text-burgundy' : 'text-rose'}`}>
                            {b.strikeRate.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {bowlerRow && (
                  <div
                    className={`mt-4 pt-4 border-t flex items-center justify-between gap-4 text-sm sm:text-base ${
                      isLight ? 'border-cream-border' : 'border-white/15'
                    }`}
                  >
                    <div>
                      <span className={`text-[11px] font-bold uppercase tracking-widest block ${isLight ? 'text-charcoal-light' : 'text-rose/80'}`}>
                        Current Bowler
                      </span>
                      <span className="font-display font-bold text-base sm:text-lg">{bowlerRow.playerName}</span>
                    </div>
                    <div className="text-right font-display font-bold text-base sm:text-lg">
                      <span>{bowlerRow.wickets}-{bowlerRow.runsConceded}</span>
                      <span className="opacity-70 text-sm ml-2">({bowlerRow.overs} ov · Econ {bowlerRow.economy.toFixed(1)})</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {/* Bottom Broadcast Bar — Dedicated to This Over Ball Chips */}
      {active && (
        <div
          className={`rounded-3xl border px-6 py-4 flex items-center justify-center sm:justify-between gap-4 flex-wrap ${
            isLight ? 'bg-white border-cream-border' : 'bg-cream/10 border-cream/15'
          }`}
        >
          <span className={`text-xs sm:text-sm font-bold uppercase tracking-[0.22em] shrink-0 ${isLight ? 'text-crimson' : 'text-rose'}`}>
            This Over
          </span>
          <div className="flex items-center gap-3 overflow-x-auto py-0.5">
            {active.lastSixBalls.length === 0 ? (
              <span className="text-sm opacity-65">No deliveries bowled yet</span>
            ) : (
              active.lastSixBalls.map((b) => (
                <BallChip key={b.deliveryId} ball={b} size="lg" />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
