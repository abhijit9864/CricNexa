'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Badge, Button, Card, EmptyState } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch<{ items: NotificationItem[] }>('/notifications').catch(() => null);
    setItems(res?.data?.items ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'PATCH' });
    await load();
  };

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Match alerts, tournament updates, payment receipts, and organizer announcements."
      actions={
        <Button size="sm" variant="outline" onClick={markAllRead}>
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      }
    >
      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="All caught up" description="No notifications yet." />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.id} className={`p-4 ${n.isRead ? 'opacity-75' : 'border-rose'}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={n.isRead ? 'muted' : 'burgundy'}>{n.type.replace('_', ' ')}</Badge>
                    <span className="text-[11px] text-charcoal-light">{formatDateTime(n.createdAt)}</span>
                  </div>
                  <h3 className="text-sm font-bold text-burgundy">{n.title}</h3>
                  <p className="text-xs text-charcoal-muted mt-1">{n.message}</p>
                </div>
                {n.linkUrl && (
                  <Link href={n.linkUrl}>
                    <Button size="sm" variant="outline">Open</Button>
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
