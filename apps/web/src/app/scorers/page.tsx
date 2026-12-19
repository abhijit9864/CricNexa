'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, Modal } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface ScorerRow {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  isSuspended: boolean;
  assignedMatches: Array<{
    id: string;
    status: string;
    roundName?: string | null;
    teamA: { shortName: string };
    teamB: { shortName: string };
  }>;
  _count: { assignedMatches: number };
}

export default function ScorersPage() {
  const [scorers, setScorers] = useState<ScorerRow[]>([]);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<ScorerRow[]>('/scorers');
      setScorers(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load scorers.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ fullName: '', email: '', phone: '', password: '' });
    setOpen(true);
  };

  const openEdit = (s: ScorerRow) => {
    setEditingId(s.id);
    setForm({ fullName: s.fullName, email: s.email, phone: s.phone || '', password: '' });
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      if (editingId) {
        await apiFetch(`/scorers/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: form.fullName,
            phone: form.phone || null,
            ...(form.password ? { password: form.password } : {}),
          }),
        });
        setNotice('Scorer updated successfully.');
      } else {
        await apiFetch('/scorers', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setNotice(`Scorer added! Share login ${form.email} with them — they can sign in at /login.`);
      }
      setOpen(false);
      setEditingId(null);
      setForm({ fullName: '', email: '', phone: '', password: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save scorer.');
    }
  };

  const handleDelete = async (s: ScorerRow) => {
    if (!confirm(`Remove scorer "${s.fullName}"? They will be unassigned from all matches.`)) return;
    setError(null);
    try {
      await apiFetch(`/scorers/${s.id}`, { method: 'DELETE' });
      setNotice(`Scorer ${s.fullName} removed.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove scorer.');
    }
  };

  return (
    <DashboardShell
      title="Scorers"
      subtitle="Add match scorers for your organization and assign them to specific matches under Matches."
      actions={
        <Button size="sm" onClick={openAdd}>
          <Plus className="h-4 w-4" /> Add Scorer
        </Button>
      }
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}
      {notice && <div className="mb-4"><AlertBanner message={notice} /></div>}

      {scorers.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No scorers added yet"
          description="Scorers cannot self-sign up. Add a scorer here, then assign them to matches inside Schedule / Edit Match."
          action={<Button onClick={openAdd}>Add First Scorer</Button>}
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream-card border-b border-cream-border">
              <tr className="text-left text-xs uppercase tracking-wider text-charcoal-light">
                <th className="py-3 px-4">Scorer</th>
                <th className="py-3 px-4">Mobile</th>
                <th className="py-3 px-4">Assigned Matches</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-border/60">
              {scorers.map((s) => (
                <tr key={s.id} className="hover:bg-cream-card/50">
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-burgundy">{s.fullName}</p>
                    <p className="text-xs text-charcoal-light">{s.email}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-charcoal-muted">{s.phone || '—'}</td>
                  <td className="py-3.5 px-4">
                    {s.assignedMatches.length === 0 ? (
                      <span className="text-xs text-charcoal-light">None assigned yet</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {s.assignedMatches.map((m) => (
                          <Link key={m.id} href={`/scoring/${m.id}`}>
                            <Badge variant={m.status === 'LIVE' ? 'live' : 'outline'}>
                              {m.teamA.shortName} vs {m.teamB.shortName}
                            </Badge>
                          </Link>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge variant={s.isSuspended ? 'live' : 'burgundy'}>
                      {s.isSuspended ? 'Suspended' : 'Active'}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="text-charcoal-light hover:text-burgundy p-1.5 rounded-lg hover:bg-cream-sand/60"
                        title="Edit scorer / reset password"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s)}
                        className="text-charcoal-light hover:text-crimson p-1.5 rounded-lg hover:bg-crimson/10"
                        title="Remove scorer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => { setOpen(false); setEditingId(null); }}
        title={editingId ? 'Edit Scorer' : 'Add Match Scorer'}
        description="Scorers log in using this email and password to see and score their assigned matches."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="cn-label">Full Name</label>
            <input required className="cn-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Sneha Joshi" />
          </div>
          {!editingId && (
            <div>
              <label className="cn-label">Email Address (Login ID)</label>
              <input required type="email" className="cn-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="scorer@yourclub.in" />
            </div>
          )}
          <div>
            <label className="cn-label">Mobile Number (optional)</label>
            <input className="cn-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91..." />
          </div>
          <div>
            <label className="cn-label">{editingId ? 'New Password (leave blank to keep current)' : 'Initial Password (min 8 chars)'}</label>
            <input
              type="password"
              required={!editingId}
              minLength={8}
              className="cn-input"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => { setOpen(false); setEditingId(null); }}>Cancel</Button>
            <Button type="submit">{editingId ? 'Save Changes' : 'Add Scorer'}</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
