'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface TeamRosterEntry {
  id: string;
  playerId: string;
  jerseyNumber?: number | null;
  isCaptain: boolean;
  isViceCaptain: boolean;
  player: { id: string; fullName: string; playingRole: string };
}

interface TeamItem {
  id: string;
  name: string;
  shortName: string;
  city?: string | null;
  captainName?: string | null;
  viceCaptain?: string | null;
  managerName?: string | null;
  roster: TeamRosterEntry[];
}

export default function TeamsPage() {
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [players, setPlayers] = useState<Array<{ id: string; fullName: string; playingRole: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [rosterTeam, setRosterTeam] = useState<TeamItem | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [addRole, setAddRole] = useState<'MEMBER' | 'CAPTAIN' | 'VICE_CAPTAIN'>('MEMBER');
  const [form, setForm] = useState({ name: '', shortName: '', city: '', managerName: '' });

  const load = useCallback(async () => {
    try {
      const [tRes, pRes] = await Promise.all([
        apiFetch<TeamItem[]>('/teams'),
        apiFetch<Array<{ id: string; fullName: string; playingRole: string }>>('/players'),
      ]);
      setTeams(tRes.data ?? []);
      setPlayers(pRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load teams.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openNewTeam = () => {
    setEditingTeamId(null);
    setForm({ name: '', shortName: '', city: '', managerName: '' });
    setOpenCreate(true);
  };

  const openEditTeam = (t: TeamItem) => {
    setEditingTeamId(t.id);
    setForm({ name: t.name, shortName: t.shortName, city: t.city || '', managerName: t.managerName || '' });
    setOpenCreate(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingTeamId) {
        await apiFetch(`/teams/${editingTeamId}`, { method: 'PATCH', body: JSON.stringify(form) });
      } else {
        await apiFetch('/teams', { method: 'POST', body: JSON.stringify(form) });
      }
      setOpenCreate(false);
      setEditingTeamId(null);
      setForm({ name: '', shortName: '', city: '', managerName: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : editingTeamId ? 'Unable to update team.' : 'Unable to create team.');
    }
  };

  const handleDeleteTeam = async (t: TeamItem) => {
    if (!confirm(`Delete team "${t.name}"?`)) return;
    setError(null);
    try {
      await apiFetch(`/teams/${t.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete team.');
    }
  };

  const addPlayer = async () => {
    if (!rosterTeam || !selectedPlayerId) return;
    setError(null);
    try {
      await apiFetch(`/teams/${rosterTeam.id}/players`, {
        method: 'POST',
        body: JSON.stringify({
          playerId: selectedPlayerId,
          isCaptain: addRole === 'CAPTAIN',
          isViceCaptain: addRole === 'VICE_CAPTAIN',
        }),
      });
      setSelectedPlayerId('');
      setAddRole('MEMBER');
      await load();
      const updated = (await apiFetch<TeamItem>(`/teams/${rosterTeam.id}`)).data;
      if (updated) setRosterTeam(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add player.');
    }
  };

  const setLeadership = async (entry: TeamRosterEntry, role: 'CAPTAIN' | 'VICE_CAPTAIN') => {
    if (!rosterTeam) return;
    setError(null);
    try {
      const payload =
        role === 'CAPTAIN'
          ? { isCaptain: !entry.isCaptain }
          : { isViceCaptain: !entry.isViceCaptain };
      const res = await apiFetch<TeamItem>(`/teams/${rosterTeam.id}/players/${entry.playerId}/role`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (res.data) setRosterTeam(res.data);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update team role.');
    }
  };

  const removePlayer = async (teamId: string, playerId: string) => {
    try {
      await apiFetch(`/teams/${teamId}/players/${playerId}`, { method: 'DELETE' });
      await load();
      if (rosterTeam?.id === teamId) {
        const updated = (await apiFetch<TeamItem>(`/teams/${teamId}`)).data;
        if (updated) setRosterTeam(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove player.');
    }
  };

  return (
    <DashboardShell
      title="Teams"
      subtitle="Create squads and assign Captain (C) or Vice Captain (VC) flexibly inside each team's roster."
      actions={
        <Button size="sm" onClick={openNewTeam}>
          <Plus className="h-4 w-4" /> Create Team
        </Button>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}

      {teams.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No teams created yet"
          description="Create your first club or tournament squad to begin adding players and assigning captains."
          action={<Button onClick={() => setOpenCreate(true)}>Create Team</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map((t) => {
            const captain = t.roster.find((r) => r.isCaptain)?.player.fullName || t.captainName;
            const viceCaptain = t.roster.find((r) => r.isViceCaptain)?.player.fullName || t.viceCaptain;
            return (
              <Card key={t.id} className="p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="burgundy">{t.shortName}</Badge>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-charcoal-light mr-1">{t.roster.length} Players</span>
                      <button
                        type="button"
                        onClick={() => openEditTeam(t)}
                        className="text-charcoal-light hover:text-burgundy p-1 rounded-lg hover:bg-cream-sand/60"
                        title="Edit team"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(t)}
                        className="text-charcoal-light hover:text-crimson p-1 rounded-lg hover:bg-crimson/10"
                        title="Delete team"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-lg font-bold text-burgundy">{t.name}</h3>
                  <p className="text-xs text-charcoal-muted mt-1">{t.city || 'City not set'}</p>
                  <div className="mt-3 space-y-1 text-xs text-charcoal-muted">
                    <p><span className="font-semibold text-charcoal">Captain (C):</span> {captain || 'Assign in roster'}</p>
                    <p><span className="font-semibold text-charcoal">Vice Captain (VC):</span> {viceCaptain || 'Assign in roster'}</p>
                    {t.managerName && (
                      <p><span className="font-semibold text-charcoal">Manager:</span> {t.managerName}</p>
                    )}
                  </div>
                </div>
                <div className="mt-5 pt-3 border-t border-cream-border flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => setRosterTeam(t)}>
                    Manage Roster &amp; Captains
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Clean Create Team Modal — No Hardcoded Captain/VC! */}
      <Modal
        open={openCreate}
        onClose={() => { setOpenCreate(false); setEditingTeamId(null); }}
        title={editingTeamId ? 'Edit Team' : 'Create Team'}
        description="Assign Captain (C) and Vice Captain (VC) when adding players to the roster."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="cn-label">Team Name</label>
              <input required className="cn-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Pune Royals" />
            </div>
            <div>
              <label className="cn-label">Code</label>
              <input required maxLength={5} className="cn-input uppercase" value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} placeholder="PRY" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cn-label">City</label>
              <input className="cn-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Pune" />
            </div>
            <div>
              <label className="cn-label">Manager (optional)</label>
              <input className="cn-input" value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} placeholder="Optional" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>Cancel</Button>
            <Button type="submit">{editingTeamId ? 'Save Changes' : 'Save Team'}</Button>
          </div>
        </form>
      </Modal>

      {/* Roster Modal with Flexible Captain (C) & Vice Captain (VC) Assignment */}
      <Modal
        open={Boolean(rosterTeam)}
        onClose={() => setRosterTeam(null)}
        title={rosterTeam ? `${rosterTeam.name} Roster` : 'Roster'}
        description="Add players from your organization and toggle C (Captain) or VC (Vice Captain) anytime."
        size="lg"
      >
        {rosterTeam && (() => {
          const currentCaptain = rosterTeam.roster.find((r) => r.isCaptain);
          const currentViceCaptain = rosterTeam.roster.find((r) => r.isViceCaptain);
          return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                className="cn-input sm:col-span-6 text-xs"
                value={selectedPlayerId}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
              >
                <option value="">Select player to add...</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName} ({p.playingRole.replace('_', ' ')})</option>
                ))}
              </select>
              <select
                className="cn-input sm:col-span-4 text-xs"
                value={addRole}
                onChange={(e) => setAddRole(e.target.value as 'MEMBER' | 'CAPTAIN' | 'VICE_CAPTAIN')}
              >
                <option value="MEMBER">Squad Member</option>
                <option value="CAPTAIN" disabled={Boolean(currentCaptain)}>
                  {currentCaptain ? `Captain (C) — ${currentCaptain.player.fullName}` : 'Captain (C)'}
                </option>
                <option value="VICE_CAPTAIN" disabled={Boolean(currentViceCaptain)}>
                  {currentViceCaptain ? `Vice Captain (VC) — ${currentViceCaptain.player.fullName}` : 'Vice Captain (VC)'}
                </option>
              </select>
              <Button className="sm:col-span-2" size="sm" onClick={addPlayer} disabled={!selectedPlayerId}>
                Add
              </Button>
            </div>

            <div className="divide-y divide-cream-border border border-cream-border rounded-xl bg-white">
              {rosterTeam.roster.length === 0 ? (
                <p className="p-4 text-sm text-charcoal-muted">
                  No players assigned to this squad yet. Add players in Players or select above.
                </p>
              ) : (
                rosterTeam.roster.map((r) => {
                  const captainTakenByOther = Boolean(currentCaptain && currentCaptain.playerId !== r.playerId);
                  const vcTakenByOther = Boolean(currentViceCaptain && currentViceCaptain.playerId !== r.playerId);
                  return (
                  <div key={r.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-burgundy">{r.player.fullName}</p>
                        {r.isCaptain && <Badge variant="burgundy">C</Badge>}
                        {r.isViceCaptain && <Badge variant="rose">VC</Badge>}
                      </div>
                      <p className="text-xs text-charcoal-light">{r.player.playingRole.replace('_', ' ')}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={captainTakenByOther}
                        onClick={() => setLeadership(r, 'CAPTAIN')}
                        title={
                          captainTakenByOther
                            ? `Captain already assigned to ${currentCaptain?.player.fullName}`
                            : r.isCaptain
                              ? 'Remove Captain'
                              : 'Assign Captain'
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition disabled:opacity-40 disabled:cursor-not-allowed ${
                          r.isCaptain
                            ? 'bg-burgundy text-white border-burgundy'
                            : 'bg-white text-charcoal-muted border-cream-border hover:border-burgundy'
                        }`}
                      >
                        C
                      </button>
                      <button
                        type="button"
                        disabled={vcTakenByOther}
                        onClick={() => setLeadership(r, 'VICE_CAPTAIN')}
                        title={
                          vcTakenByOther
                            ? `Vice Captain already assigned to ${currentViceCaptain?.player.fullName}`
                            : r.isViceCaptain
                              ? 'Remove Vice Captain'
                              : 'Assign Vice Captain'
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition disabled:opacity-40 disabled:cursor-not-allowed ${
                          r.isViceCaptain
                            ? 'bg-crimson text-white border-crimson'
                            : 'bg-white text-charcoal-muted border-cream-border hover:border-crimson'
                        }`}
                      >
                        VC
                      </button>
                      <button
                        type="button"
                        onClick={() => removePlayer(rosterTeam.id, r.playerId)}
                        className="text-charcoal-light hover:text-crimson p-1 ml-1"
                        title="Remove from roster"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>
          );
        })()}
      </Modal>
    </DashboardShell>
  );
}
