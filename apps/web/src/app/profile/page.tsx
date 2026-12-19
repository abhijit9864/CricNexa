'use client';

import React, { useEffect, useState } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card } from '@/components/ui/primitives';
import { useAuth } from '@/components/auth/AuthProvider';
import { apiFetch } from '@/lib/api';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    organizationName: '',
    city: '',
    state: '',
    bio: '',
    website: '',
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName || '',
        phone: user.phone || '',
        organizationName: user.organizerProfile?.organizationName || '',
        city: user.organizerProfile?.city || '',
        state: user.organizerProfile?.state || '',
        bio: user.organizerProfile?.bio || '',
        website: user.organizerProfile?.website || '',
      });
    }
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await apiFetch('/users/profile', { method: 'PATCH', body: JSON.stringify(form) });
      await refreshUser();
      setNotice('Profile saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="Profile" subtitle="Personal identity and cricket organization details.">
      <div className="max-w-2xl space-y-4">
        {notice && <AlertBanner message={notice} />}
        {error && <AlertBanner tone="error" message={error} />}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-cream-border">
            <div>
              <h2 className="text-lg font-bold text-burgundy">{user?.fullName}</h2>
              <p className="text-xs text-charcoal-muted">{user?.email}</p>
            </div>
            <Badge variant="burgundy">{user?.role}</Badge>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="cn-label">Full Name</label>
                <input required className="cn-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </div>
              <div>
                <label className="cn-label">Mobile Number</label>
                <input className="cn-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="cn-label">Organization / Academy Name</label>
              <input className="cn-input" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="cn-label">City</label>
                <input className="cn-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <label className="cn-label">State</label>
                <input className="cn-input" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="cn-label">Bio</label>
              <textarea rows={3} className="cn-input" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </div>
            <Button type="submit" loading={saving}>Save Changes</Button>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}
