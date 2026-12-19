'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  Radio,
  ShieldCheck,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { AlertBanner, Button } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { SessionUser, useAuth } from '@/components/auth/AuthProvider';

const roleOptions = [
  { value: 'ORGANIZER', label: 'Organizer', icon: Trophy },
  { value: 'VIEWER', label: 'Viewer', icon: Users },
] as const;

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
  const [showPassword, setShowPassword] = useState(false);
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
            <Link href="/login">
              <Button variant="outline" size="sm">Sign In</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Centered Signup Experience */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-12 relative overflow-hidden">
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[480px] w-[700px] rounded-full blur-3xl opacity-[0.07]"
          style={{ background: 'radial-gradient(circle, #8F2635 0%, #D9A6A0 55%, transparent 78%)' }}
        />

        <div className="relative z-10 w-full max-w-[520px]">
          <div className="rounded-3xl bg-white border border-cream-border/90 shadow-elevated overflow-hidden">
            {/* Subtle Top Brand Accent Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-burgundy via-crimson to-rose" />

            <div className="p-7 sm:p-9">
              <div className="text-center mb-6">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-rose bg-white px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-burgundy mb-4">
                  <ShieldCheck className="h-3 w-3 text-crimson" /> Free Forever Starter Plan
                </div>
                <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-burgundy">
                  Create your account
                </h1>
                <p className="text-sm font-medium text-charcoal-muted mt-1.5">
                  Start managing tournaments and scoring matches in minutes.
                </p>
              </div>

              {error && (
                <div className="mb-5">
                  <AlertBanner tone="error" message={error} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Role Pill Selector */}
                <div>
                  <label className="cn-label">I am joining as</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {roleOptions.map((opt) => {
                      const Icon = opt.icon;
                      const active = form.role === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setForm({ ...form, role: opt.value })}
                          className={`rounded-xl border py-2.5 px-2 flex flex-col items-center gap-1 text-xs font-bold transition ${
                            active
                              ? 'bg-burgundy text-white border-burgundy shadow-sm'
                              : 'bg-white text-charcoal-muted border-cream-border hover:border-rose'
                          }`}
                        >
                          <Icon className={`h-4 w-4 ${active ? 'text-rose' : 'text-crimson'}`} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-charcoal-light mt-1.5">
                    Match scorers are added directly by Tournament Organizers — sign in once invited.
                  </p>
                </div>

                <div>
                  <label className="cn-label" htmlFor="fullName">Full Name</label>
                  <div className="relative">
                    <User className="h-4 w-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="fullName"
                      required
                      className="cn-input pl-10 h-11 rounded-xl"
                      placeholder="Rajesh Kulkarni"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="cn-label" htmlFor="email">Email Address</label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="email"
                        type="email"
                        required
                        className="cn-input pl-10 h-11 rounded-xl"
                        placeholder="you@club.in"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="cn-label" htmlFor="phone">Mobile Number</label>
                    <div className="relative">
                      <Phone className="h-4 w-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="phone"
                        type="tel"
                        className="cn-input pl-10 h-11 rounded-xl"
                        placeholder="+919820012345"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {form.role === 'ORGANIZER' && (
                  <div>
                    <label className="cn-label" htmlFor="org">Club / Organization Name</label>
                    <div className="relative">
                      <Building2 className="h-4 w-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="org"
                        className="cn-input pl-10 h-11 rounded-xl"
                        placeholder="Deccan Cricket Association"
                        value={form.organizationName}
                        onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="cn-label" htmlFor="password">Password (min 8 characters)</label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      minLength={8}
                      required
                      className="cn-input pl-10 pr-10 h-11 rounded-xl"
                      placeholder="Create a strong password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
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
                  Create Free Account <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-6 pt-5 border-t border-cream-border/70 text-center">
                <p className="text-sm font-medium text-charcoal-muted">
                  Already have an account?{' '}
                  <Link href="/login" className="font-bold text-crimson hover:underline">
                    Sign in
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
