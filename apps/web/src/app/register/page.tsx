'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { AlertBanner, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { SessionUser, useAuth } from '@/components/auth/AuthProvider';

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    organizationName: '',
    role: 'ORGANIZER',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ user: SessionUser; tokens: { accessToken: string } }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      if (res.data) {
        setSession(res.data.user, res.data.tokens.accessToken);
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-cream">
      <div className="hidden lg:flex lg:w-1/2 bg-burgundy text-cream p-12 flex-col justify-between">
        <Link href="/">
          <CricNexaLogo variant="dark" size="lg" mode="wordmark" showTagline />
        </Link>
        <div className="max-w-md">
          <h1 className="text-4xl font-display font-bold leading-tight">
            Launch your first local tournament in minutes.
          </h1>
          <p className="text-cream/75 mt-4 leading-relaxed">
            Start free with 1 active tournament, up to 4 teams, ball-by-ball live scoring, and public TV scoreboards. Upgrade to Pro or Premium anytime.
          </p>
        </div>
        <p className="text-xs text-rose/75">Free forever for grassroots community clubs.</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-6">
            <Link href="/">
              <CricNexaLogo size="md" />
            </Link>
          </div>
          <div className="cn-card p-8">
            <h2 className="text-2xl font-display font-bold text-burgundy">Create your account</h2>
            <p className="text-sm text-charcoal-muted mt-1">Start organizing and scoring with CricNexa.</p>

            {error && (
              <div className="mt-4">
                <AlertBanner tone="error" message={error} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="cn-label" htmlFor="fullName">Full Name</label>
                <input
                  id="fullName"
                  required
                  className="cn-input"
                  placeholder="Rajesh Kulkarni"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="cn-label" htmlFor="email">Email Address</label>
                  <input
                    id="email"
                    type="email"
                    required
                    className="cn-input"
                    placeholder="you@club.in"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className="cn-label" htmlFor="phone">Mobile Number</label>
                  <input
                    id="phone"
                    type="tel"
                    className="cn-input"
                    placeholder="+919820012345"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="cn-label" htmlFor="org">Club / Organization Name</label>
                <input
                  id="org"
                  className="cn-input"
                  placeholder="Deccan Cricket Association"
                  value={form.organizationName}
                  onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="cn-label" htmlFor="role">Account Role</label>
                  <select
                    id="role"
                    className="cn-input"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                  >
                    <option value="ORGANIZER">Tournament Organizer</option>
                    <option value="SCORER">Match Scorer</option>
                    <option value="VIEWER">Spectator / Viewer</option>
                  </select>
                </div>
                <div>
                  <label className="cn-label" htmlFor="password">Password (min 8 chars)</label>
                  <input
                    id="password"
                    type="password"
                    minLength={8}
                    required
                    className="cn-input"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit" loading={loading} className="w-full" size="lg">
                Create Free Account
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-charcoal-muted">
              Already have an account?{' '}
              <Link href="/login" className="font-bold text-crimson hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
