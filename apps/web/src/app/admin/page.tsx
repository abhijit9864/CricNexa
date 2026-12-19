'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Radio, ShieldCheck, Trophy, Users, Video } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, StatCard } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/auth/AuthProvider';
import { formatDateTime, formatInr } from '@/lib/utils';

interface AdminOverview {
  usersCount: number;
  tournamentsCount: number;
  matchesCount: number;
  liveMatchesCount: number;
  revenueInr: number;
  successfulPaymentsCount: number;
  activeStreams: number;
  recentAudit: Array<{ id: string; action: string; entityType: string; createdAt: string; actor?: { fullName: string; email: string } | null }>;
}

interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  isSuspended: boolean;
  role: { name: string };
  subscriptions: Array<{ plan: { code: string; name: string } }>;
}

interface AdminPlan {
  id: string;
  code: string;
  name: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  maxActiveTournaments: number | null;
  maxTeamsPerTournament: number | null;
  maxPlayersPerTeam: number | null;
  maxSimultaneousCameras: number;
}

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'overview' | 'users' | 'plans' | 'payments' | 'streams'>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [payments, setPayments] = useState<Array<{ id: string; planCode: string; amountInr: number; status: string; mode: string; createdAt: string; user: { fullName: string; email: string } }>>([]);
  const [streams, setStreams] = useState<Array<{ id: string; status: string; provider: string; match: { teamA: { name: string }; teamB: { name: string } }; sources: unknown[] }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ov, u, p, pay, st] = await Promise.all([
        apiFetch<AdminOverview>('/admin/overview'),
        apiFetch<AdminUser[]>('/admin/users'),
        apiFetch<AdminPlan[]>('/admin/plans'),
        apiFetch<typeof payments>('/admin/payments'),
        apiFetch<typeof streams>('/admin/streams'),
      ]);
      setOverview(ov.data ?? null);
      setUsers(u.data ?? []);
      setPlans(p.data ?? []);
      setPayments(pay.data ?? []);
      setStreams(st.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin access required.');
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'SUPER_ADMIN') load();
  }, [user, load]);

  const toggleSuspend = async (u: AdminUser) => {
    try {
      await apiFetch(`/admin/users/${u.id}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({ isSuspended: !u.isSuspended, reason: 'Updated from Super Admin console' }),
      });
      setNotice(`Account ${u.email} ${u.isSuspended ? 'reactivated' : 'suspended'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user.');
    }
  };

  const updatePlan = async (plan: AdminPlan) => {
    try {
      await apiFetch(`/admin/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          monthlyPriceInr: Number(plan.monthlyPriceInr),
          annualPriceInr: Number(plan.annualPriceInr),
          maxSimultaneousCameras: Number(plan.maxSimultaneousCameras),
          maxActiveTournaments: plan.maxActiveTournaments,
          maxTeamsPerTournament: plan.maxTeamsPerTournament,
          maxPlayersPerTeam: plan.maxPlayersPerTeam,
        }),
      });
      setNotice(`Saved configurable settings for ${plan.name} plan.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update plan.');
    }
  };

  return (
    <DashboardShell title="Super Admin Console" subtitle="Platform monitoring, organizer governance, plan quotas, payments, and audit logs.">
      {user?.role !== 'SUPER_ADMIN' ? (
        <AlertBanner tone="error" title="Restricted Access" message="This dashboard is exclusively accessible to SUPER_ADMIN accounts." />
      ) : (
        <div className="space-y-6">
          {error && <AlertBanner tone="error" message={error} />}
          {notice && <AlertBanner message={notice} />}

          <div className="flex flex-wrap gap-2 border-b border-cream-border pb-3">
            {(['overview', 'users', 'plans', 'payments', 'streams'] as const).map((t) => (
              <Button key={t} size="sm" variant={tab === t ? 'secondary' : 'outline'} onClick={() => setTab(t)} className="capitalize">
                {t}
              </Button>
            ))}
          </div>

          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard accent label="Total Revenue" value={formatInr(overview.revenueInr)} sublabel={`${overview.successfulPaymentsCount} captured payments`} icon={<CreditCard className="h-5 w-5" />} />
                <StatCard label="Users" value={overview.usersCount} sublabel="Organizers, scorers & viewers" icon={<Users className="h-5 w-5" />} />
                <StatCard label="Tournaments" value={overview.tournamentsCount} sublabel={`${overview.matchesCount} matches total`} icon={<Trophy className="h-5 w-5" />} />
                <StatCard label="Live Ops" value={`${overview.liveMatchesCount} / ${overview.activeStreams}`} sublabel="Live matches / live streams" icon={<Radio className="h-5 w-5" />} />
              </div>

              <Card className="p-5">
                <h2 className="text-base font-bold text-burgundy mb-4 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-crimson" /> Platform Audit Log
                </h2>
                <div className="divide-y divide-cream-border text-sm">
                  {overview.recentAudit.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <span className="font-bold text-burgundy">{a.action}</span>
                        <span className="text-xs text-charcoal-light ml-2">{a.actor?.email || 'system'}</span>
                      </div>
                      <span className="text-xs text-charcoal-light shrink-0">{formatDateTime(a.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === 'users' && (
            <Card className="p-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                    <th className="py-2.5 text-left">User</th>
                    <th className="py-2.5 text-left">Role</th>
                    <th className="py-2.5 text-left">Plan</th>
                    <th className="py-2.5 text-left">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/60">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3">
                        <p className="font-bold text-burgundy">{u.fullName}</p>
                        <p className="text-xs text-charcoal-light">{u.email}</p>
                      </td>
                      <td className="py-3"><Badge>{u.role.name}</Badge></td>
                      <td className="py-3 text-xs">{u.subscriptions[0]?.plan?.name || 'Free'}</td>
                      <td className="py-3"><Badge variant={u.isSuspended ? 'live' : 'muted'}>{u.isSuspended ? 'Suspended' : 'Active'}</Badge></td>
                      <td className="py-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => toggleSuspend(u)} disabled={u.id === user.id}>
                          {u.isSuspended ? 'Restore' : 'Suspend'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {tab === 'plans' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {plans.map((p, idx) => (
                <Card key={p.id} className="p-5 space-y-3">
                  <h3 className="text-lg font-bold text-burgundy">{p.name} ({p.code})</h3>
                  <div>
                    <label className="cn-label">Monthly Price (₹)</label>
                    <input
                      type="number"
                      className="cn-input text-xs"
                      value={p.monthlyPriceInr}
                      onChange={(e) => {
                        const copy = [...plans];
                        copy[idx] = { ...p, monthlyPriceInr: Number(e.target.value) };
                        setPlans(copy);
                      }}
                    />
                  </div>
                  <div>
                    <label className="cn-label">Annual Price (₹)</label>
                    <input
                      type="number"
                      className="cn-input text-xs"
                      value={p.annualPriceInr}
                      onChange={(e) => {
                        const copy = [...plans];
                        copy[idx] = { ...p, annualPriceInr: Number(e.target.value) };
                        setPlans(copy);
                      }}
                    />
                  </div>
                  <div>
                    <label className="cn-label">Max Simultaneous Cameras</label>
                    <input
                      type="number"
                      className="cn-input text-xs"
                      value={p.maxSimultaneousCameras}
                      onChange={(e) => {
                        const copy = [...plans];
                        copy[idx] = { ...p, maxSimultaneousCameras: Number(e.target.value) };
                        setPlans(copy);
                      }}
                    />
                  </div>
                  <Button size="sm" className="w-full" onClick={() => updatePlan(p)}>Save Plan Config</Button>
                </Card>
              ))}
            </div>
          )}

          {tab === 'payments' && (
            <Card className="p-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                    <th className="py-2.5 text-left">User</th>
                    <th className="py-2.5 text-left">Plan</th>
                    <th className="py-2.5 text-left">Mode</th>
                    <th className="py-2.5 text-right">Amount</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/60">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3">{p.user.email}</td>
                      <td className="py-3 font-bold text-burgundy">{p.planCode}</td>
                      <td className="py-3"><Badge variant="muted">{p.mode}</Badge></td>
                      <td className="py-3 text-right font-bold">{formatInr(p.amountInr)}</td>
                      <td className="py-3 text-right"><Badge>{p.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {tab === 'streams' && (
            <Card className="p-5">
              <h2 className="text-base font-bold text-burgundy flex items-center gap-2 mb-4">
                <Video className="h-4 w-4 text-crimson" /> Stream Usage Monitor
              </h2>
              {streams.length === 0 ? (
                <p className="text-sm text-charcoal-muted">No camera streams registered yet.</p>
              ) : (
                <div className="space-y-3">
                  {streams.map((s) => (
                    <div key={s.id} className="rounded-xl border border-cream-border bg-cream-card p-3.5 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-burgundy text-sm">{s.match.teamA.name} vs {s.match.teamB.name}</p>
                        <p className="text-xs text-charcoal-muted">Provider: {s.provider} · {s.sources.length} source(s)</p>
                      </div>
                      <Badge variant={s.status === 'LIVE' ? 'live' : 'muted'}>{s.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
