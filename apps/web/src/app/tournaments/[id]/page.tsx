'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CalendarDays, Plus, Radio, Tv, Users, Zap } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, formatDateTime, oversFromBalls } from '@/lib/utils';

interface TournamentDetail {
  id: string;
  name: string;
  description?: string | null;
  location: string;
  format: string;
  oversPerInnings: number;
  startDate: string;
  endDate: string;
  registrations: Array<{ id: string; groupName?: string | null; team: { id: string; name: string; shortName: string; _count: { roster: number } } }>;
  matches: Array<{
    id: string;
    matchNumber?: number | null;
    roundName?: string | null;
    venue: string;
    scheduledAt: string;
    status: string;
    resultText?: string | null;
    teamA: { name: string; shortName: string };
    teamB: { name: string; shortName: string };
    innings: Array<{ totalRuns: number; totalWickets: number; legalBalls: number }>;
  }>;
  pointsTable: Array<{
    teamId: string;
    teamName: string;
    shortName: string;
    played: number;
    won: number;
    lost: number;
    tied: number;
    points: number;
    nrr: number;
  }>;
}

export default function TournamentDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<TournamentDetail | null>(null);
  const [teams, setTeams] = useState<Array<{ id: string; name: string; shortName: string }>>([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<TournamentDetail>(`/tournaments/${params.id}`);
      setData(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tournament.');
    }
    apiFetch<Array<{ id: string; name: string; shortName: string }>>('/teams')
      .then((res) => setTeams(res.data ?? []))
      .catch(() => {});
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const registerTeam = async () => {
    if (!selectedTeamId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/tournaments/${params.id}/register-team`, {
        method: 'POST',
        body: JSON.stringify({ teamId: selectedTeamId }),
      });
      setMessage('Team registered to tournament.');
      setSelectedTeamId('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register team.');
    } finally {
      setBusy(false);
    }
  };

  const generateFixtures = async (mode: 'LEAGUE' | 'KNOCKOUT') => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<{ generatedCount: number }>(`/tournaments/${params.id}/generate-fixtures`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      });
      setMessage(`Generated ${res.data?.generatedCount ?? 0} ${mode.toLowerCase()} fixture(s).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate fixtures.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell
      title={data?.name || 'Tournament Details'}
      subtitle={data ? `${data.location} · ${data.format} (${data.oversPerInnings} overs) · ${formatDate(data.startDate)} – ${formatDate(data.endDate)}` : ''}
      actions={
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => generateFixtures('LEAGUE')}>
            <Zap className="h-3.5 w-3.5" /> League Fixtures
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => generateFixtures('KNOCKOUT')}>
            Knockout
          </Button>
        </div>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}
      {message && <div className="mb-4"><AlertBanner message={message} /></div>}

      {data && (
        <div className="space-y-6">
          {/* Points Table */}
          <Card className="p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-burgundy mb-4">Points Table &amp; NRR</h2>
            {data.pointsTable.length === 0 ? (
              <p className="text-sm text-charcoal-muted">Register teams below to build the standings table.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-border text-left text-xs uppercase tracking-wider text-charcoal-light">
                    <th className="py-2.5 pr-4">Team</th>
                    <th className="py-2.5 px-2 text-center">P</th>
                    <th className="py-2.5 px-2 text-center">W</th>
                    <th className="py-2.5 px-2 text-center">L</th>
                    <th className="py-2.5 px-2 text-center">T</th>
                    <th className="py-2.5 px-2 text-center">PTS</th>
                    <th className="py-2.5 pl-2 text-right">NRR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/60">
                  {data.pointsTable.map((row, idx) => (
                    <tr key={row.teamId}>
                      <td className="py-3 pr-4 font-bold text-burgundy">
                        <span className="text-charcoal-light mr-2">{idx + 1}.</span>
                        {row.teamName}
                      </td>
                      <td className="py-3 px-2 text-center">{row.played}</td>
                      <td className="py-3 px-2 text-center">{row.won}</td>
                      <td className="py-3 px-2 text-center">{row.lost}</td>
                      <td className="py-3 px-2 text-center">{row.tied}</td>
                      <td className="py-3 px-2 text-center font-bold text-crimson">{row.points}</td>
                      <td className="py-3 pl-2 text-right font-mono text-xs">{row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Registered Teams */}
            <Card className="p-5 lg:col-span-1">
              <h2 className="text-base font-bold text-burgundy flex items-center gap-2 mb-4">
                <Users className="h-4 w-4 text-crimson" /> Registered Teams ({data.registrations.length})
              </h2>
              <div className="flex gap-2 mb-4">
                <select className="cn-input text-xs" value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value)}>
                  <option value="">Select team...</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                <Button size="sm" onClick={registerTeam} disabled={!selectedTeamId || busy}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-2">
                {data.registrations.map((r) => (
                  <div key={r.id} className="rounded-xl border border-cream-border bg-cream-card px-3.5 py-2.5 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-burgundy">{r.team.name}</p>
                      <p className="text-[11px] text-charcoal-light">{r.team._count.roster} players</p>
                    </div>
                    <Badge>{r.team.shortName}</Badge>
                  </div>
                ))}
              </div>
            </Card>

            {/* Fixtures */}
            <Card className="p-5 lg:col-span-2">
              <h2 className="text-base font-bold text-burgundy flex items-center gap-2 mb-4">
                <CalendarDays className="h-4 w-4 text-crimson" /> Fixtures &amp; Results ({data.matches.length})
              </h2>
              {data.matches.length === 0 ? (
                <p className="text-sm text-charcoal-muted">No fixtures scheduled yet. Click League Fixtures or Knockout above.</p>
              ) : (
                <div className="space-y-3">
                  {data.matches.map((m) => {
                    const lastInn = m.innings[m.innings.length - 1];
                    return (
                      <div key={m.id} className="rounded-xl border border-cream-border bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-light">
                              #{m.matchNumber ?? '—'} · {m.roundName || 'Match'}
                            </span>
                            <Badge variant={m.status === 'LIVE' ? 'live' : 'default'}>{m.status.replace('_', ' ')}</Badge>
                          </div>
                          <p className="font-bold text-burgundy">{m.teamA.name} vs {m.teamB.name}</p>
                          <p className="text-xs text-charcoal-muted mt-0.5">
                            {m.resultText || `${m.venue} · ${formatDateTime(m.scheduledAt)}`}
                          </p>
                          {lastInn && (
                            <p className="text-xs font-bold text-crimson mt-1">
                              {lastInn.totalRuns}/{lastInn.totalWickets} ({oversFromBalls(lastInn.legalBalls)} ov)
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <Link href={`/scoring/${m.id}`}><Button size="sm"><Radio className="h-3.5 w-3.5" /> Score</Button></Link>
                          <Link href={`/live/${m.id}`}><Button size="sm" variant="outline">Live</Button></Link>
                          <Link href={`/scoreboard/${m.id}`}><Button size="sm" variant="outline"><Tv className="h-3.5 w-3.5" /></Button></Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
