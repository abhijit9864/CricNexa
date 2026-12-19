'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  CreditCard,
  Receipt,
  ScrollText,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, StatCard } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/auth/AuthProvider';
import { formatDate, formatDateTime, formatInr } from '@/lib/utils';

type AdminTab = 'overview' | 'organizers' | 'subscriptions' | 'payments' | 'plans' | 'audit' | 'settings';

interface AdminOverview {
  totalOrganizers: number;
  activeOrganizers: number;
  deactivatedOrganizers: number;
  totalUsers: number;
  revenueInr: number;
  estimatedMrrInr: number;
  successfulPaymentsCount: number;
  failedPaymentsCount: number;
  activeSubscriptionsCount: number;
  invoicesCount: number;
  planDistribution: Array<{ planId: string; code: string; name: string; activeCount: number }>;
  monthlyRevenue: Array<{ month: string; amountInr: number }>;
  recentAudit: Array<{ id: string; action: string; entityType: string; createdAt: string; actor?: { fullName: string; email: string } | null }>;
}

interface OrganizerRow {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  organizationName: string;
  city: string;
  isActive: boolean;
  isSuspended: boolean;
  suspendedReason?: string | null;
  planCode: string;
  planName: string;
  tournamentsCount: number;
  totalPaidInr: number;
  createdAt: string;
}

interface SubscriptionRow {
  id: string;
  billingCycle: string;
  status: string;
  currentPeriodStart: string;
  currentPeriodEnd?: string | null;
  user: { fullName: string; email: string; organizerProfile?: { organizationName: string } | null };
  plan: { code: string; name: string; monthlyPriceInr: number; annualPriceInr: number };
}

interface PaymentRow {
  id: string;
  planCode: string;
  billingCycle: string;
  amountInr: number;
  status: string;
  mode: string;
  razorpayPaymentId?: string | null;
  createdAt: string;
  user: { fullName: string; email: string; organizerProfile?: { organizationName: string } | null };
  invoice?: { invoiceNumber: string; taxInr: number; status: string } | null;
}

interface PlanRow {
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

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
  actor?: { fullName: string; email: string } | null;
}

interface SettingRow {
  id: string;
  key: string;
  value: unknown;
  description?: string | null;
}

