'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Check, Share2, Tv, VideoOff } from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { BallChip, MatchSnapshot } from '@/components/scoring/types';
import { apiFetch } from '@/lib/api';
import { getLiveSocket } from '@/lib/socket';

export default function PublicLiveMatchPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [tab, setTab] = useState<'scorecard' | 'commentary' | 'stats'>('scorecard');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<MatchSnapshot>(`/scoring/${matchId}`)
      .then((res) => setSnapshot(res.data ?? null))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load match.'));

    const socket = getLiveSocket();
    socket.emit('joinMatch', { matchId });
    const handler = (payload: { matchId: string; snapshot: MatchSnapshot }) => {
      if (payload.matchId === matchId && payload.snapshot) {
        setSnapshot(payload.snapshot);
      }
    };
    socket.on('scoreUpdated', handler);
    return () => {
      socket.off('scoreUpdated', handler);
      socket.emit('leaveMatch', { matchId });
    };
  }, [matchId]);

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const active = snapshot?.activeInnings;

  return (
    <div className="min-h-screen bg-cream">
      {/* Slim Public Header */}
      <header className="bg-burgundy text-cream border-b border-burgundy-light">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-4">
          <Link href="/">
            <CricNexaLogo variant="dark" size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="cream" onClick={copyShare}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Share'}
            </Button>
            <Link href={`/scoreboard/${matchId}`}>
              <Button size="sm" variant="outline" className="border-rose/40 bg-transparent text-cream hover:bg-cream/10 hover:text-cream">
                <Tv className="h-3.5 w-3.5" /> TV Mode
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {error ? (
          <Card className="p-10 text-center">
            <p className="font-bold text-burgundy">{error}</p>
            <Link href="/" className="mt-4 inline-block"><Button>Back Home</Button></Link>
          </Card>
        ) : !snapshot ? (
          <div className="h-64 rounded-3xl bg-cream-sand/70 animate-pulse" />
        ) : (
          <>
            {/* Match Scoreboard Header */}
            <section className="rounded-3xl bg-burgundy text-cream p-6 sm:p-8 shadow-elevated">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-rose">
                    {snapshot.match.tournament.name} · {snapshot.match.venue}
                  </p>
                  <h1 className="text-xl sm:text-2xl font-display font-bold mt-1">
                    {snapshot.match.teamA.name} <span className="text-rose font-normal">vs</span> {snapshot.match.teamB.name}
                  </h1>
                </div>
                <div className="flex items-center gap-2">
                  {snapshot.match.isDemo && <Badge variant="outline" className="bg-transparent border-rose/40 text-rose">DEMO MATCH</Badge>}
                  <Badge variant={snapshot.match.status === 'LIVE' ? 'live' : 'rose'}>
                    {snapshot.match.status.replace('_', ' ')}
                  </Badge>
                </div>
              </div>

              {active ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
                  <div className="md:col-span-7">
                    <p className="text-xs text-cream/75 uppercase tracking-wider mb-1">{active.battingTeam.name}</p>
                    <div className="flex items-baseline gap-3 flex-wrap">
                      <span className="font-display text-5xl sm:text-7xl font-bold">
                        {active.totalRuns}/{active.totalWickets}
                      </span>
                      <span className="text-xl text-rose font-semibold">
                        ({active.overs} / {active.oversLimit} ov)
                      </span>
                    </div>
                    {snapshot.match.resultText ? (
                      <p className="mt-2 text-sm font-bold text-rose">{snapshot.match.resultText}</p>
                    ) : active.targetRuns ? (
                      <p className="mt-2 text-sm text-rose">
                        Target {active.targetRuns} · Need {active.runsRemaining} runs from {active.ballsRemaining} balls
                      </p>
                    ) : null}
                  </div>
                  <div className="md:col-span-5 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-cream/10 p-3.5">
                      <p className="text-[11px] uppercase text-rose">Run Rate</p>
                      <p className="font-display text-2xl font-bold">{active.runRate.toFixed(2)}</p>
                    </div>
                    <div className="rounded-2xl bg-cream/10 p-3.5">
                      <p className="text-[11px] uppercase text-rose">
                        {active.requiredRunRate !== null ? 'Req. Rate' : 'Partnership'}
                      </p>
                      <p className="font-display text-2xl font-bold">
                        {active.requiredRunRate !== null
                          ? active.requiredRunRate.toFixed(2)
                          : active.currentPartnership
                            ? `${active.currentPartnership.runs}(${active.currentPartnership.balls})`
                            : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-cream/80 py-4">Match has not started yet. Check back after the toss.</p>
              )}

              {active && (
                <div className="mt-6 pt-5 border-t border-cream/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs space-y-1 text-cream/85">
                    <p><strong className="text-rose">On Strike:</strong> {active.currentStrikerName || '—'} · <strong className="text-rose">Non-Striker:</strong> {active.currentNonStrikerName || '—'}</p>
                    <p><strong className="text-rose">Bowler:</strong> {active.currentBowlerName || '—'}</p>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto">
                    <span className="text-[11px] text-cream/65 uppercase tracking-wider mr-1">Last 6:</span>
                    {active.lastSixBalls.map((b) => <BallChip key={b.deliveryId} ball={b} />)}
                  </div>
                </div>
              )}
            </section>

            {/* Stream Player Slot (Honest state — never shows fake stream) */}
            {snapshot.cameraStream?.playbackUrl ? (
              <Card className="p-4 bg-charcoal text-cream">
                <p className="text-xs font-bold uppercase tracking-wider text-rose mb-2">Live Video Broadcast</p>
                <div className="aspect-video rounded-xl bg-burgundy-deep flex items-center justify-center text-sm text-cream/80">
                  HLS Playback URL Ready: <code className="ml-2 text-rose">{snapshot.cameraStream.playbackUrl}</code>
                </div>
              </Card>
            ) : (
              <div className="rounded-2xl border border-cream-border bg-cream-card px-5 py-3.5 flex items-center gap-3 text-xs text-charcoal-muted">
                <VideoOff className="h-4 w-4 text-charcoal-light shrink-0" />
                <span>Live video stream is not active for this match. Public ball-by-ball scores remain live and free.</span>
              </div>
            )}

            {/* Tabs */}
            <div className="flex gap-2 border-b border-cream-border">
              {(['scorecard', 'commentary', 'stats'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2.5 text-sm font-bold capitalize border-b-2 transition ${
                    tab === t ? 'border-crimson text-burgundy' : 'border-transparent text-charcoal-light hover:text-burgundy'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {tab === 'scorecard' && (
              <div className="space-y-6">
                {snapshot.innings.map((inn) => (
                  <Card key={inn.id} className="p-5 overflow-x-auto">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-bold text-burgundy">
                        {inn.battingTeam.name} — {inn.totalRuns}/{inn.totalWickets} ({inn.overs} ov)
                      </h2>
                      <Badge variant="outline">Innings {inn.inningsNumber}</Badge>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                          <th className="py-2 text-left">Batter</th>
                          <th className="py-2 text-right">R</th>
                          <th className="py-2 text-right">B</th>
                          <th className="py-2 text-right">4s</th>
                          <th className="py-2 text-right">6s</th>
                          <th className="py-2 text-right">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-cream-border/60">
                        {inn.batting.map((b) => (
                          <tr key={b.playerId}>
                            <td className="py-2.5">
                              <p className="font-bold text-burgundy">{b.playerName}</p>
                              <p className="text-[11px] text-charcoal-light">
                                {b.isOut ? `${b.wicketType.replace('_', ' ')}${b.dismissalBowlerName ? ` b ${b.dismissalBowlerName}` : ''}` : b.isRetiredHurt ? 'Retired Hurt' : 'Not out'}
                              </p>
                            </td>
                            <td className="py-2.5 text-right font-bold">{b.runs}</td>
                            <td className="py-2.5 text-right">{b.balls}</td>
                            <td className="py-2.5 text-right">{b.fours}</td>
                            <td className="py-2.5 text-right">{b.sixes}</td>
                            <td className="py-2.5 text-right">{b.strikeRate}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="text-xs text-charcoal-muted mt-3">
                      Extras: <strong>{inn.extrasTotal}</strong> (WD {inn.wides}, NB {inn.noBalls}, B {inn.byes}, LB {inn.legByes}, P {inn.penalties})
                    </p>

                    <h3 className="text-sm font-bold text-burgundy mt-6 mb-2">Bowling</h3>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                          <th className="py-2 text-left">Bowler</th>
                          <th className="py-2 text-right">O</th>
                          <th className="py-2 text-right">M</th>
                          <th className="py-2 text-right">R</th>
                          <th className="py-2 text-right">W</th>
                          <th className="py-2 text-right">Econ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-cream-border/60">
                        {inn.bowling.map((bw) => (
                          <tr key={bw.playerId}>
                            <td className="py-2 font-semibold text-burgundy">{bw.playerName}</td>
                            <td className="py-2 text-right">{bw.overs}</td>
                            <td className="py-2 text-right">{bw.maidens}</td>
                            <td className="py-2 text-right">{bw.runsConceded}</td>
                            <td className="py-2 text-right font-bold text-crimson">{bw.wickets}</td>
                            <td className="py-2 text-right">{bw.economy}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Card>
                ))}
              </div>
            )}

            {tab === 'commentary' && (
              <Card className="p-5">
                <h2 className="text-base font-bold text-burgundy mb-4">Ball-by-Ball Commentary</h2>
                <div className="space-y-3">
                  {snapshot.commentary.map((c) => (
                    <div key={c.id} className="flex items-start gap-3 border-b border-cream-border/60 pb-3 text-sm">
                      <span className="font-mono text-xs font-bold text-crimson bg-cream-card border border-cream-border rounded-lg px-2 py-1 shrink-0">
                        {c.overBall || '•'}
                      </span>
                      <div className="flex-1">
                        {c.eventTag && <Badge variant={c.eventTag === 'WICKET' ? 'live' : 'burgundy'} className="mr-2 mb-1">{c.eventTag}</Badge>}
                        <span className="text-charcoal">{c.text}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {tab === 'stats' && active && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Card className="p-5">
                  <h3 className="text-base font-bold text-burgundy mb-3">Fall of Wickets</h3>
                  {active.fallOfWickets.length === 0 ? (
                    <p className="text-sm text-charcoal-muted">No wickets have fallen yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {active.fallOfWickets.map((f) => (
                        <div key={f.wicketNumber} className="flex justify-between text-sm border-b border-cream-border/50 pb-2">
                          <span className="font-bold text-crimson">{f.wicketNumber}-{f.runs} ({f.overs} ov)</span>
                          <span className="text-burgundy">{f.dismissedPlayerName}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
                <Card className="p-5">
                  <h3 className="text-base font-bold text-burgundy mb-3">Extras Breakdown</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-cream-card p-3">Wides: <strong>{active.wides}</strong></div>
                    <div className="rounded-xl bg-cream-card p-3">No Balls: <strong>{active.noBalls}</strong></div>
                    <div className="rounded-xl bg-cream-card p-3">Byes: <strong>{active.byes}</strong></div>
                    <div className="rounded-xl bg-cream-card p-3">Leg Byes: <strong>{active.legByes}</strong></div>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
