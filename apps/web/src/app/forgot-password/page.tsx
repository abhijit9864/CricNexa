'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { AlertBanner, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ requested: boolean; devResetToken?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setResult(res.message);
      if (res.data?.devResetToken) setDevToken(res.data.devResetToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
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
        <h1 className="text-2xl font-display font-bold text-burgundy">Reset your password</h1>
        <p className="text-sm text-charcoal-muted mt-1">Enter your account email to generate a reset token.</p>

        {error && <div className="mt-4"><AlertBanner tone="error" message={error} /></div>}
        {result && (
          <div className="mt-4 space-y-2">
            <AlertBanner message={result} />
            {devToken && (
              <div className="rounded-xl border border-rose bg-cream-sand/60 p-3 text-xs break-all">
                <p className="font-bold text-burgundy mb-1">Dev Mode Reset Token:</p>
                <code>{devToken}</code>
                <div className="mt-2">
                  <Link href={`/reset-password?token=${devToken}`} className="font-bold text-crimson underline">
                    Continue to Reset Password →
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="cn-label" htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              required
              className="cn-input"
              placeholder="organizer@cricnexa.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" loading={loading} className="w-full">
            Send Reset Link
          </Button>
        </form>

        <p className="mt-5 text-center text-sm">
          <Link href="/login" className="font-semibold text-crimson hover:underline">
            ← Back to Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
