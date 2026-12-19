'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Pencil, Plus, Search, Trash2, Trophy } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/utils';

interface TournamentItem {
  id: string;
  name: string;
  location: string;
  city?: string | null;
  state?: string | null;
  description?: string | null;
  format: string;
  structure: string;
  oversPerInnings: number;
  startDate: string;
  endDate: string;
  status: string;
  visibility: string;
  registrationStatus: string;
  isDemo?: boolean;
  _count?: { registrations: number; matches: number };
}

export default function TournamentsPage() {
  const [items, setItems] = useState<TournamentItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const defaultForm = {
    name: '',
    location: '',
    city: '',
    state: '',
    description: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    format: 'T20',
    structure: 'LEAGUE_KNOCKOUT',
    oversPerInnings: 20,
    visibility: 'PUBLIC',
    registrationStatus: 'OPEN',
  };
  const [form, setForm] = useState(defaultForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: TournamentItem[] }>(`/tournaments?search=${encodeURIComponent(search)}`);
      setItems(res.data?.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tournaments.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(defaultForm);
    setModalOpen(true);
  };

  const openEditModal = (t: TournamentItem) => {
    setEditingId(t.id);
    setForm({
      name: t.name,
      location: t.location,
      city: t.city || '',
      state: t.state || '',
      description: t.description || '',
      startDate: t.startDate.slice(0, 10),
      endDate: t.endDate.slice(0, 10),
      format: t.format,
      structure: t.structure,
      oversPerInnings: t.oversPerInnings,
      visibility: t.visibility,
      registrationStatus: t.registrationStatus,
    });
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const body = JSON.stringify({ ...form, oversPerInnings: Number(form.oversPerInnings) });
      if (editingId) {
        await apiFetch(`/tournaments/${editingId}`, { method: 'PATCH', body });
      } else {
        await apiFetch('/tournaments', { method: 'POST', body });
      }
      setModalOpen(false);
      setEditingId(null);
      setForm(defaultForm);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : editingId ? 'Unable to update tournament.' : 'Unable to create tournament.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm('Archive this tournament?')) return;
    try {
      await apiFetch(`/tournaments/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive tournament.');
    }
  };

  return (
    <DashboardShell
      title="Tournaments"
      subtitle="Create and manage T10, T20, 30/40/50-over, or custom cricket competitions."
      actions={
        <Button size="sm" onClick={openCreateModal}>
          <Plus className="h-4 w-4" /> Create Tournament
        </Button>
      }
    >
      {error && <div className="mb-5"><AlertBanner tone="error" message={error} /></div>}

      <div className="mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-charcoal-light absolute left-3.5 top-3" />
          <input
            className="cn-input pl-10"
            placeholder="Search tournaments by name or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => <div key={i} className="h-44 rounded-2xl bg-cream-sand/70 animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" />}
          title="No tournaments yet"
          description="Create your first tournament to register squads, generate fixtures, and score live."
          action={<Button onClick={() => setModalOpen(true)}>Create Tournament</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((t) => (
            <Card key={t.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="burgundy">{t.format === 'CUSTOM' ? `${t.oversPerInnings} OV` : t.format}</Badge>
                    <Badge variant="outline">{t.visibility}</Badge>
                    {t.isDemo && <Badge variant="muted">DEMO</Badge>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(t)}
                      className="text-charcoal-light hover:text-burgundy p-1 rounded-lg hover:bg-cream-sand/60"
                      title="Edit tournament"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleArchive(t.id)}
                      className="text-charcoal-light hover:text-crimson p-1 rounded-lg hover:bg-crimson/10"
                      title="Delete tournament"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <h3 className="text-lg font-bold text-burgundy">{t.name}</h3>
                <p className="text-xs text-charcoal-muted mt-1">{t.location}</p>
                <p className="text-xs text-charcoal-light mt-1">
                  {formatDate(t.startDate)} – {formatDate(t.endDate)}
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-cream-border flex items-center justify-between text-xs">
                <span className="font-semibold text-charcoal-muted">
                  {t._count?.registrations ?? 0} Teams · {t._count?.matches ?? 0} Matches
                </span>
                <Link href={`/tournaments/${t.id}`}>
                  <Button size="sm" variant="secondary">Open Console</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditingId(null); }}
        title={editingId ? 'Edit Tournament' : 'Create New Tournament'}
        description="Plan quotas are verified automatically by the backend."
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="cn-label">Tournament Name</label>
            <input required className="cn-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nashik Monsoon Cup 2026" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Ground / Venue</label>
              <input required className="cn-input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Golf Club Ground" />
            </div>
            <div>
              <label className="cn-label">City</label>
              <input className="cn-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Nashik" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="cn-label">Format</label>
              <select
                className="cn-input"
                value={form.format}
                onChange={(e) => {
                  const fmt = e.target.value;
                  const map: Record<string, number> = { T10: 10, T20: 20, OVERS_30: 30, OVERS_40: 40, OVERS_50: 50, CUSTOM: form.oversPerInnings };
                  setForm({ ...form, format: fmt, oversPerInnings: map[fmt] ?? 20 });
                }}
              >
                <option value="T10">T10</option>
                <option value="T20">T20</option>
                <option value="OVERS_30">30 Overs</option>
                <option value="OVERS_40">40 Overs</option>
                <option value="OVERS_50">50 Overs</option>
                <option value="CUSTOM">Custom Overs</option>
              </select>
            </div>
            <div>
              <label className="cn-label">Overs / Innings</label>
              <input type="number" min={1} max={100} required className="cn-input" value={form.oversPerInnings} onChange={(e) => setForm({ ...form, oversPerInnings: Number(e.target.value) })} />
            </div>
            <div>
              <label className="cn-label">Structure</label>
              <select className="cn-input" value={form.structure} onChange={(e) => setForm({ ...form, structure: e.target.value })}>
                <option value="LEAGUE">League</option>
                <option value="KNOCKOUT">Knockout</option>
                <option value="LEAGUE_KNOCKOUT">League + Knockout</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Start Date</label>
              <input type="date" required className="cn-input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div>
              <label className="cn-label">End Date</label>
              <input type="date" required className="cn-input" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="cn-label">Visibility</label>
              <select className="cn-input" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
                <option value="PUBLIC">Public</option>
                <option value="UNLISTED">Unlisted</option>
                <option value="PRIVATE">Private</option>
              </select>
            </div>
            <div>
              <label className="cn-label">Registration Status</label>
              <select className="cn-input" value={form.registrationStatus} onChange={(e) => setForm({ ...form, registrationStatus: e.target.value })}>
                <option value="OPEN">Open</option>
                <option value="CLOSED">Closed</option>
                <option value="INVITE_ONLY">Invite Only</option>
              </select>
            </div>
          </div>
          <div>
            <label className="cn-label">Description</label>
            <textarea rows={3} className="cn-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Tournament rules, prize pool, ball type..." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={submitting}>{editingId ? 'Save Changes' : 'Create Tournament'}</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
