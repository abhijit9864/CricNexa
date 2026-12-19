'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { AlertBanner, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { SessionUser, useAuth } from '@/components/auth/AuthProvider';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        const role = res.data.user.role;
        router.push(role === 'SUPER_ADMIN' ? '/admin' : role === 'SCORER' ? '/scorer' : '/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Minimal Top Bar */}
      <header className="w-full border-b border-cream-border/70 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <CricNexaLogo size="md" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-charcoal-muted hover:text-burgundy transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
            </Link>
            <Link href="/register">
              <Button variant="outline" size="sm">Create Account</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Centered Auth Experience */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-14 relative overflow-hidden">
        {/* Soft ambient brand highlight */}
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[620px] rounded-full blur-3xl opacity-[0.07]"
          style={{ background: 'radial-gradient(circle, #8F2635 0%, #D9A6A0 55%, transparent 78%)' }}
        />

        <div className="relative z-10 w-full max-w-[440px]">
          <div className="rounded-3xl bg-white border border-cream-border/90 shadow-elevated overflow-hidden">
            {/* Subtle Top Brand Accent Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-burgundy via-crimson to-rose" />

            <div className="p-7 sm:p-9">
              <div className="text-center mb-7">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-rose bg-white px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-burgundy mb-4">
                  <ShieldCheck className="h-3 w-3 text-crimson" /> Secure Console Access
                </div>
                <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-burgundy">
                  Welcome back
                </h1>
                <p className="text-sm font-medium text-charcoal-muted mt-1.5">
                  Sign in with your email or mobile number.
                </p>
              </div>

              {error && (
                <div className="mb-5">
                  <AlertBanner tone="error" message={error} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="cn-label" htmlFor="identifier">Email or Mobile Number</label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="identifier"
                      type="text"
                      required
                      className="cn-input pl-10 h-11 rounded-xl"
                      placeholder="organizer@cricnexa.in"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="cn-label mb-0" htmlFor="password">Password</label>
                    <Link href="/forgot-password" className="text-xs font-bold text-crimson hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      className="cn-input pl-10 pr-10 h-11 rounded-xl"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-light hover:text-burgundy transition"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" loading={loading} className="w-full mt-2" size="lg">
                  Sign In <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-6 pt-5 border-t border-cream-border/70 text-center">
                <p className="text-sm font-medium text-charcoal-muted">
                  New to CricNexa?{' '}
                  <Link href="/register" className="font-bold text-crimson hover:underline">
                    Create a free account
                  </Link>
                </p>
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] font-medium text-charcoal-light">
            Demo organizer: <span className="font-bold text-burgundy">organizer@cricnexa.in</span> ·{' '}
            <span className="font-bold text-burgundy">CricNexa@2026</span>
          </p>
        </div>
      </main>
    </div>
  );
}
