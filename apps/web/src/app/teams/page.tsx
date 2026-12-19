'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface TeamItem {
  id: string;
  name: string;
  shortName: string;
  city?: string | null;
  captainName?: string | null;
  viceCaptain?: string | null;
  managerName?: string | null;
  roster: Array<{ id: string; playerId: string; jerseyNumber?: number | null; isCaptain: boolean; player: { id: string; fullName: string; playingRole: string } }>;
}

export default function TeamsPage() {
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [players, setPlayers] = useState<Array<{ id: string; fullName: string; playingRole: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [rosterTeam, setRosterTeam] = useState<TeamItem | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [form, setForm] = useState({ name: '', shortName: '', city: '', captainName: '', viceCaptain: '', managerName: '' });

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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/teams', { method: 'POST', body: JSON.stringify(form) });
      setOpenCreate(false);
      setForm({ name: '', shortName: '', city: '', captainName: '', viceCaptain: '', managerName: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create team.');
    }
  };

  const addPlayer = async () => {
    if (!rosterTeam || !selectedPlayerId) return;
    setError(null);
    try {
      await apiFetch(`/teams/${rosterTeam.id}/players`, {
        method: 'POST',
        body: JSON.stringify({ playerId: selectedPlayerId }),
      });
      setSelectedPlayerId('');
      await load();
      const updated = (await apiFetch<TeamItem>(`/teams/${rosterTeam.id}`)).data;
      if (updated) setRosterTeam(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add player.');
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
      subtitle="Manage cricket squads, captains, managers, and player rosters."
      actions={
        <Button size="sm" onClick={() => setOpenCreate(true)}>
          <Plus className="h-4 w-4" /> Create Team
        </Button>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}

      {teams.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No teams created yet"
          description="Create your first club or tournament squad to begin assigning players and fixtures."
          action={<Button onClick={() => setOpenCreate(true)}>Create Team</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map((t) => (
            <Card key={t.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Badge variant="burgundy">{t.shortName}</Badge>
                  <span className="text-xs font-semibold text-charcoal-light">{t.roster.length} Players</span>
                </div>
                <h3 className="text-lg font-bold text-burgundy">{t.name}</h3>
                <p className="text-xs text-charcoal-muted mt-1">{t.city || 'City not set'}</p>
                <div className="mt-3 space-y-1 text-xs text-charcoal-muted">
                  <p><span className="font-semibold text-charcoal">Captain:</span> {t.captainName || '—'}</p>
                  <p><span className="font-semibold text-charcoal">Manager:</span> {t.managerName || '—'}</p>
                </div>
              </div>
              <div className="mt-5 pt-3 border-t border-cream-border flex gap-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => setRosterTeam(t)}>
                  Manage Roster
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="Create Team">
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
              <input className="cn-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">Captain</label>
              <input className="cn-input" value={form.captainName} onChange={(e) => setForm({ ...form, captainName: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Vice Captain</label>
              <input className="cn-input" value={form.viceCaptain} onChange={(e) => setForm({ ...form, viceCaptain: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">Manager</label>
              <input className="cn-input" value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>Cancel</Button>
            <Button type="submit">Save Team</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(rosterTeam)} onClose={() => setRosterTeam(null)} title={rosterTeam ? `${rosterTeam.name} Roster` : 'Roster'} size="lg">
        {rosterTeam && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <select className="cn-input" value={selectedPlayerId} onChange={(e) => setSelectedPlayerId(e.target.value)}>
                <option value="">Select player to add...</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.fullName} ({p.playingRole.replace('_', ' ')})</option>
                ))}
              </select>
              <Button onClick={addPlayer} disabled={!selectedPlayerId}>Add</Button>
            </div>
            <div className="divide-y divide-cream-border border border-cream-border rounded-xl bg-white">
              {rosterTeam.roster.length === 0 ? (
                <p className="p-4 text-sm text-charcoal-muted">No players assigned to this squad yet.</p>
              ) : (
                rosterTeam.roster.map((r) => (
                  <div key={r.id} className="px-4 py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-bold text-burgundy">{r.player.fullName}</p>
                      <p className="text-xs text-charcoal-light">{r.player.playingRole.replace('_', ' ')}</p>
                    </div>
                    <button onClick={() => removePlayer(rosterTeam.id, r.playerId)} className="text-charcoal-light hover:text-crimson">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
