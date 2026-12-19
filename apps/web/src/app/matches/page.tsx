'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Plus, Radio, Tv, Video } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDateTime, oversFromBalls } from '@/lib/utils';

interface MatchItem {
  id: string;
  matchNumber?: number | null;
  roundName?: string | null;
  venue: string;
  scheduledAt: string;
  format: string;
  oversPerInnings: number;
  status: string;
  resultText?: string | null;
  tournament: { id: string; name: string };
  teamA: { id: string; name: string; shortName: string };
  teamB: { id: string; name: string; shortName: string };
  innings: Array<{ totalRuns: number; totalWickets: number; legalBalls: number }>;
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [tournaments, setTournaments] = useState<Array<{ id: string; name: string }>>([]);
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    tournamentId: '',
    teamAId: '',
    teamBId: '',
    venue: '',
    scheduledAt: new Date().toISOString().slice(0, 16),
    format: 'T20',
    oversPerInnings: 20,
    roundName: 'League Stage',
  });

  const load = useCallback(async () => {
    try {
      const [mRes, tRes, teamRes] = await Promise.all([
        apiFetch<MatchItem[]>('/matches'),
        apiFetch<{ items: Array<{ id: string; name: string }> }>('/tournaments'),
        apiFetch<Array<{ id: string; name: string }>>('/teams'),
      ]);
      setMatches(mRes.data ?? []);
      setTournaments(tRes.data?.items ?? []);
      setTeams(teamRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load matches.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/matches', {
        method: 'POST',
        body: JSON.stringify({ ...form, oversPerInnings: Number(form.oversPerInnings) }),
      });
      setOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not schedule match.');
    }
  };

  return (
    <DashboardShell
      title="Matches & Matchday Control"
      subtitle="Launch ball-by-ball scoring, public live scorecards, TV displays, and camera studios."
      actions={
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Schedule Match
        </Button>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}

      {matches.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No matches scheduled"
          description="Schedule a match manually or generate fixtures automatically inside a tournament."
          action={<Button onClick={() => setOpen(true)}>Schedule Match</Button>}
        />
      ) : (
        <div className="space-y-4">
          {matches.map((m) => {
            const inn = m.innings[m.innings.length - 1];
            return (
              <Card key={m.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-charcoal-muted">{m.tournament.name}</span>
                    <Badge variant={m.status === 'LIVE' ? 'live' : 'default'}>{m.status.replace('_', ' ')}</Badge>
                    <Badge variant="outline">{m.oversPerInnings} OV</Badge>
                  </div>
                  <h3 className="text-lg font-bold text-burgundy">
                    {m.teamA.name} <span className="text-rose font-normal">vs</span> {m.teamB.name}
                  </h3>
                  <p className="text-xs text-charcoal-muted mt-1">
                    {m.resultText || `${m.venue} · ${formatDateTime(m.scheduledAt)}`}
                  </p>
                  {inn && (
                    <p className="font-display text-xl font-bold text-crimson mt-1.5">
                      {inn.totalRuns}/{inn.totalWickets}{' '}
                      <span className="text-xs font-sans font-semibold text-charcoal-muted">
                        ({oversFromBalls(inn.legalBalls)} ov)
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/scoring/${m.id}`}>
                    <Button size="sm"><Radio className="h-3.5 w-3.5" /> Live Scoring</Button>
                  </Link>
                  <Link href={`/live/${m.id}`}>
                    <Button size="sm" variant="outline">Public Live</Button>
                  </Link>
                  <Link href={`/scoreboard/${m.id}`}>
                    <Button size="sm" variant="outline"><Tv className="h-3.5 w-3.5" /> TV Scoreboard</Button>
                  </Link>
                  <Link href={`/camera/${m.id}`}>
                    <Button size="sm" variant="secondary"><Video className="h-3.5 w-3.5" /> Camera Studio</Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Schedule Match">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="cn-label">Tournament</label>
            <select required className="cn-input" value={form.tournamentId} onChange={(e) => setForm({ ...form, tournamentId: e.target.value })}>
              <option value="">Select tournament...</option>
              {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Team A</label>
              <select required className="cn-input" value={form.teamAId} onChange={(e) => setForm({ ...form, teamAId: e.target.value })}>
                <option value="">Select team...</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="cn-label">Team B</label>
              <select required className="cn-input" value={form.teamBId} onChange={(e) => setForm({ ...form, teamBId: e.target.value })}>
                <option value="">Select team...</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Venue</label>
              <input required className="cn-input" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">Date &amp; Time</label>
              <input type="datetime-local" required className="cn-input" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Overs / Innings</label>
              <input type="number" min={1} max={100} required className="cn-input" value={form.oversPerInnings} onChange={(e) => setForm({ ...form, oversPerInnings: Number(e.target.value) })} />
            </div>
            <div>
              <label className="cn-label">Round</label>
              <input className="cn-input" value={form.roundName} onChange={(e) => setForm({ ...form, roundName: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Schedule Match</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
