'use client';

import React, { useEffect, useState } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Badge, Card } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

export default function SettingsPage() {
  const [health, setHealth] = useState<{ database: string; status: string } | null>(null);
  const [streamStatus, setStreamStatus] = useState<{ provider: string; configured: boolean } | null>(null);
  const [payStatus, setPayStatus] = useState<{ mode: string; configured: boolean } | null>(null);

  useEffect(() => {
    apiFetch<{ database: string; status: string }>('/health').then((r) => setHealth(r.data ?? null)).catch(() => {});
    apiFetch<{ provider: string; configured: boolean }>('/streaming/provider-status').then((r) => setStreamStatus(r.data ?? null)).catch(() => {});
    apiFetch<{ mode: string; configured: boolean }>('/payments/config').then((r) => setPayStatus(r.data ?? null)).catch(() => {});
  }, []);

  return (
    <DashboardShell title="Account & Platform Settings" subtitle="Verify live service health, streaming provider mode, and Razorpay configuration.">
      <div className="max-w-3xl space-y-4">
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold text-burgundy">Integration Diagnostics</h2>
          <div className="divide-y divide-cream-border text-sm">
            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-burgundy">PostgreSQL Database</p>
                <p className="text-xs text-charcoal-muted">Prisma ORM connection health</p>
              </div>
              <Badge variant={health?.database === 'connected' ? 'burgundy' : 'outline'}>
                {health?.database || 'Checking...'}
              </Badge>
            </div>
            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-burgundy">Streaming Provider</p>
                <p className="text-xs text-charcoal-muted">Managed WebRTC / RTMP / HLS transport</p>
              </div>
              <Badge variant={streamStatus?.configured ? 'burgundy' : 'muted'}>
                {streamStatus ? `${streamStatus.provider} (${streamStatus.configured ? 'Configured' : 'Setup Needed'})` : 'Checking...'}
              </Badge>
            </div>
            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-burgundy">Razorpay Payments</p>
                <p className="text-xs text-charcoal-muted">Server-side HMAC signature verification active</p>
              </div>
              <Badge variant={payStatus?.mode === 'LIVE' ? 'burgundy' : 'rose'}>
                {payStatus ? `${payStatus.mode} MODE` : 'Checking...'}
              </Badge>
            </div>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