function AdminConsoleInner() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = (searchParams.get('tab') as AdminTab) || 'overview';

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [organizers, setOrganizers] = useState<OrganizerRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [settings, setSettings] = useState<SettingRow[]>([]);
  const [searchOrg, setSearchOrg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ov, orgs, subs, pays, pl, logs, sets] = await Promise.all([
        apiFetch<AdminOverview>('/admin/overview'),
        apiFetch<OrganizerRow[]>('/admin/organizers'),
        apiFetch<SubscriptionRow[]>('/admin/subscriptions'),
        apiFetch<PaymentRow[]>('/admin/payments'),
        apiFetch<PlanRow[]>('/admin/plans'),
        apiFetch<AuditRow[]>('/admin/audit-logs'),
        apiFetch<SettingRow[]>('/admin/settings'),
      ]);
      setOverview(ov.data ?? null);
      setOrganizers(orgs.data ?? []);
      setSubscriptions(subs.data ?? []);
      setPayments(pays.data ?? []);
      setPlans(pl.data ?? []);
      setAuditLogs(logs.data ?? []);
      setSettings(sets.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Super Admin data.');
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'SUPER_ADMIN') load();
  }, [user, load]);

  const setTab = (next: AdminTab) => {
    router.push(`/admin?tab=${next}`);
  };

  const toggleOrganizerStatus = async (org: OrganizerRow) => {
    const nextSuspended = !org.isSuspended;
    const actionLabel = nextSuspended ? 'deactivate' : 'activate';
    if (!confirm(`Are you sure you want to ${actionLabel} organizer "${org.organizationName}" (${org.email})?`)) return;
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/admin/users/${org.id}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({
          isSuspended: nextSuspended,
          reason: nextSuspended ? 'Deactivated by Super Admin' : undefined,
        }),
      });
      setNotice(`Organizer ${org.email} has been ${nextSuspended ? 'deactivated' : 'activated'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update organizer status.');
    }
  };

  const savePlan = async (plan: PlanRow) => {
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/admin/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          monthlyPriceInr: Number(plan.monthlyPriceInr),
          annualPriceInr: Number(plan.annualPriceInr),
          maxActiveTournaments: plan.maxActiveTournaments,
          maxTeamsPerTournament: plan.maxTeamsPerTournament,
          maxPlayersPerTeam: plan.maxPlayersPerTeam,
          maxSimultaneousCameras: Number(plan.maxSimultaneousCameras),
        }),
      });
      setNotice(`Updated pricing and limits for ${plan.name} plan.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update plan.');
    }
  };

  const saveSetting = async (s: SettingRow, nextValue: unknown) => {
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/admin/settings', {
        method: 'POST',
        body: JSON.stringify({ key: s.key, value: nextValue, description: s.description || undefined }),
      });
      setNotice(`Saved platform setting "${s.key}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save setting.');
    }
  };

  const filteredOrganizers = organizers.filter((o) => {
    const q = searchOrg.trim().toLowerCase();
    if (!q) return true;
    return (
      o.fullName.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q) ||
      o.organizationName.toLowerCase().includes(q)
    );
  });

  const maxRev = Math.max(1, ...(overview?.monthlyRevenue.map((m) => m.amountInr) ?? [1]));

  return (
    <DashboardShell
      title="Super Admin Console"
      subtitle="SaaS governance: organizers, active/deactivated status, subscriptions, billing statistics & platform configuration."
    >
      {user?.role !== 'SUPER_ADMIN' ? (
        <AlertBanner
          tone="error"
          title="Restricted Access"
          message="This console is exclusively for CricNexa Super Admin accounts."
        />
      ) : (
        <div className="space-y-6">
          {error && <AlertBanner tone="error" message={error} />}
          {notice && <AlertBanner message={notice} />}

          {/* Tab Bar */}
          <div className="flex flex-wrap gap-2 border-b border-cream-border pb-3">
            {([
              { id: 'overview', label: 'Billing Overview' },
              { id: 'organizers', label: 'Organizers' },
              { id: 'subscriptions', label: 'Subscriptions' },
              { id: 'payments', label: 'Payments & Invoices' },
              { id: 'plans', label: 'Plans & Quotas' },
              { id: 'audit', label: 'Audit Logs' },
              { id: 'settings', label: 'Platform Settings' },
            ] as const).map((t) => (
              <Button
                key={t.id}
                size="sm"
                variant={tab === t.id ? 'secondary' : 'outline'}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </Button>
            ))}
          </div>

          {/* 1. BILLING & PLATFORM OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  accent
                  label="Total Revenue"
                  value={formatInr(overview.revenueInr)}
                  sublabel={`Est. MRR ${formatInr(overview.estimatedMrrInr)}`}
                  icon={<Receipt className="h-5 w-5" />}
                />
                <StatCard
                  label="Organizers"
                  value={overview.totalOrganizers}
                  sublabel={`${overview.activeOrganizers} active · ${overview.deactivatedOrganizers} deactivated`}
                  icon={<Building2 className="h-5 w-5" />}
                />
                <StatCard
                  label="Active Subscriptions"
                  value={overview.activeSubscriptionsCount}
                  sublabel={`${overview.invoicesCount} GST invoices issued`}
                  icon={<CreditCard className="h-5 w-5" />}
                />
                <StatCard
                  label="Payments"
                  value={overview.successfulPaymentsCount}
                  sublabel={`${overview.failedPaymentsCount} failed attempts`}
                  icon={<BarChart3 className="h-5 w-5" />}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Plan Distribution */}
                <Card className="p-6">
                  <h2 className="text-base font-bold text-burgundy mb-4">Active Subscribers by Plan</h2>
                  <div className="space-y-4">
                    {overview.planDistribution.map((p) => {
                      const total = Math.max(1, overview.activeSubscriptionsCount);
                      const pct = Math.round((p.activeCount / total) * 100);
                      return (
                        <div key={p.planId}>
                          <div className="flex items-center justify-between text-sm mb-1.5">
                            <span className="font-bold text-burgundy">{p.name} ({p.code})</span>
                            <span className="text-xs font-bold text-crimson">{p.activeCount} orgs · {pct}%</span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-cream-sand overflow-hidden">
                            <div
                              className="h-full rounded-full bg-crimson transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>

                {/* Monthly Revenue */}
                <Card className="p-6">
                  <h2 className="text-base font-bold text-burgundy mb-4">Monthly Revenue Trend</h2>
                  {overview.monthlyRevenue.length === 0 ? (
                    <p className="text-sm text-charcoal-muted py-6">
                      No captured payments yet. Billing charts populate automatically once organizers subscribe.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {overview.monthlyRevenue.map((m) => (
                        <div key={m.month}>
                          <div className="flex justify-between text-xs font-bold mb-1">
                            <span className="text-charcoal-muted">{m.month}</span>
                            <span className="text-burgundy">{formatInr(m.amountInr)}</span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-cream-sand overflow-hidden">
                            <div
                              className="h-full rounded-full bg-burgundy"
                              style={{ width: `${Math.max(4, Math.round((m.amountInr / maxRev) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          )}

          {/* 2. ORGANIZERS (ACTIVATE / DEACTIVATE) */}
          {tab === 'organizers' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  className="cn-input max-w-md"
                  placeholder="Search organizer by name, organization, or email..."
                  value={searchOrg}
                  onChange={(e) => setSearchOrg(e.target.value)}
                />
                <span className="text-xs font-bold text-charcoal-muted">
                  Showing {filteredOrganizers.length} organizer(s)
                </span>
              </div>

              <Card className="overflow-x-auto">
                {filteredOrganizers.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<Building2 className="h-5 w-5" />}
                      title="No organizers found"
                      description="Organizer accounts will appear here when clubs register on CricNexa."
                    />
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-cream-card border-b border-cream-border">
                      <tr className="text-left text-xs uppercase text-charcoal-light">
                        <th className="py-3 px-4">Organizer &amp; Organization</th>
                        <th className="py-3 px-4">City</th>
                        <th className="py-3 px-4">Plan</th>
                        <th className="py-3 px-4 text-right">Total Paid</th>
                        <th className="py-3 px-4">Account Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-border/60">
                      {filteredOrganizers.map((o) => (
                        <tr key={o.id} className="hover:bg-cream-card/50">
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-burgundy">{o.organizationName}</p>
                            <p className="text-xs text-charcoal-muted">{o.fullName} · {o.email}</p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-charcoal-muted">{o.city}</td>
                          <td className="py-3.5 px-4"><Badge variant="burgundy">{o.planName}</Badge></td>
                          <td className="py-3.5 px-4 text-right font-bold text-burgundy">{formatInr(o.totalPaidInr)}</td>
                          <td className="py-3.5 px-4">
                            <Badge variant={o.isActive ? 'default' : 'live'}>
                              {o.isActive ? (
                                <><CheckCircle2 className="h-3 w-3" /> Active</>
                              ) : (
                                <><XCircle className="h-3 w-3" /> Deactivated</>
                              )}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Button
                              size="sm"
                              variant={o.isActive ? 'outline' : 'primary'}
                              onClick={() => toggleOrganizerStatus(o)}
                            >
                              {o.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </div>
          )}

          {/* 3. SUBSCRIPTIONS */}
          {tab === 'subscriptions' && (
            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-cream-card border-b border-cream-border">
                  <tr className="text-left text-xs uppercase text-charcoal-light">
                    <th className="py-3 px-4">Organizer</th>
                    <th className="py-3 px-4">Plan</th>
                    <th className="py-3 px-4">Cycle</th>
                    <th className="py-3 px-4">Period Start</th>
                    <th className="py-3 px-4">Renews / Ends</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/60">
                  {subscriptions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4">
                        <p className="font-bold text-burgundy">{s.user.organizerProfile?.organizationName || s.user.fullName}</p>
                        <p className="text-xs text-charcoal-light">{s.user.email}</p>
                      </td>
                      <td className="py-3 px-4 font-bold text-burgundy">{s.plan.name}</td>
                      <td className="py-3 px-4 text-xs">{s.billingCycle}</td>
                      <td className="py-3 px-4 text-xs">{formatDate(s.currentPeriodStart)}</td>
                      <td className="py-3 px-4 text-xs">{s.currentPeriodEnd ? formatDate(s.currentPeriodEnd) : 'No expiry'}</td>
                      <td className="py-3 px-4 text-right">
                        <Badge variant={s.status === 'ACTIVE' ? 'burgundy' : 'muted'}>{s.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {/* 4. PAYMENTS & INVOICES */}
          {tab === 'payments' && (
            <Card className="overflow-x-auto">
              {payments.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<Receipt className="h-5 w-5" />}
                    title="No payment transactions yet"
                    description="Razorpay transactions and GST invoices appear here automatically as organizers upgrade."
                  />
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-cream-card border-b border-cream-border">
                    <tr className="text-left text-xs uppercase text-charcoal-light">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Organizer</th>
                      <th className="py-3 px-4">Plan</th>
                      <th className="py-3 px-4">Invoice #</th>
                      <th className="py-3 px-4">Mode</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-border/60">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 text-xs">{formatDate(p.createdAt)}</td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-burgundy">{p.user.organizerProfile?.organizationName || p.user.fullName}</p>
                          <p className="text-xs text-charcoal-light">{p.user.email}</p>
                        </td>
                        <td className="py-3 px-4 font-bold">{p.planCode}</td>
                        <td className="py-3 px-4 font-mono text-xs">{p.invoice?.invoiceNumber || '—'}</td>
                        <td className="py-3 px-4"><Badge variant="muted">{p.mode}</Badge></td>
                        <td className="py-3 px-4 text-right font-bold">{formatInr(p.amountInr)}</td>
                        <td className="py-3 px-4 text-right">
                          <Badge variant={p.status === 'CAPTURED' ? 'burgundy' : 'outline'}>{p.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          )}

          {/* 5. CONFIGURABLE PLANS & QUOTAS */}
          {tab === 'plans' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {plans.map((p, idx) => (
                <Card key={p.id} className="p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-burgundy">{p.name}</h3>
                    <SlidersHorizontal className="h-4 w-4 text-crimson" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="cn-label">Monthly (₹)</label>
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
                      <label className="cn-label">Annual (₹)</label>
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
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="cn-label">Max Tournaments</label>
                      <input
                        type="number"
                        placeholder="Unlimited"
                        className="cn-input text-xs"
                        value={p.maxActiveTournaments ?? ''}
                        onChange={(e) => {
                          const copy = [...plans];
                          copy[idx] = { ...p, maxActiveTournaments: e.target.value === '' ? null : Number(e.target.value) };
                          setPlans(copy);
                        }}
                      />
                    </div>
                    <div>
                      <label className="cn-label">Max Cameras</label>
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
                  </div>
                  <Button size="sm" className="w-full" onClick={() => savePlan(p)}>Save {p.name} Config</Button>
                </Card>
              ))}
            </div>
          )}

          {/* 6. AUDIT LOGS */}
          {tab === 'audit' && (
            <Card className="p-6">
              <h2 className="text-base font-bold text-burgundy mb-4 flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-crimson" /> Platform Governance Audit Log
              </h2>
              <div className="divide-y divide-cream-border text-sm">
                {auditLogs.map((a) => (
                  <div key={a.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <span className="font-bold text-burgundy">{a.action.replaceAll('_', ' ')}</span>
                      <span className="text-xs text-charcoal-light ml-2">{a.actor?.email || 'system'} · {a.entityType}</span>
                    </div>
                    <span className="text-xs text-charcoal-light shrink-0">{formatDateTime(a.createdAt)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* 7. PLATFORM SETTINGS */}
          {tab === 'settings' && (
            <Card className="p-6 space-y-4">
              <h2 className="text-base font-bold text-burgundy">Global SaaS Settings</h2>
              <div className="divide-y divide-cream-border">
                {settings.map((s) => (
                  <div key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-burgundy text-sm">{s.key}</p>
                      <p className="text-xs text-charcoal-muted">{s.description}</p>
                    </div>
                    {typeof s.value === 'boolean' ? (
                      <Button
                        size="sm"
                        variant={s.value ? 'primary' : 'outline'}
                        onClick={() => saveSetting(s, !s.value)}
                      >
                        {s.value ? 'Enabled (Click to Disable)' : 'Disabled (Click to Enable)'}
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          className="cn-input w-28 text-xs"
                          defaultValue={String(s.value ?? '')}
                          id={`setting-${s.key}`}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const el = document.getElementById(`setting-${s.key}`) as HTMLInputElement | null;
                            if (!el) return;
                            const num = Number(el.value);
                            saveSetting(s, Number.isNaN(num) ? el.value : num);
                          }}
                        >
                          Save
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <AdminConsoleInner />
    </Suspense>
  );
}
