'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { AlertBanner, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

function ResetForm() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream p-6">
      <div className="w-full max-w-md cn-card p-8">
        <Link href="/" className="inline-block mb-6">
          <CricNexaLogo size="md" />
        </Link>
        <h1 className="text-2xl font-display font-bold text-burgundy">Set a new password</h1>
        {error && <div className="mt-4"><AlertBanner tone="error" message={error} /></div>}
        {done ? (
          <div className="mt-5 space-y-4">
            <AlertBanner title="Password updated" message="You can now sign in using your new password." />
            <Link href="/login" className="block">
              <Button className="w-full">Go to Sign in</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="cn-label" htmlFor="token">Reset Token</label>
              <input id="token" required className="cn-input" value={token} onChange={(e) => setToken(e.target.value)} />
            </div>
            <div>
              <label className="cn-label" htmlFor="newPassword">New Password</label>
              <input
                id="newPassword"
                type="password"
                minLength={8}
                required
                className="cn-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <Button type="submit" loading={loading} className="w-full">
              Update Password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-cream" />}>
      <ResetForm />
    </Suspense>
  );
}
