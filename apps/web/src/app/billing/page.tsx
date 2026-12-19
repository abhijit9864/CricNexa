'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, formatInr } from '@/lib/utils';

interface BillingData {
  payments: Array<{
    id: string;
    planCode: string;
    billingCycle: string;
    amountInr: number;
    status: string;
    mode: string;
    razorpayPaymentId?: string | null;
    createdAt: string;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    subtotalInr: number;
    taxInr: number;
    totalInr: number;
    status: string;
    issuedAt: string;
  }>;
}

export default function BillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<BillingData>('/payments/history');
      setData(res.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load billing history.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cancelSub = async () => {
    if (!confirm('Schedule subscription cancellation at the end of the current billing period?')) return;
    setError(null);
    try {
      await apiFetch('/subscriptions/cancel', { method: 'POST' });
      setNotice('Your paid subscription has been scheduled to cancel at period end.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel subscription.');
    }
  };

  return (
    <DashboardShell
      title="Billing & Invoices"
      subtitle="Payment transactions, GST-ready INR invoices, and subscription lifecycle controls."
      actions={<Button variant="outline" size="sm" onClick={cancelSub}>Cancel Paid Plan</Button>}
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}
      {notice && <div className="mb-4"><AlertBanner message={notice} /></div>}

      {!data ? (
        <div className="h-48 rounded-2xl bg-cream-sand/70 animate-pulse" />
      ) : (
        <div className="space-y-6">
          <Card className="p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-burgundy mb-4">Payment Transactions</h2>
            {data.payments.length === 0 ? (
              <EmptyState icon={<Receipt className="h-5 w-5" />} title="No payments yet" description="Invoices and Razorpay receipts will appear here after you upgrade." />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                    <th className="py-2.5 text-left">Date</th>
                    <th className="py-2.5 text-left">Plan</th>
                    <th className="py-2.5 text-left">Mode</th>
                    <th className="py-2.5 text-left">Payment ID</th>
                    <th className="py-2.5 text-right">Amount</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/60">
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3">{formatDate(p.createdAt)}</td>
                      <td className="py-3 font-bold text-burgundy">{p.planCode} ({p.billingCycle})</td>
                      <td className="py-3"><Badge variant="muted">{p.mode}</Badge></td>
                      <td className="py-3 font-mono text-xs text-charcoal-muted">{p.razorpayPaymentId || '—'}</td>
                      <td className="py-3 text-right font-bold">{formatInr(p.amountInr)}</td>
                      <td className="py-3 text-right"><Badge variant={p.status === 'CAPTURED' ? 'burgundy' : 'outline'}>{p.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          {data.invoices.length > 0 && (
            <Card className="p-5 overflow-x-auto">
              <h2 className="text-base font-bold text-burgundy mb-4">GST Invoices</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                    <th className="py-2.5 text-left">Invoice #</th>
                    <th className="py-2.5 text-left">Issued</th>
                    <th className="py-2.5 text-right">Subtotal</th>
                    <th className="py-2.5 text-right">GST</th>
                    <th className="py-2.5 text-right">Total</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-border/60">
                  {data.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-3 font-mono font-bold text-burgundy">{inv.invoiceNumber}</td>
                      <td className="py-3">{formatDate(inv.issuedAt)}</td>
                      <td className="py-3 text-right">{formatInr(inv.subtotalInr)}</td>
                      <td className="py-3 text-right">{formatInr(inv.taxInr)}</td>
                      <td className="py-3 text-right font-bold">{formatInr(inv.totalInr)}</td>
                      <td className="py-3 text-right"><Badge>{inv.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
