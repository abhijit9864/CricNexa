'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, UserCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface PlayerItem {
  id: string;
  fullName: string;
  phone?: string | null;
  city?: string | null;
  playingRole: string;
  battingStyle: string;
  bowlingStyle: string;
  jerseyNumber?: number | null;
  teams: Array<{ id: string; name: string; shortName: string }>;
  stats: { matches: number; runs: number; strikeRate: number; wickets: number; economy: number };
}

export default function PlayersPage() {
  const [players, setPlayers] = useState<PlayerItem[]>([]);
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    city: '',
    playingRole: 'BATTER',
    battingStyle: 'RIGHT_HAND',
    bowlingStyle: 'RIGHT_ARM_MEDIUM',
    jerseyNumber: '',
    teamId: '',
  });

  const load = useCallback(async () => {
    try {
      const [pRes, tRes] = await Promise.all([
        apiFetch<PlayerItem[]>(`/players?search=${encodeURIComponent(search)}`),
        apiFetch<Array<{ id: string; name: string }>>('/teams'),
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/players', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          jerseyNumber: form.jerseyNumber ? Number(form.jerseyNumber) : undefined,
          teamId: form.teamId || undefined,
        }),
      });
      setOpen(false);
      setForm({ ...form, fullName: '', phone: '', jerseyNumber: '', teamId: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create player.');
    }
  };

  return (
    <DashboardShell
      title="Players"
      subtitle="Directory of players with duplicate detection, batting/bowling styles, and career stats."
      actions={
        <Button size="sm" onClick={() => setOpen(true)}>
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
          description="Add players with their playing role, jersey number, and batting/bowling profile."
          action={<Button onClick={() => setOpen(true)}>Add Player</Button>}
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
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-border/60">
              {players.map((p) => (
                <tr key={p.id} className="hover:bg-cream-card/60">
                  <td className="py-3 px-4">
                    <p className="font-bold text-burgundy">
                      {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.fullName}
                    </p>
                    <p className="text-xs text-charcoal-light">{p.city || p.phone || '—'}</p>
                  </td>
                  <td className="py-3 px-4"><Badge>{p.playingRole.replace('_', ' ')}</Badge></td>
                  <td className="py-3 px-4 text-xs text-charcoal-muted">
                    {p.battingStyle.replace('_', ' ')} · {p.bowlingStyle.replaceAll('_', ' ')}
                  </td>
                  <td className="py-3 px-4 text-xs text-charcoal-muted">
                    {p.teams.map((t) => t.shortName).join(', ') || 'Free agent'}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-burgundy">{p.stats.runs}</td>
                  <td className="py-3 px-4 text-right font-semibold text-crimson">{p.stats.wickets}</td>
                  <td className="py-3 px-4 text-right text-xs text-charcoal-muted">
                    {p.stats.strikeRate} / {p.stats.economy}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Register New Player" size="lg">
        <form onSubmit={handleCreate} className="space-y-4">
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
              <select className="cn-input" value={form.playingRole} onChange={(e) => setForm({ ...form, playingRole: e.target.value })}>
                <option value="BATTER">Batter</option>
                <option value="BOWLER">Bowler</option>
                <option value="ALL_ROUNDER">All-Rounder</option>
                <option value="WICKET_KEEPER">Wicket-Keeper</option>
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="cn-label">Jersey #</label>
              <input type="number" className="cn-input" value={form.jerseyNumber} onChange={(e) => setForm({ ...form, jerseyNumber: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">City</label>
              <input className="cn-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">Assign Team (optional)</label>
              <select className="cn-input" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}>
                <option value="">None</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Save Player</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
