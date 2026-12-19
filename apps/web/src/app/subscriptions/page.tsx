'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, CreditCard, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/auth/AuthProvider';
import { formatInr } from '@/lib/utils';

interface PlanRow {
  id: string;
  code: 'FREE' | 'PRO' | 'PREMIUM';
  name: string;
  tagline?: string | null;
  monthlyPriceInr: number;
  annualPriceInr: number;
  maxActiveTournaments: number | null;
  maxTeamsPerTournament: number | null;
  maxPlayersPerTeam: number | null;
  maxSimultaneousCameras: number;
  features: string[];
}

interface PayConfig {
  mode: 'TEST' | 'LIVE';
  configured: boolean;
  instructions: string[];
}

export default function SubscriptionsPage() {
  const { refreshUser } = useAuth();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [currentCode, setCurrentCode] = useState<string>('FREE');
  const [payConfig, setPayConfig] = useState<PayConfig | null>(null);
  const [cycle, setCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [pRes, meRes, cfgRes] = await Promise.all([
        apiFetch<PlanRow[]>('/subscriptions/plans'),
        apiFetch<{ plan: { code: string } }>('/subscriptions/me'),
        apiFetch<PayConfig>('/payments/config'),
      ]);
      setPlans(pRes.data ?? []);
      setCurrentCode(meRes.data?.plan?.code || 'FREE');
      setPayConfig(cfgRes.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subscription plans.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSelect = async (planCode: 'FREE' | 'PRO' | 'PREMIUM') => {
    setBusyPlan(planCode);
    setError(null);
    setNotice(null);
    try {
      const orderRes = await apiFetch<{
        freeActivation?: boolean;
        orderId?: string;
        amountInr?: number;
        mode?: string;
        razorpayConfigured?: boolean;
      }>('/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ planCode, billingCycle: cycle }),
      });

      if (orderRes.data?.freeActivation) {
        setNotice('Switched to the Free plan.');
        await load();
        await refreshUser();
        return;
      }

      if (orderRes.data?.orderId && !orderRes.data.razorpayConfigured) {
        // Explicit server-side TEST mode flow with HMAC signature verification
        const verifyRes = await apiFetch<{ invoiceNumber?: string }>('/payments/simulate-test', {
          method: 'POST',
          body: JSON.stringify({ razorpayOrderId: orderRes.data.orderId }),
        });
        setNotice(
          `TEST MODE: Subscription activated on ${planCode} (${cycle}) after server-side signature check. Invoice: ${verifyRes.data?.invoiceNumber || 'generated'}.`,
        );
        await load();
        await refreshUser();
      } else {
        setNotice(`Razorpay order ${orderRes.data?.orderId} created. Open Razorpay Checkout modal using RAZORPAY_KEY_ID.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription change failed.');
    } finally {
      setBusyPlan(null);
    }
  };

  return (
    <DashboardShell
      title="Subscriptions & Plans"
      subtitle="Upgrade or downgrade your CricNexa plan. Quotas are enforced server-side."
      actions={
        <div className="inline-flex rounded-full border border-cream-border bg-white p-1">
          <button
            onClick={() => setCycle('MONTHLY')}
            className={`px-3 py-1 rounded-full text-xs font-bold ${cycle === 'MONTHLY' ? 'bg-burgundy text-cream' : 'text-charcoal-muted'}`}
          >
            Monthly
          </button>
          <button
            onClick={() => setCycle('ANNUAL')}
            className={`px-3 py-1 rounded-full text-xs font-bold ${cycle === 'ANNUAL' ? 'bg-burgundy text-cream' : 'text-charcoal-muted'}`}
          >
            Annual
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {payConfig && !payConfig.configured && (
          <AlertBanner
            title="Razorpay TEST Mode Active"
            message={payConfig.instructions.join(' ')}
          />
        )}
        {error && <AlertBanner tone="error" message={error} />}
        {notice && <AlertBanner tone="highlight" message={notice} />}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((p) => {
            const isCurrent = p.code === currentCode;
            const price = cycle === 'ANNUAL' ? p.annualPriceInr : p.monthlyPriceInr;
            return (
              <Card
                key={p.id}
                className={`p-6 flex flex-col justify-between ${
                  p.code === 'PRO' ? 'border-2 border-crimson shadow-elevated' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xl font-bold text-burgundy">{p.name}</h2>
                    {isCurrent && <Badge variant="burgundy">Current Plan</Badge>}
                  </div>
                  <p className="text-xs text-charcoal-muted mt-1">{p.tagline}</p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="font-display text-4xl font-bold text-burgundy">{formatInr(price)}</span>
                    <span className="text-xs text-charcoal-light">/{cycle === 'ANNUAL' ? 'year' : 'month'}</span>
                  </div>
                  <p className="text-[11px] font-semibold text-crimson mt-2">
                    Tournaments: {p.maxActiveTournaments ?? '∞'} · Teams: {p.maxTeamsPerTournament ?? '∞'} · Cameras: {p.maxSimultaneousCameras}
                  </p>
                  <ul className="mt-5 space-y-2">
                    {(Array.isArray(p.features) ? p.features : []).map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-charcoal-muted">
                        <Check className="h-3.5 w-3.5 text-crimson shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  className="mt-6 w-full"
                  variant={isCurrent ? 'outline' : p.code === 'PREMIUM' ? 'secondary' : 'primary'}
                  disabled={isCurrent || busyPlan !== null}
                  loading={busyPlan === p.code}
                  onClick={() => handleSelect(p.code)}
                >
                  {isCurrent ? 'Active Plan' : p.monthlyPriceInr === 0 ? 'Switch to Free' : `Select ${p.name}`}
                </Button>
              </Card>
            );
          })}
        </div>

        <Card className="p-5 flex items-center gap-3 text-xs text-charcoal-muted bg-cream-card">
          <ShieldCheck className="h-5 w-5 text-crimson shrink-0" />
          <span>
            <CreditCard className="h-3.5 w-3.5 inline mr-1" />
            Subscriptions are never activated from a client-side flag. Every Razorpay payment passes server-side HMAC-SHA256 verification and webhook reconciliation. Card details are never stored.
          </span>
        </Card>
      </div>
    </DashboardShell>
  );
}
