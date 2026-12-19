'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface PlayerTeamInfo {
  id: string;
  name: string;
  shortName: string;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
}

interface PlayerItem {
  id: string;
  fullName: string;
  phone?: string | null;
  city?: string | null;
  playingRole: string;
  battingStyle: string;
  bowlingStyle: string;
  jerseyNumber?: number | null;
  teams: PlayerTeamInfo[];
  stats: { matches: number; runs: number; strikeRate: number; wickets: number; economy: number };
}

type SquadRoleChoice = 'MEMBER' | 'CAPTAIN' | 'VICE_CAPTAIN' | 'WK';

interface TeamWithRoster {
  id: string;
  name: string;
  roster?: Array<{ playerId: string; isCaptain: boolean; isViceCaptain: boolean; player: { fullName: string } }>;
}

export default function PlayersPage() {
  const [players, setPlayers] = useState<PlayerItem[]>([]);
  const [teams, setTeams] = useState<TeamWithRoster[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const emptyForm = {
    fullName: '',
    phone: '',
    city: '',
    playingRole: 'BATTER',
    battingStyle: 'RIGHT_HAND',
    bowlingStyle: 'RIGHT_ARM_MEDIUM',
    jerseyNumber: '',
    teamId: '',
    squadRole: 'MEMBER' as SquadRoleChoice,
  };
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    try {
      const [pRes, tRes] = await Promise.all([
        apiFetch<PlayerItem[]>(`/players?search=${encodeURIComponent(search)}`),
        apiFetch<TeamWithRoster[]>('/teams'),
      ]);
      setPlayers(pRes.data ?? []);
      setTeams(tRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load players.');
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const openNewPlayer = () => {
    setEditingPlayerId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEditPlayer = (p: PlayerItem) => {
    const activeTeam = p.teams[0];
    const currentSquadRole: SquadRoleChoice = activeTeam?.isCaptain
      ? 'CAPTAIN'
      : activeTeam?.isViceCaptain
        ? 'VICE_CAPTAIN'
        : p.playingRole === 'WICKET_KEEPER'
          ? 'WK'
          : 'MEMBER';

    setEditingPlayerId(p.id);
    setForm({
      fullName: p.fullName,
      phone: p.phone || '',
      city: p.city || '',
      playingRole: p.playingRole,
      battingStyle: p.battingStyle,
      bowlingStyle: p.bowlingStyle,
      jerseyNumber: p.jerseyNumber ? String(p.jerseyNumber) : '',
      teamId: activeTeam?.id || '',
      squadRole: currentSquadRole,
    });
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const resolvedPlayingRole = form.squadRole === 'WK' ? 'WICKET_KEEPER' : form.playingRole;
      const isCaptain = Boolean(form.teamId) && form.squadRole === 'CAPTAIN';
      const isViceCaptain = Boolean(form.teamId) && form.squadRole === 'VICE_CAPTAIN';

      if (editingPlayerId) {
        await apiFetch(`/players/${editingPlayerId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: form.fullName,
            phone: form.phone,
            city: form.city,
            playingRole: resolvedPlayingRole,
            battingStyle: form.battingStyle,
            bowlingStyle: form.bowlingStyle,
            jerseyNumber: form.jerseyNumber ? Number(form.jerseyNumber) : null,
            teamId: form.teamId || null,
            isCaptain,
            isViceCaptain,
          }),
        });
      } else {
        await apiFetch('/players', {
          method: 'POST',
          body: JSON.stringify({
            fullName: form.fullName,
            phone: form.phone,
            city: form.city,
            playingRole: resolvedPlayingRole,
            battingStyle: form.battingStyle,
            bowlingStyle: form.bowlingStyle,
            jerseyNumber: form.jerseyNumber ? Number(form.jerseyNumber) : undefined,
            teamId: form.teamId || undefined,
            isCaptain,
            isViceCaptain,
          }),
        });
      }
      setOpen(false);
      setEditingPlayerId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : editingPlayerId ? 'Could not update player.' : 'Could not create player.');
    }
  };

  const handleDeletePlayer = async (p: PlayerItem) => {
    if (!confirm(`Delete player "${p.fullName}"?`)) return;
    setError(null);
    try {
      await apiFetch(`/players/${p.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete player.');
    }
  };

  return (
    <DashboardShell
      title="Players"
      subtitle="Directory of players with duplicate detection, team assignment, C/VC/WK tags, and career stats."
      actions={
        <Button size="sm" onClick={openNewPlayer}>
          <Plus className="h-4 w-4" /> Add Player
        </Button>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}

      <div className="mb-5 relative max-w-md">
        <Search className="h-4 w-4 text-charcoal-light absolute left-3.5 top-3" />
        <input className="cn-input pl-10" placeholder="Search by name, mobile, or city..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {players.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-6 w-6" />}
          title="No players registered"
          description="Add players with their playing role, team, jersey number, and batting/bowling profile."
          action={<Button onClick={openNewPlayer}>Add Player</Button>}
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-card border-b border-cream-border">
              <tr className="text-left text-xs uppercase tracking-wider text-charcoal-light">
                <th className="py-3 px-4">Player</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Style</th>
                <th className="py-3 px-4">Teams</th>
                <th className="py-3 px-4 text-right">Runs</th>
                <th className="py-3 px-4 text-right">Wkts</th>
                <th className="py-3 px-4 text-right">SR / Eco</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-border/60">
              {players.map((p) => {
                const isCap = p.teams.some((t) => t.isCaptain);
                const isVc = p.teams.some((t) => t.isViceCaptain);
                const isWk = p.playingRole === 'WICKET_KEEPER';
                return (
                  <tr key={p.id} className="hover:bg-cream-card/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="font-bold text-burgundy">
                          {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.fullName}
                        </p>
                        {isCap && <Badge variant="burgundy">C</Badge>}
                        {isVc && <Badge variant="rose">VC</Badge>}
                        {isWk && <Badge variant="outline">WK</Badge>}
                      </div>
                      <p className="text-xs text-charcoal-light">{p.city || p.phone || '—'}</p>
                    </td>
                    <td className="py-3 px-4"><Badge>{p.playingRole.replace('_', ' ')}</Badge></td>
                    <td className="py-3 px-4 text-xs text-charcoal-muted">
                      {p.battingStyle.replace('_', ' ')} · {p.bowlingStyle.replaceAll('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-xs text-charcoal-muted">
                      {p.teams.map((t) => t.shortName).join(', ') || 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-burgundy">{p.stats.runs}</td>
                    <td className="py-3 px-4 text-right font-semibold text-crimson">{p.stats.wickets}</td>
                    <td className="py-3 px-4 text-right text-xs text-charcoal-muted">
                      {p.stats.strikeRate} / {p.stats.economy}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditPlayer(p)}
                          className="text-charcoal-light hover:text-burgundy p-1.5 rounded-lg hover:bg-cream-sand/60"
                          title="Edit player"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlayer(p)}
                          className="text-charcoal-light hover:text-crimson p-1.5 rounded-lg hover:bg-crimson/10"
                          title="Delete player"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => { setOpen(false); setEditingPlayerId(null); }}
        title={editingPlayerId ? 'Edit Player' : 'Register New Player'}
        description="Assign team and Captain (C), Vice Captain (VC), or Wicket-Keeper (WK) role."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Full Name</label>
              <input required className="cn-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">Mobile Number (duplicate check)</label>
              <input className="cn-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91..." />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="cn-label">Playing Role</label>
              <select
                className="cn-input"
                value={form.playingRole}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm({
                    ...form,
                    playingRole: val,
                    ...(val === 'WICKET_KEEPER' && form.squadRole === 'MEMBER' ? { squadRole: 'WK' } : {}),
                  });
                }}
              >
                <option value="BATTER">Batter</option>
                <option value="BOWLER">Bowler</option>
                <option value="ALL_ROUNDER">All-Rounder</option>
                <option value="WICKET_KEEPER">Wicket-Keeper (WK)</option>
              </select>
            </div>
            <div>
              <label className="cn-label">Batting Style</label>
              <select className="cn-input" value={form.battingStyle} onChange={(e) => setForm({ ...form, battingStyle: e.target.value })}>
                <option value="RIGHT_HAND">Right Hand</option>
                <option value="LEFT_HAND">Left Hand</option>
              </select>
            </div>
            <div>
              <label className="cn-label">Bowling Style</label>
              <select className="cn-input" value={form.bowlingStyle} onChange={(e) => setForm({ ...form, bowlingStyle: e.target.value })}>
                <option value="RIGHT_ARM_FAST">Right Arm Fast</option>
                <option value="RIGHT_ARM_MEDIUM">Right Arm Medium</option>
                <option value="RIGHT_ARM_OFF_SPIN">Right Arm Off Spin</option>
                <option value="RIGHT_ARM_LEG_SPIN">Right Arm Leg Spin</option>
                <option value="LEFT_ARM_FAST">Left Arm Fast</option>
                <option value="LEFT_ARM_MEDIUM">Left Arm Medium</option>
                <option value="LEFT_ARM_ORTHODOX">Left Arm Orthodox</option>
                <option value="NONE">None</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Jersey #</label>
              <input type="number" className="cn-input" value={form.jerseyNumber} onChange={(e) => setForm({ ...form, jerseyNumber: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">City</label>
              <input className="cn-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
          </div>

          {/* Assign Team + C / VC / WK Role Dropdown (Available in BOTH Add & Edit!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-cream-border/70">
            <div>
              <label className="cn-label">Assign Team</label>
              <select
                className="cn-input"
                value={form.teamId}
                onChange={(e) => {
                  const nextTeamId = e.target.value;
                  const target = teams.find((t) => t.id === nextTeamId);
                  const capTaken = Boolean(target?.roster?.some((r) => r.isCaptain && r.playerId !== editingPlayerId));
                  const vcTaken = Boolean(target?.roster?.some((r) => r.isViceCaptain && r.playerId !== editingPlayerId));
                  const resetRole =
                    !nextTeamId && (form.squadRole === 'CAPTAIN' || form.squadRole === 'VICE_CAPTAIN')
                      ? true
                      : (form.squadRole === 'CAPTAIN' && capTaken) || (form.squadRole === 'VICE_CAPTAIN' && vcTaken);
                  setForm({
                    ...form,
                    teamId: nextTeamId,
                    squadRole: resetRole ? 'MEMBER' : form.squadRole,
                  });
                }}
              >
                <option value="">No team (Unassigned)</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="cn-label">Squad Role (C / VC / WK)</label>
              {(() => {
                const selectedTeam = teams.find((t) => t.id === form.teamId);
                const capHolder = selectedTeam?.roster?.find((r) => r.isCaptain && r.playerId !== editingPlayerId);
                const vcHolder = selectedTeam?.roster?.find((r) => r.isViceCaptain && r.playerId !== editingPlayerId);
                return (
                  <>
                    <select
                      className="cn-input"
                      value={form.squadRole}
                      onChange={(e) => {
                        const nextRole = e.target.value as SquadRoleChoice;
                        setForm({
                          ...form,
                          squadRole: nextRole,
                          ...(nextRole === 'WK' ? { playingRole: 'WICKET_KEEPER' } : {}),
                        });
                      }}
                    >
                      <option value="MEMBER">Squad Member</option>
                      <option value="CAPTAIN" disabled={!form.teamId || Boolean(capHolder)}>
                        {capHolder ? `Captain (C) — Taken by ${capHolder.player.fullName}` : 'Captain (C)'}
                      </option>
                      <option value="VICE_CAPTAIN" disabled={!form.teamId || Boolean(vcHolder)}>
                        {vcHolder ? `Vice Captain (VC) — Taken by ${vcHolder.player.fullName}` : 'Vice Captain (VC)'}
                      </option>
                      <option value="WK">Wicket-Keeper (WK)</option>
                    </select>
                    {(capHolder || vcHolder) && (
                      <p className="text-[11px] text-charcoal-light mt-1">
                        {capHolder && `Captain: ${capHolder.player.fullName}. `}
                        {vcHolder && `Vice Captain: ${vcHolder.player.fullName}.`}
                      </p>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3">
            <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditingPlayerId(null); }}>Cancel</Button>
            <Button type="submit">{editingPlayerId ? 'Save Changes' : 'Save Player'}</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
