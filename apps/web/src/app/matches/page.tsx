'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Check, Download, FileText, Pencil, Plus, Radio, Trash2, Tv, Users, Video } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { downloadMatchReport } from '@/lib/match-report';
import { formatDateTime, oversFromBalls } from '@/lib/utils';

interface RosterEntry {
  playerId: string;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  player: { id: string; fullName: string; playingRole: string };
}

interface TeamOption {
  id: string;
  name: string;
  shortName: string;
  roster: RosterEntry[];
}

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
  assignedScorer?: { id: string; fullName: string; email: string } | null;
  innings: Array<{ totalRuns: number; totalWickets: number; legalBalls: number }>;
  matchPlayers?: Array<{ teamId: string; playerId: string; isPlaying: boolean }>;
}

interface ScorerOption {
  id: string;
  fullName: string;
  email: string;
}

function PlayingXIPicker({
  label,
  team,
  selectedIds,
  onChange,
}: {
  label: string;
  team: TeamOption | undefined;
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
}) {
  if (!team) return null;

  const togglePlayer = (playerId: string) => {
    if (selectedIds.includes(playerId)) {
      onChange(selectedIds.filter((id) => id !== playerId));
    } else if (selectedIds.length < 11) {
      onChange([...selectedIds, playerId]);
    }
  };

  const selectUpTo11 = () => {
    onChange(team.roster.slice(0, 11).map((r) => r.playerId));
  };

  return (
    <div className="rounded-xl border border-cream-border bg-white p-3.5">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="h-3.5 w-3.5 text-crimson shrink-0" />
          <p className="text-xs font-bold text-burgundy truncate">{label}: {team.name}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${selectedIds.length === 11 ? 'bg-burgundy text-white' : 'bg-cream-sand text-burgundy'}`}>
            {selectedIds.length} / 11
          </span>
          {team.roster.length > 0 && selectedIds.length < Math.min(11, team.roster.length) && (
            <button
              type="button"
              onClick={selectUpTo11}
              className="text-[11px] font-bold text-crimson hover:underline"
            >
              Auto-pick
            </button>
          )}
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] font-bold text-charcoal-light hover:text-burgundy"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {team.roster.length === 0 ? (
        <p className="text-xs text-charcoal-muted py-2">
          No players assigned to {team.name} yet. Add players under Teams or Players.
        </p>
      ) : (
        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
          {team.roster.map((r) => {
            const checked = selectedIds.includes(r.playerId);
            const disabled = !checked && selectedIds.length >= 11;
            const isWk = r.player.playingRole === 'WICKET_KEEPER';
            return (
              <button
                key={r.playerId}
                type="button"
                disabled={disabled}
                onClick={() => togglePlayer(r.playerId)}
                className={`w-full rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-left transition ${
                  checked
                    ? 'bg-burgundy/5 border-burgundy text-burgundy'
                    : 'bg-white border-cream-border text-charcoal hover:border-rose'
                } ${disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-4 w-4 rounded flex items-center justify-center border shrink-0 ${
                      checked ? 'bg-burgundy border-burgundy text-white' : 'border-cream-border bg-white'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <span className="text-xs font-bold truncate">{r.player.fullName}</span>
                  {r.isCaptain && <Badge variant="burgundy">C</Badge>}
                  {r.isViceCaptain && <Badge variant="rose">VC</Badge>}
                  {isWk && <Badge variant="outline">WK</Badge>}
                </div>
                <span className="text-[10px] text-charcoal-light shrink-0">
                  {r.player.playingRole.replace('_', ' ')}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const ROUND_OPTIONS = [
  'League Stage',
  'Qualifier 1',
  'Qualifier 2',
  'Semi Final',
  'Final',
  'Other',
] as const;

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [tournaments, setTournaments] = useState<Array<{ id: string; name: string }>>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [scorers, setScorers] = useState<ScorerOption[]>([]);
  const [open, setOpen] = useState(false);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [teamAPlayerIds, setTeamAPlayerIds] = useState<string[]>([]);
  const [teamBPlayerIds, setTeamBPlayerIds] = useState<string[]>([]);
  const [assignedScorerId, setAssignedScorerId] = useState<string>('');
  const [customRound, setCustomRound] = useState('');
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
      const [mRes, tRes, teamRes, scorerRes] = await Promise.all([
        apiFetch<MatchItem[]>('/matches'),
        apiFetch<{ items: Array<{ id: string; name: string }> }>('/tournaments'),
        apiFetch<TeamOption[]>('/teams'),
        apiFetch<ScorerOption[]>('/scorers').catch(() => ({ data: [] as ScorerOption[] })),
      ]);
      setMatches(mRes.data ?? []);
      setTournaments(tRes.data?.items ?? []);
      setTeams(teamRes.data ?? []);
      setScorers(scorerRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load matches.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNewMatch = () => {
    setEditingMatchId(null);
    setTeamAPlayerIds([]);
    setTeamBPlayerIds([]);
    setAssignedScorerId('');
    setCustomRound('');
    setForm({
      tournamentId: '',
      teamAId: '',
      teamBId: '',
      venue: '',
      scheduledAt: new Date().toISOString().slice(0, 16),
      format: 'T20',
      oversPerInnings: 20,
      roundName: 'League Stage',
    });
    setOpen(true);
  };

  const openEditMatch = (m: MatchItem) => {
    const existingRound = m.roundName || 'League Stage';
    const isPreset = ROUND_OPTIONS.slice(0, -1).includes(existingRound as (typeof ROUND_OPTIONS)[number]);
    setEditingMatchId(m.id);
    setCustomRound(isPreset ? '' : existingRound);
    setAssignedScorerId(m.assignedScorer?.id || '');
    setTeamAPlayerIds((m.matchPlayers ?? []).filter((mp) => mp.teamId === m.teamA.id).map((mp) => mp.playerId));
    setTeamBPlayerIds((m.matchPlayers ?? []).filter((mp) => mp.teamId === m.teamB.id).map((mp) => mp.playerId));
    setForm({
      tournamentId: m.tournament.id,
      teamAId: m.teamA.id,
      teamBId: m.teamB.id,
      venue: m.venue,
      scheduledAt: new Date(m.scheduledAt).toISOString().slice(0, 16),
      format: m.format,
      oversPerInnings: m.oversPerInnings,
      roundName: isPreset ? existingRound : 'Other',
    });
    setOpen(true);
  };

  const handleSelectTeamA = (teamId: string) => {
    setForm({ ...form, teamAId: teamId });
    const team = teams.find((t) => t.id === teamId);
    setTeamAPlayerIds(team ? team.roster.slice(0, 11).map((r) => r.playerId) : []);
  };

  const handleSelectTeamB = (teamId: string) => {
    setForm({ ...form, teamBId: teamId });
    const team = teams.find((t) => t.id === teamId);
    setTeamBPlayerIds(team ? team.roster.slice(0, 11).map((r) => r.playerId) : []);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const resolvedRoundName =
        form.roundName === 'Other' ? (customRound.trim() || 'Other') : form.roundName;

      if (editingMatchId) {
        await apiFetch(`/matches/${editingMatchId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            venue: form.venue,
            scheduledAt: form.scheduledAt,
            oversPerInnings: Number(form.oversPerInnings),
            roundName: resolvedRoundName,
            teamAPlayerIds,
            teamBPlayerIds,
            assignedScorerId: assignedScorerId || null,
          }),
        });
      } else {
        await apiFetch('/matches', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            roundName: resolvedRoundName,
            oversPerInnings: Number(form.oversPerInnings),
            teamAPlayerIds,
            teamBPlayerIds,
            assignedScorerId: assignedScorerId || null,
          }),
        });
      }
      setOpen(false);
      setEditingMatchId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : editingMatchId ? 'Could not update match.' : 'Could not schedule match.');
    }
  };

  const handleDeleteMatch = async (m: MatchItem) => {
    if (!confirm(`Delete match "${m.teamA.name} vs ${m.teamB.name}"?`)) return;
    setError(null);
    try {
      await apiFetch(`/matches/${m.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete match.');
    }
  };

  const handleDownloadReport = async (matchId: string) => {
    setError(null);
    setDownloadingId(matchId);
    try {
      await downloadMatchReport(matchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download match report.');
    } finally {
      setDownloadingId(null);
    }
  };

  const selectedTeamA = teams.find((t) => t.id === form.teamAId);
  const selectedTeamB = teams.find((t) => t.id === form.teamBId);

  return (
    <DashboardShell
      title="Matches & Matchday Control"
      subtitle="Schedule matches, pick each team's Playing XI, and launch scoring, live links, TV displays & camera studios."
      actions={
        <Button size="sm" onClick={openNewMatch}>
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
          action={<Button onClick={openNewMatch}>Schedule Match</Button>}
        />
      ) : (
        <div className="space-y-4">
          {matches.map((m) => {
            const inn = m.innings[m.innings.length - 1];
            const xiACount = (m.matchPlayers ?? []).filter((mp) => mp.teamId === m.teamA.id).length;
            const xiBCount = (m.matchPlayers ?? []).filter((mp) => mp.teamId === m.teamB.id).length;
            return (
              <Card key={m.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-charcoal-muted">{m.tournament.name}</span>
                    <Badge variant={m.status === 'LIVE' ? 'live' : 'default'}>{m.status.replace('_', ' ')}</Badge>
                    <Badge variant="outline">{m.oversPerInnings} OV</Badge>
                    {(xiACount > 0 || xiBCount > 0) && (
                      <Badge variant="muted">XI: {xiACount} vs {xiBCount}</Badge>
                    )}
                    {m.assignedScorer && (
                      <Badge variant="rose">Scorer: {m.assignedScorer.fullName}</Badge>
                    )}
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
                  {m.status === 'COMPLETED' ? (
                    <>
                      <Button
                        size="sm"
                        loading={downloadingId === m.id}
                        onClick={() => handleDownloadReport(m.id)}
                      >
                        <Download className="h-3.5 w-3.5" /> Download Report
                      </Button>
                      <Link href={`/live/${m.id}`}>
                        <Button size="sm" variant="outline">
                          <FileText className="h-3.5 w-3.5" /> Final Scorecard
                        </Button>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteMatch(m)}
                        className="text-charcoal-light hover:text-crimson p-2 rounded-xl border border-cream-border hover:bg-crimson/10"
                        title="Delete match"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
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
                      <button
                        type="button"
                        onClick={() => openEditMatch(m)}
                        className="text-charcoal-light hover:text-burgundy p-2 rounded-xl border border-cream-border hover:bg-cream-sand/50"
                        title="Edit match & Playing XI"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMatch(m)}
                        className="text-charcoal-light hover:text-crimson p-2 rounded-xl border border-cream-border hover:bg-crimson/10"
                        title="Delete match"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => { setOpen(false); setEditingMatchId(null); }}
        title={editingMatchId ? 'Edit Match & Playing XI' : 'Schedule Match & Select Playing XI'}
        description="Select both teams to view their rosters and pick up to 11 playing players each."
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {!editingMatchId && (
            <>
              <div>
                <label className="cn-label">Tournament</label>
                <select required className="cn-input" value={form.tournamentId} onChange={(e) => setForm({ ...form, tournamentId: e.target.value })}>
                  <option value="">Select tournament...</option>
                  {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="cn-label">Team A</label>
                  <select required className="cn-input" value={form.teamAId} onChange={(e) => handleSelectTeamA(e.target.value)}>
                    <option value="">Select team...</option>
                    {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.roster.length} players)</option>)}
                  </select>
                </div>
                <div>
                  <label className="cn-label">Team B</label>
                  <select required className="cn-input" value={form.teamBId} onChange={(e) => handleSelectTeamB(e.target.value)}>
                    <option value="">Select team...</option>
                    {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.roster.length} players)</option>)}
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Playing XI Selection Grids */}
          {(selectedTeamA || selectedTeamB) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <PlayingXIPicker
                label="Team A XI"
                team={selectedTeamA}
                selectedIds={teamAPlayerIds}
                onChange={setTeamAPlayerIds}
              />
              <PlayingXIPicker
                label="Team B XI"
                team={selectedTeamB}
                selectedIds={teamBPlayerIds}
                onChange={setTeamBPlayerIds}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Venue</label>
              <input required className="cn-input" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">Date &amp; Time</label>
              <input type="datetime-local" required className="cn-input" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Overs / Innings</label>
              <input type="number" min={1} max={100} required className="cn-input" value={form.oversPerInnings} onChange={(e) => setForm({ ...form, oversPerInnings: Number(e.target.value) })} />
            </div>
            <div>
              <label className="cn-label">Round</label>
              <select
                className="cn-input"
                value={form.roundName}
                onChange={(e) => setForm({ ...form, roundName: e.target.value })}
              >
                {ROUND_OPTIONS.map((round) => (
                  <option key={round} value={round}>{round}</option>
                ))}
              </select>
            </div>
          </div>
          {form.roundName === 'Other' && (
            <div>
              <label className="cn-label">Custom Round Name</label>
              <input
                required
                className="cn-input"
                placeholder="e.g. Eliminator, Super Four, Quarter Final"
                value={customRound}
                onChange={(e) => setCustomRound(e.target.value)}
              />
            </div>
          )}
          <div>
            <label className="cn-label">Assign Match Scorer (optional)</label>
            <select
              className="cn-input"
              value={assignedScorerId}
              onChange={(e) => setAssignedScorerId(e.target.value)}
            >
              <option value="">No scorer assigned (Organizer scores)</option>
              {scorers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.email})
                </option>
              ))}
            </select>
            {scorers.length === 0 && (
              <p className="text-[11px] text-charcoal-light mt-1">
                No scorers added yet. Add one under{' '}
                <Link href="/scorers" className="font-bold text-crimson hover:underline">Scorers</Link>.
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditingMatchId(null); }}>Cancel</Button>
            <Button type="submit">{editingMatchId ? 'Save Changes' : 'Schedule Match'}</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
