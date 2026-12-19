'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ExternalLink, History, RotateCcw, Tv, Video } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, Modal } from '@/components/ui/primitives';
import { BallChip, MatchSnapshot } from '@/components/scoring/types';
import { apiFetch } from '@/lib/api';
import { getLiveSocket } from '@/lib/socket';

export default function LiveScoringConsolePage() {
  const { matchId } = useParams<{ matchId: string }>();
  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Active players for next ball
  const [strikerId, setStrikerId] = useState('');
  const [nonStrikerId, setNonStrikerId] = useState('');
  const [bowlerId, setBowlerId] = useState('');
  const [commentaryText, setCommentaryText] = useState('');

  // Start innings modal state
  const [battingTeamId, setBattingTeamId] = useState('');
  const [openStriker, setOpenStriker] = useState('');
  const [openNonStriker, setOpenNonStriker] = useState('');
  const [openBowler, setOpenBowler] = useState('');

  // Wicket & Extra modals
  const [wicketOpen, setWicketOpen] = useState(false);
  const [wicketType, setWicketType] = useState('CAUGHT');
  const [dismissedPlayerId, setDismissedPlayerId] = useState('');
  const [fielderId, setFielderId] = useState('');
  const [nextBatsmanId, setNextBatsmanId] = useState('');
  const [wicketRuns, setWicketRuns] = useState(0);

  const [extraOpen, setExtraOpen] = useState<null | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | 'PENALTY'>(null);
  const [extraRuns, setExtraRuns] = useState(1);
  const [extraBatRuns, setExtraBatRuns] = useState(0);

  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; action: string; reason: string; createdAt: string; correctedBy: { fullName: string } }>>([]);

  const syncFromSnapshot = useCallback((data: MatchSnapshot) => {
    setSnapshot(data);
    if (data.activeInnings) {
      setStrikerId(data.activeInnings.currentStrikerId || '');
      setNonStrikerId(data.activeInnings.currentNonStrikerId || '');
      setBowlerId(data.activeInnings.currentBowlerId || '');
    } else if (!battingTeamId) {
      setBattingTeamId(data.match.teamA.id);
    }
  }, [battingTeamId]);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<MatchSnapshot>(`/scoring/${matchId}`);
      if (res.data) syncFromSnapshot(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load match.');
    }
  }, [matchId, syncFromSnapshot]);

  useEffect(() => {
    load();
    const socket = getLiveSocket();
    socket.emit('joinMatch', { matchId });
    const handler = (payload: { matchId: string; snapshot: MatchSnapshot }) => {
      if (payload.matchId === matchId && payload.snapshot) {
        syncFromSnapshot(payload.snapshot);
      }
    };
    socket.on('scoreUpdated', handler);
    return () => {
      socket.off('scoreUpdated', handler);
      socket.emit('leaveMatch', { matchId });
    };
  }, [matchId, load, syncFromSnapshot]);

  const active = snapshot?.activeInnings;
  const battingRoster = snapshot
    ? active
      ? active.battingTeam.id === snapshot.match.teamA.id
        ? snapshot.match.teamA.roster
        : snapshot.match.teamB.roster
      : battingTeamId === snapshot.match.teamA.id
        ? snapshot.match.teamA.roster
        : snapshot.match.teamB.roster
    : [];
  const bowlingRoster = snapshot
    ? active
      ? active.bowlingTeam.id === snapshot.match.teamA.id
        ? snapshot.match.teamA.roster
        : snapshot.match.teamB.roster
      : battingTeamId === snapshot.match.teamA.id
        ? snapshot.match.teamB.roster
        : snapshot.match.teamA.roster
    : [];

  const recordBall = async (payload: Record<string, unknown>) => {
    if (!active) return;
    if (!strikerId || !nonStrikerId || !bowlerId) {
      setError('Select striker, non-striker, and bowler before recording a delivery.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<MatchSnapshot>(`/scoring/${matchId}/deliveries`, {
        method: 'POST',
        body: JSON.stringify({
          inningsId: active.id,
          batsmanId: strikerId,
          nonStrikerId,
          bowlerId,
          commentaryText: commentaryText.trim() || undefined,
          ...payload,
        }),
      });
      if (res.data) syncFromSnapshot(res.data);
      setCommentaryText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record delivery.');
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<MatchSnapshot>(`/scoring/${matchId}/undo`, {
        method: 'POST',
        body: JSON.stringify({ inningsId: active.id, reason: 'Scorer correction undo' }),
      });
      if (res.data) syncFromSnapshot(res.data);
      setNotice('Last delivery undone and scorecard recalculated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to undo.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartInnings = async (inningsNumber: number) => {
    if (!snapshot) return;
    const batId = inningsNumber === 2 && snapshot.innings[0]
      ? snapshot.innings[0].bowlingTeam.id
      : battingTeamId || snapshot.match.teamA.id;
    const bowlId = batId === snapshot.match.teamA.id ? snapshot.match.teamB.id : snapshot.match.teamA.id;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<MatchSnapshot>(`/scoring/${matchId}/innings/start`, {
        method: 'POST',
        body: JSON.stringify({
          inningsNumber,
          battingTeamId: batId,
          bowlingTeamId: bowlId,
          openingStrikerId: openStriker,
          openingNonStrikerId: openNonStriker,
          openingBowlerId: openBowler,
        }),
      });
      if (res.data) syncFromSnapshot(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start innings.');
    } finally {
      setBusy(false);
    }
  };

  const loadAudit = async () => {
    setAuditOpen(true);
    try {
      const res = await apiFetch<typeof auditLogs>(`/scoring/${matchId}/audit`);
      setAuditLogs(res.data ?? []);
    } catch {
      setAuditLogs([]);
    }
  };

  return (
    <DashboardShell
      title={snapshot ? `${snapshot.match.teamA.shortName} vs ${snapshot.match.teamB.shortName} — Scoring Desk` : 'Live Scoring Desk'}
      subtitle={snapshot ? `${snapshot.match.tournament.name} · ${snapshot.match.oversPerInnings} overs` : ''}
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={loadAudit}>
            <History className="h-3.5 w-3.5" /> Audit
          </Button>
          <Link href={`/live/${matchId}`} target="_blank">
            <Button size="sm" variant="outline"><ExternalLink className="h-3.5 w-3.5" /> Public</Button>
          </Link>
          <Link href={`/scoreboard/${matchId}`} target="_blank">
            <Button size="sm" variant="outline"><Tv className="h-3.5 w-3.5" /> TV</Button>
          </Link>
          <Link href={`/camera/${matchId}`}>
            <Button size="sm" variant="secondary"><Video className="h-3.5 w-3.5" /> Studio</Button>
          </Link>
        </div>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}
      {notice && <div className="mb-4"><AlertBanner message={notice} /></div>}

      {!snapshot ? (
        <div className="h-64 rounded-2xl bg-cream-sand/70 animate-pulse" />
      ) : !active || (active.isCompleted && snapshot.innings.length === 1 && snapshot.match.status !== 'COMPLETED') ? (
        <Card className="p-6 max-w-2xl mx-auto">
          <h2 className="text-xl font-bold text-burgundy">
            {snapshot.innings.length === 0 ? 'Start First Innings' : 'Start Second Innings (Run Chase)'}
          </h2>
          {snapshot.innings[0] && (
            <p className="text-sm text-crimson font-semibold mt-1">
              Target set: {snapshot.innings[0].totalRuns + 1} runs in {snapshot.match.oversPerInnings} overs
            </p>
          )}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {snapshot.innings.length === 0 && (
              <div className="sm:col-span-2">
                <label className="cn-label">Batting First</label>
                <select className="cn-input" value={battingTeamId || snapshot.match.teamA.id} onChange={(e) => setBattingTeamId(e.target.value)}>
                  <option value={snapshot.match.teamA.id}>{snapshot.match.teamA.name}</option>
                  <option value={snapshot.match.teamB.id}>{snapshot.match.teamB.name}</option>
                </select>
              </div>
            )}
            <div>
              <label className="cn-label">Opening Striker</label>
              <select className="cn-input" value={openStriker} onChange={(e) => setOpenStriker(e.target.value)}>
                <option value="">Select striker...</option>
                {(snapshot.innings.length === 1
                  ? (snapshot.innings[0].bowlingTeam.id === snapshot.match.teamA.id ? snapshot.match.teamA.roster : snapshot.match.teamB.roster)
                  : battingRoster
                ).map((r) => (
                  <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="cn-label">Opening Non-Striker</label>
              <select className="cn-input" value={openNonStriker} onChange={(e) => setOpenNonStriker(e.target.value)}>
                <option value="">Select non-striker...</option>
                {(snapshot.innings.length === 1
                  ? (snapshot.innings[0].bowlingTeam.id === snapshot.match.teamA.id ? snapshot.match.teamA.roster : snapshot.match.teamB.roster)
                  : battingRoster
                ).map((r) => (
                  <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="cn-label">Opening Bowler</label>
              <select className="cn-input" value={openBowler} onChange={(e) => setOpenBowler(e.target.value)}>
                <option value="">Select bowler...</option>
                {(snapshot.innings.length === 1
                  ? (snapshot.innings[0].battingTeam.id === snapshot.match.teamA.id ? snapshot.match.teamA.roster : snapshot.match.teamB.roster)
                  : bowlingRoster
                ).map((r) => (
                  <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>
                ))}
              </select>
            </div>
          </div>
          <Button
            className="mt-6 w-full"
            size="lg"
            loading={busy}
            disabled={!openStriker || !openNonStriker || !openBowler || openStriker === openNonStriker}
            onClick={() => handleStartInnings(snapshot.innings.length === 0 ? 1 : 2)}
          >
            Start Innings {snapshot.innings.length === 0 ? 1 : 2}
          </Button>
          <p className="text-xs text-charcoal-light mt-3">
            Note: Add players to both teams&apos; rosters under Teams before starting if dropdowns are empty.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Scoreboard & Controls */}
          <div className="lg:col-span-7 space-y-5">
            {/* Hero Score Banner */}
            <div className="rounded-3xl bg-burgundy text-cream p-6 shadow-elevated">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold uppercase tracking-widest text-rose">
                  Innings {active.inningsNumber} · {active.battingTeam.name}
                </span>
                <Badge variant={snapshot.match.status === 'LIVE' ? 'live' : 'rose'}>
                  {snapshot.match.status.replace('_', ' ')}
                </Badge>
              </div>
              <div className="flex items-baseline justify-between flex-wrap gap-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-5xl sm:text-6xl font-bold animate-score-pop">
                    {active.totalRuns}/{active.totalWickets}
                  </span>
                  <span className="text-lg font-semibold text-rose">
                    ({active.overs} / {active.oversLimit} ov)
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-xs text-cream/70">CRR <strong className="text-cream text-sm">{active.runRate.toFixed(2)}</strong></p>
                  {active.targetRuns && (
                    <p className="text-xs text-rose mt-0.5">
                      Need {active.runsRemaining} off {active.ballsRemaining} · RRR {active.requiredRunRate?.toFixed(2) ?? '—'}
                    </p>
                  )}
                </div>
              </div>
              {snapshot.match.resultText && (
                <p className="mt-3 text-sm font-bold text-rose">{snapshot.match.resultText}</p>
              )}
              <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-[11px] uppercase tracking-wider text-cream/65 mr-1 shrink-0">Recent:</span>
                {active.lastSixBalls.map((b) => <BallChip key={b.deliveryId} ball={b} />)}
              </div>
            </div>

            {/* Active Player Selectors */}
            <Card className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="cn-label">On Strike *</label>
                <select className="cn-input text-xs" value={strikerId} onChange={(e) => setStrikerId(e.target.value)}>
                  <option value="">Select...</option>
                  {battingRoster.map((r) => <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>)}
                </select>
              </div>
              <div>
                <label className="cn-label">Non-Striker</label>
                <select className="cn-input text-xs" value={nonStrikerId} onChange={(e) => setNonStrikerId(e.target.value)}>
                  <option value="">Select...</option>
                  {battingRoster.map((r) => <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>)}
                </select>
              </div>
              <div>
                <label className="cn-label">Bowler</label>
                <select className="cn-input text-xs" value={bowlerId} onChange={(e) => setBowlerId(e.target.value)}>
                  <option value="">Select...</option>
                  {bowlingRoster.map((r) => <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>)}
                </select>
              </div>
              <div className="sm:col-span-3">
                <input
                  className="cn-input text-xs"
                  placeholder="Optional custom commentary note (auto-generated if left blank)..."
                  value={commentaryText}
                  onChange={(e) => setCommentaryText(e.target.value)}
                />
              </div>
            </Card>

            {/* Scoring Keypad */}
            <Card className="p-5 space-y-4">
              <div>
                <p className="cn-label">Runs off Bat</p>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {[0, 1, 2, 3, 4, 5, 6].map((runs) => (
                    <button
                      key={runs}
                      disabled={busy || active.isCompleted}
                      onClick={() => recordBall({ runsOffBat: runs, extraType: 'NONE', extraRuns: 0 })}
                      className={`h-14 rounded-2xl font-display text-xl font-bold transition active:scale-95 border disabled:opacity-50 ${
                        runs === 4 || runs === 6
                          ? 'bg-burgundy text-cream border-burgundy hover:bg-burgundy-light'
                          : 'bg-cream-card text-burgundy border-cream-border hover:bg-cream-sand'
                      }`}
                    >
                      {runs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="cn-label">Extras &amp; Events</p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(['WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY'] as const).map((type) => (
                    <button
                      key={type}
                      disabled={busy || active.isCompleted}
                      onClick={() => {
                        setExtraRuns(type === 'PENALTY' ? 5 : 1);
                        setExtraBatRuns(0);
                        setExtraOpen(type);
                      }}
                      className="h-11 rounded-xl border border-rose bg-rose-light/50 text-burgundy text-xs font-bold hover:bg-rose-light transition"
                    >
                      {type.replace('_', ' ')}
                    </button>
                  ))}
                  <button
                    disabled={busy || active.isCompleted}
                    onClick={() => {
                      setDismissedPlayerId(strikerId);
                      setWicketRuns(0);
                      setWicketOpen(true);
                    }}
                    className="h-11 rounded-xl bg-crimson text-cream text-xs font-bold hover:bg-crimson-hover transition"
                  >
                    WICKET
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-cream-border flex flex-wrap items-center justify-between gap-2">
                <Button size="sm" variant="outline" onClick={handleUndo} disabled={busy}>
                  <RotateCcw className="h-3.5 w-3.5" /> Undo Last Ball
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const tmp = strikerId;
                    setStrikerId(nonStrikerId);
                    setNonStrikerId(tmp);
                  }}
                >
                  Swap Strike
                </Button>
                {active.inningsNumber === 1 && !active.isCompleted && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      if (!confirm('Close 1st innings now?')) return;
                      const res = await apiFetch<MatchSnapshot>(`/scoring/${matchId}/innings/${active.id}/complete`, { method: 'POST' });
                      if (res.data) syncFromSnapshot(res.data);
                    }}
                  >
                    End 1st Innings
                  </Button>
                )}
              </div>
            </Card>
          </div>

          {/* Right: Live Mini Scorecard & Commentary */}
          <div className="lg:col-span-5 space-y-5">
            <Card className="p-5 overflow-x-auto">
              <h3 className="text-sm font-bold text-burgundy mb-3">Batting Card</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-cream-border text-charcoal-light uppercase">
                    <th className="py-2 text-left">Batter</th>
                    <th className="py-2 text-right">R</th>
                    <th className="py-2 text-right">B</th>
                    <th className="py-2 text-right">4s</th>
                    <th className="py-2 text-right">6s</th>
                    <th className="py-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/50">
                  {active.batting.map((b) => (
                    <tr key={b.playerId}>
                      <td className="py-2 font-semibold text-burgundy">
                        {b.playerName}{b.playerId === strikerId && !b.isOut ? ' *' : ''}
                        <span className="block text-[10px] font-normal text-charcoal-light">
                          {b.isOut ? b.wicketType.replace('_', ' ') : b.isRetiredHurt ? 'retired hurt' : 'not out'}
                        </span>
                      </td>
                      <td className="py-2 text-right font-bold">{b.runs}</td>
                      <td className="py-2 text-right">{b.balls}</td>
                      <td className="py-2 text-right">{b.fours}</td>
                      <td className="py-2 text-right">{b.sixes}</td>
                      <td className="py-2 text-right">{b.strikeRate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[11px] text-charcoal-muted mt-3 pt-2 border-t border-cream-border">
                Extras: <strong>{active.extrasTotal}</strong> (wd {active.wides}, nb {active.noBalls}, b {active.byes}, lb {active.legByes}, p {active.penalties})
              </p>
            </Card>

            <Card className="p-5 overflow-x-auto">
              <h3 className="text-sm font-bold text-burgundy mb-3">Bowling Card</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-cream-border text-charcoal-light uppercase">
                    <th className="py-2 text-left">Bowler</th>
                    <th className="py-2 text-right">O</th>
                    <th className="py-2 text-right">M</th>
                    <th className="py-2 text-right">R</th>
                    <th className="py-2 text-right">W</th>
                    <th className="py-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/50">
                  {active.bowling.map((bw) => (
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

            <Card className="p-5 max-h-72 overflow-y-auto">
              <h3 className="text-sm font-bold text-burgundy mb-3">Ball-by-Ball Commentary</h3>
              <div className="space-y-2.5">
                {snapshot.commentary.map((c) => (
                  <div key={c.id} className="text-xs flex gap-2.5 border-b border-cream-border/50 pb-2">
                    <span className="font-mono font-bold text-crimson shrink-0 w-9">{c.overBall || '—'}</span>
                    <p className="text-charcoal-muted leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Extra Modal */}
      <Modal open={Boolean(extraOpen)} onClose={() => setExtraOpen(null)} title={`Record ${extraOpen?.replace('_', ' ')}`} size="sm">
        <div className="space-y-4">
          <div>
            <label className="cn-label">{extraOpen === 'PENALTY' ? 'Penalty Runs' : 'Extra Runs'}</label>
            <input type="number" min={1} max={10} className="cn-input" value={extraRuns} onChange={(e) => setExtraRuns(Number(e.target.value))} />
          </div>
          {extraOpen === 'NO_BALL' && (
            <div>
              <label className="cn-label">Runs Off Bat (on No Ball)</label>
              <input type="number" min={0} max={6} className="cn-input" value={extraBatRuns} onChange={(e) => setExtraBatRuns(Number(e.target.value))} />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setExtraOpen(null)}>Cancel</Button>
            <Button
              onClick={async () => {
                if (extraOpen === 'PENALTY') {
                  await recordBall({ extraType: 'PENALTY', penaltyRuns: extraRuns, extraRuns: 0, runsOffBat: 0 });
                } else {
                  await recordBall({ extraType: extraOpen, extraRuns, runsOffBat: extraOpen === 'NO_BALL' ? extraBatRuns : 0 });
                }
                setExtraOpen(null);
              }}
            >
              Confirm Delivery
            </Button>
          </div>
        </div>
      </Modal>

      {/* Wicket Modal */}
      <Modal open={wicketOpen} onClose={() => setWicketOpen(false)} title="Record Wicket / Dismissal">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Dismissal Type</label>
              <select className="cn-input" value={wicketType} onChange={(e) => setWicketType(e.target.value)}>
                <option value="CAUGHT">Caught</option>
                <option value="BOWLED">Bowled</option>
                <option value="LBW">LBW</option>
                <option value="RUN_OUT">Run Out</option>
                <option value="STUMPED">Stumped</option>
                <option value="HIT_WICKET">Hit Wicket</option>
                <option value="RETIRED_HURT">Retired Hurt</option>
              </select>
            </div>
            <div>
              <label className="cn-label">Dismissed Batter</label>
              <select className="cn-input" value={dismissedPlayerId} onChange={(e) => setDismissedPlayerId(e.target.value)}>
                <option value={strikerId}>{battingRoster.find((r) => r.playerId === strikerId)?.player.fullName || 'Striker'}</option>
                <option value={nonStrikerId}>{battingRoster.find((r) => r.playerId === nonStrikerId)?.player.fullName || 'Non-Striker'}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Fielder / Keeper (optional)</label>
              <select className="cn-input" value={fielderId} onChange={(e) => setFielderId(e.target.value)}>
                <option value="">None</option>
                {bowlingRoster.map((r) => <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="cn-label">Runs Completed on Ball</label>
              <input type="number" min={0} max={4} className="cn-input" value={wicketRuns} onChange={(e) => setWicketRuns(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="cn-label">Incoming Next Batter</label>
            <select className="cn-input" value={nextBatsmanId} onChange={(e) => setNextBatsmanId(e.target.value)}>
              <option value="">Select later / all out</option>
              {battingRoster.map((r) => <option key={r.playerId} value={r.playerId}>{r.player.fullName}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setWicketOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={async () => {
                await recordBall({
                  runsOffBat: wicketRuns,
                  isWicket: true,
                  wicketType,
                  dismissedPlayerId: dismissedPlayerId || strikerId,
                  fielderId: fielderId || undefined,
                  nextBatsmanId: nextBatsmanId || undefined,
                });
                setWicketOpen(false);
              }}
            >
              Record Wicket
            </Button>
          </div>
        </div>
      </Modal>

      {/* Audit Log Modal */}
      <Modal open={auditOpen} onClose={() => setAuditOpen(false)} title="Scoring Correction Audit Trail">
        {auditLogs.length === 0 ? (
          <p className="text-sm text-charcoal-muted">No corrections or undo operations recorded for this match.</p>
        ) : (
          <div className="space-y-3">
            {auditLogs.map((a) => (
              <div key={a.id} className="rounded-xl border border-cream-border bg-white p-3 text-xs">
                <div className="flex justify-between font-bold text-burgundy">
                  <span>{a.action}</span>
                  <span className="text-charcoal-light font-normal">{new Date(a.createdAt).toLocaleString('en-IN')}</span>
                </div>
                <p className="text-charcoal-muted mt-1">{a.reason} — by {a.correctedBy.fullName}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
