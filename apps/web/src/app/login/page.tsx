'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { AlertBanner, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { SessionUser, useAuth } from '@/components/auth/AuthProvider';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ user: SessionUser; tokens: { accessToken: string } }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      if (res.data) {
        setSession(res.data.user, res.data.tokens.accessToken);
        router.push(res.data.user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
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
            Welcome back to the scoring desk.
          </h1>
          <p className="text-cream/75 mt-4 leading-relaxed">
            Manage tournaments, oversee live ball-by-ball scorecards, control stadium TV boards, and stream local matches from one secure console.
          </p>
        </div>
        <p className="text-xs text-rose/75">
          Dev Demo Credentials (after seeding): organizer@cricnexa.in / CricNexa@2026
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8">
            <Link href="/">
              <CricNexaLogo size="md" />
            </Link>
          </div>
          <div className="cn-card p-8">
            <h2 className="text-2xl font-display font-bold text-burgundy">Sign in to CricNexa</h2>
            <p className="text-sm text-charcoal-muted mt-1">Use your registered email or mobile number.</p>

            {error && (
              <div className="mt-4">
                <AlertBanner tone="error" message={error} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="cn-label" htmlFor="identifier">Email or Mobile Number</label>
                <input
                  id="identifier"
                  type="text"
                  required
                  className="cn-input"
                  placeholder="organizer@cricnexa.in or +919820012345"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="cn-label mb-0" htmlFor="password">Password</label>
                  <Link href="/forgot-password" className="text-xs font-semibold text-crimson hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="password"
                  type="password"
                  required
                  className="cn-input"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" loading={loading} className="w-full" size="lg">
                Sign In
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-charcoal-muted">
              New organizer?{' '}
              <Link href="/register" className="font-bold text-crimson hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
