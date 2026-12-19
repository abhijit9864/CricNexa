'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Globe,
  MonitorPlay,
  Radio,
  ShieldCheck,
  Smartphone,
  Trophy,
  Tv,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import { DEFAULT_PLANS, formatInr } from '@cricnexa/shared';
import { PublicFooter, PublicNavbar } from '@/components/layout/PublicChrome';
import { Badge, Button, Card } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDate, oversFromBalls } from '@/lib/utils';

interface PublicMatch {
  id: string;
  status: string;
  venue: string;
  format: string;
  oversPerInnings: number;
  isDemo?: boolean;
  tournament: { id: string; name: string; location: string; isDemo?: boolean };
  teamA: { name: string; shortName: string };
  teamB: { name: string; shortName: string };
  innings: Array<{ battingTeamId: string; totalRuns: number; totalWickets: number; legalBalls: number; inningsNumber: number }>;
}

interface PublicTournament {
  id: string;
  name: string;
  location: string;
  city?: string | null;
  format: string;
  oversPerInnings: number;
  startDate: string;
  endDate: string;
  registrationStatus: string;
  isDemo?: boolean;
  _count?: { registrations: number; matches: number };
}

const faqs = [
  {
    q: 'Do spectators need a paid account to watch live scores?',
    a: 'No. Every public CricNexa match URL (/live/[matchId]) and full-screen TV scoreboard (/scoreboard/[matchId]) is completely free for players, families, and spectators to open without signing up.',
  },
  {
    q: 'What cricket tournament formats are supported?',
    a: 'CricNexa supports T10, T20, 30 overs, 40 overs, 50 overs, and custom over limits across League, Knockout, and League + Knockout structures.',
  },
  {
    q: 'How does live camera streaming work on Free, Pro, and Premium?',
    a: 'Free plans focus on scoring & public display with no camera connection. Pro supports 1 simultaneous camera stream via mobile browser (WebRTC) or encoder (RTMP). Premium unlocks multi-camera angle switching, HD streaming where supported, recordings, and highlights.',
  },
  {
    q: 'Are scores recalculated safely if a scorer makes a mistake?',
    a: 'Yes. Every delivery is stored as an immutable ledger event on the PostgreSQL backend. Undoing or correcting a ball deterministically recomputes runs, overs, strike rotation, partnerships, batting/bowling figures, and fall of wickets with a full audit log.',
  },
  {
    q: 'How are Indian payments handled?',
    a: 'Subscriptions integrate with Razorpay with server-side HMAC-SHA256 signature verification, webhook handling, and GST-ready INR invoices. Card details are never stored on CricNexa servers.',
  },
];

const sampleTestimonials = [
  {
    name: 'Mahesh Sawant',
    role: 'Tournament Secretary · Pune',
    quote:
      'Running a 16-team weekend T20 cup used to mean messy WhatsApp score updates. CricNexa put our TV scoreboard and live links on one screen in minutes.',
  },
  {
    name: 'Priya Nair',
    role: 'Academy Operations Lead · Bengaluru',
    quote:
      'Our scorers picked up the ball-by-ball console after one practice match. Undo corrections and automatic NRR tables save us hours every Sunday night.',
  },
  {
    name: 'Rakesh Sharma',
    role: 'Local Sports Broadcaster · Jaipur',
    quote:
      'Managing camera angles separately from scoring always slowed down grassroots streams. Having Pro and Premium studio permissions built right in is a game changer.',
  },
];

export default function HomePage() {
  const [matches, setMatches] = useState<PublicMatch[]>([]);
  const [tournaments, setTournaments] = useState<PublicTournament[]>([]);
  const [apiReachable, setApiReachable] = useState<boolean>(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');

  useEffect(() => {
    Promise.all([
      apiFetch<PublicMatch[]>('/matches/public'),
      apiFetch<{ items: PublicTournament[] }>('/tournaments/public?limit=6'),
    ])
      .then(([mRes, tRes]) => {
        setMatches(mRes.data ?? []);
        setTournaments(tRes.data?.items ?? []);
        setApiReachable(true);
      })
      .catch(() => {
        setApiReachable(false);
      });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <PublicNavbar />

      <main className="flex-1">
        {/* 2. HERO SECTION */}
        <section className="relative overflow-hidden bg-burgundy text-cream">
          <div
            className="absolute inset-0 opacity-[0.07] pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, #D9A6A0 0, transparent 40%), radial-gradient(circle at 80% 70%, #8F2635 0, transparent 45%)',
            }}
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-7">
                <Badge variant="rose" className="mb-6">
                  India-First Local Cricket SaaS Platform
                </Badge>
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold leading-[1.06] text-cream">
                  Every Match. Every Ground.{' '}
                  <span className="text-rose">One Platform.</span>
                </h1>
                <p className="mt-6 text-lg text-cream/80 max-w-2xl leading-relaxed">
                  Manage local cricket tournaments, score every ball and broadcast matches with CricNexa.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link href="/register">
                    <Button variant="cream" size="lg">
                      Get Started <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="#live-matches">
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-rose/40 bg-transparent text-cream hover:bg-cream/10 hover:text-cream"
                    >
                      Explore Live Matches
                    </Button>
                  </Link>
                </div>
                <div className="mt-10 grid grid-cols-3 gap-6 max-w-lg border-t border-cream/15 pt-6">
                  <div>
                    <p className="font-display text-2xl font-bold text-rose">T10–50+</p>
                    <p className="text-xs text-cream/70 mt-0.5">Custom over formats</p>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-rose">Real-time</p>
                    <p className="text-xs text-cream/70 mt-0.5">WebSocket live engine</p>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-rose">Multi-Cam</p>
                    <p className="text-xs text-cream/70 mt-0.5">WebRTC &amp; RTMP studio</p>
                  </div>
                </div>
              </div>

              {/* Clean Product Architecture Showcase Card */}
              <div className="lg:col-span-5">
                <div className="rounded-3xl border border-rose/25 bg-burgundy-deep/90 p-6 shadow-elevated">
                  <div className="flex items-center justify-between pb-4 border-b border-cream/10">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-rose">
                        Platform Preview
                      </p>
                      <p className="text-sm font-bold text-cream mt-0.5">Unified Broadcast &amp; Scoring Stack</p>
                    </div>
                    <Badge variant="rose">LIVE READY</Badge>
                  </div>
                  <div className="mt-5 space-y-3">
                    {[
                      { icon: Trophy, label: 'Organizer Console', desc: 'Tournaments, squads, fixtures & NRR tables' },
                      { icon: Radio, label: 'Ball-by-Ball Engine', desc: 'Ledger-backed scoring, undo & commentary' },
                      { icon: Tv, label: 'TV Scoreboard Mode', desc: 'Full-screen HDMI & stadium display layouts' },
                      { icon: Video, label: 'Camera Studio', desc: 'Plan-gated WebRTC mobile & RTMP encoders' },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.label}
                          className="flex items-start gap-3.5 rounded-2xl bg-cream/5 border border-cream/10 p-3.5"
                        >
                          <div className="h-9 w-9 rounded-xl bg-crimson text-cream flex items-center justify-center shrink-0">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-cream">{item.label}</p>
                            <p className="text-xs text-cream/70 mt-0.5">{item.desc}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. LIVE MATCHES PREVIEW */}
        <section id="live-matches" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <Badge variant="live" className="mb-2">MATCH CENTRE</Badge>
              <h2 className="text-3xl font-display font-bold text-burgundy">Live &amp; Recent Matches</h2>
              <p className="text-sm text-charcoal-muted mt-1">
                Public scores are always free to view — powered by CricNexa&apos;s real-time WebSocket feed.
              </p>
            </div>
            <Link href="/matches">
              <Button variant="outline" size="sm">
                Manage Matches <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {matches.length === 0 ? (
            <div className="cn-surface p-10 text-center">
              <Radio className="h-8 w-8 text-crimson mx-auto mb-3" />
              <h3 className="text-base font-bold text-burgundy">
                {apiReachable ? 'No public matches live right now' : 'Backend API is not connected yet'}
              </h3>
              <p className="text-sm text-charcoal-muted mt-1 max-w-md mx-auto">
                {apiReachable
                  ? 'Start a tournament and launch live scoring from your organizer dashboard to appear here.'
                  : 'Start PostgreSQL, run the Prisma seed script, and boot the NestJS API on port 3001 to display real database matches. We never display fabricated live scores.'}
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <Link href="/register">
                  <Button size="sm">Create Tournament</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {matches.map((match) => {
                const inn = match.innings[match.innings.length - 1];
                return (
                  <Card key={match.id} className="p-5 flex flex-col justify-between hover:shadow-elevated transition-shadow">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-xs font-semibold text-charcoal-muted truncate">
                          {match.tournament.name}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {match.isDemo && <Badge variant="muted">DEMO</Badge>}
                          <Badge variant={match.status === 'LIVE' ? 'live' : 'default'}>
                            {match.status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>
                      <div className="space-y-2.5 my-4">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-burgundy">{match.teamA.name}</span>
                          <span className="text-xs font-semibold text-charcoal-light">{match.teamA.shortName}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-burgundy">{match.teamB.name}</span>
                          <span className="text-xs font-semibold text-charcoal-light">{match.teamB.shortName}</span>
                        </div>
                      </div>
                      {inn ? (
                        <div className="rounded-xl bg-cream-card border border-cream-border px-3.5 py-2.5 flex items-baseline justify-between">
                          <span className="font-display text-2xl font-bold text-crimson">
                            {inn.totalRuns}/{inn.totalWickets}
                          </span>
                          <span className="text-xs font-semibold text-charcoal-muted">
                            {oversFromBalls(inn.legalBalls)} / {match.oversPerInnings} ov
                          </span>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-cream-card border border-cream-border px-3.5 py-2.5 text-xs text-charcoal-muted">
                          {match.format} · {match.venue}
                        </div>
                      )}
                    </div>
                    <div className="mt-4 pt-3 border-t border-cream-border flex items-center gap-2">
                      <Link href={`/live/${match.id}`} className="flex-1">
                        <Button variant="primary" size="sm" className="w-full">
                          Live Score
                        </Button>
                      </Link>
                      <Link href={`/scoreboard/${match.id}`}>
                        <Button variant="outline" size="sm" title="Full-Screen TV Scoreboard">
                          <Tv className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. TOURNAMENT DISCOVERY */}
        <section id="tournaments" className="bg-cream-sand/50 border-y border-cream-border py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-crimson">Discover</p>
                <h2 className="text-3xl font-display font-bold text-burgundy mt-1">Featured Local Tournaments</h2>
              </div>
              <Link href="/register">
                <Button variant="secondary" size="sm">Host Your Tournament</Button>
              </Link>
            </div>
            {tournaments.length === 0 ? (
              <div className="cn-card p-8 text-center">
                <Trophy className="h-8 w-8 text-burgundy mx-auto mb-2" />
                <p className="text-sm font-semibold text-burgundy">No public tournaments listed yet</p>
                <p className="text-xs text-charcoal-muted mt-1">
                  Create your first T10, T20, 30/40/50-over, or custom format tournament once the API and database are running.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {tournaments.map((t) => (
                  <Card key={t.id} className="p-5 hover:shadow-elevated transition-shadow">
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant="burgundy">{t.format === 'CUSTOM' ? `${t.oversPerInnings} OV` : t.format}</Badge>
                      {t.isDemo && <Badge variant="muted">DEMO</Badge>}
                    </div>
                    <h3 className="text-lg font-bold text-burgundy mt-3">{t.name}</h3>
                    <p className="text-xs text-charcoal-muted mt-1">{t.location}</p>
                    <p className="text-xs text-charcoal-light mt-2">
                      {formatDate(t.startDate)} – {formatDate(t.endDate)}
                    </p>
                    <div className="mt-4 pt-3 border-t border-cream-border flex items-center justify-between text-xs">
                      <span className="font-semibold text-charcoal-muted">
                        {t._count?.registrations ?? 0} teams · {t._count?.matches ?? 0} matches
                      </span>
                      <Link href={`/tournaments/${t.id}`} className="font-bold text-crimson hover:underline">
                        View →
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 5. HOW CRICNEXA WORKS */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-crimson">Workflow</p>
            <h2 className="text-3xl font-display font-bold text-burgundy mt-1">How CricNexa Works</h2>
            <p className="text-sm text-charcoal-muted mt-2">
              From team registration to final presentation — designed for matchday speed.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { step: '01', title: 'Create Tournament', desc: 'Set format (T10–50 or custom overs), grounds, dates, visibility, and registration limits.' },
              { step: '02', title: 'Register Squads', desc: 'Add teams, captains, rosters, jersey numbers, and auto-generate league or knockout fixtures.' },
              { step: '03', title: 'Score Every Ball', desc: 'Record runs, extras, wickets, commentary, and safe undo corrections from mobile or laptop.' },
              { step: '04', title: 'Broadcast & Display', desc: 'Share free live match links, launch the TV scoreboard, and connect Pro/Premium cameras.' },
            ].map((item) => (
              <div key={item.step} className="cn-card p-6 relative">
                <span className="font-display text-3xl font-bold text-rose">{item.step}</span>
                <h3 className="text-base font-bold text-burgundy mt-3">{item.title}</h3>
                <p className="text-sm text-charcoal-muted mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6 & 7. TOURNAMENT MANAGEMENT + LIVE SCORING FEATURES */}
        <section id="features" className="bg-burgundy text-cream py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <Badge variant="rose" className="mb-3">CORE MODULES</Badge>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-cream">
                Built for serious local cricket organizers &amp; scorers
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { icon: Trophy, title: 'Tournament Management', desc: 'Full CRUD, league & knockout fixture generators, live points tables with NRR, and visibility controls.' },
                { icon: Users, title: 'Teams & Player Rosters', desc: 'Captains, vice-captains, playing roles, batting/bowling styles, jersey numbers, and duplicate prevention.' },
                { icon: Zap, title: 'Deterministic Scoring Engine', desc: 'Runs, wides, no-balls, byes, leg-byes, penalties, retired hurt, strike rotation, and full undo audit trail.' },
                { icon: Globe, title: 'Public Live Match Display', desc: 'Mobile-first public match pages with live scorecard, last 6 balls, partnerships, and ball-by-ball commentary.' },
                { icon: Tv, title: 'Full-Screen TV Scoreboard', desc: 'Distraction-free scoreboard optimized for smart TVs, HDMI laptops, projectors, and ground displays.' },
                { icon: ShieldCheck, title: 'Role-Based Access & Billing', desc: 'Super Admin, Organizer, Scorer & Viewer roles with Razorpay checkout and backend plan quota enforcement.' },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="rounded-2xl border border-cream/15 bg-cream/5 p-6">
                    <div className="h-10 w-10 rounded-xl bg-crimson text-cream flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold text-cream">{feat.title}</h3>
                    <p className="text-sm text-cream/75 mt-2 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8. CAMERA STREAMING FEATURES */}
        <section id="streaming" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-bold uppercase tracking-widest text-crimson">Camera Studio</p>
              <h2 className="text-3xl font-display font-bold text-burgundy mt-1">
                From smartphone pitches to multi-camera broadcasts
              </h2>
              <p className="text-sm text-charcoal-muted mt-3 leading-relaxed">
                CricNexa&apos;s Camera Studio separates video transport from the application server using a pluggable
                managed streaming provider architecture (LiveKit, Mux, or AWS IVS). Stream keys are AES-256-GCM encrypted
                at rest, and plan entitlements are enforced strictly on the backend.
              </p>
              <div className="mt-6 space-y-4">
                {[
                  { icon: Smartphone, title: 'Mobile Camera (WebRTC)', desc: 'Browser camera permissions, front/rear switching, mic selection, and real-time network preview.' },
                  { icon: MonitorPlay, title: 'Professional Encoder (RTMP)', desc: 'Provision secure RTMP ingest URLs and encrypted stream keys for OBS or hardware encoders.' },
                  { icon: Video, title: 'Multi-Camera Switching (Premium)', desc: 'Register multiple labeled angles, switch the primary feed live, and track stream health.' },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.title} className="flex items-start gap-3.5">
                      <div className="h-9 w-9 rounded-xl bg-burgundy-tint text-crimson flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-burgundy">{c.title}</p>
                        <p className="text-xs text-charcoal-muted mt-0.5">{c.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="cn-card p-6 sm:p-8 bg-cream-card">
                <h3 className="text-base font-bold text-burgundy mb-4">Streaming Access by Plan</h3>
                <div className="space-y-3">
                  <div className="rounded-xl border border-cream-border bg-white p-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-burgundy">Free</p>
                      <p className="text-xs text-charcoal-muted">Public live scores &amp; TV scoreboard</p>
                    </div>
                    <Badge variant="muted">No Cameras</Badge>
                  </div>
                  <div className="rounded-xl border border-rose bg-white p-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-burgundy">Pro (₹199/mo)</p>
                      <p className="text-xs text-charcoal-muted">Single-camera WebRTC or RTMP streaming</p>
                    </div>
                    <Badge variant="default">1 Camera</Badge>
                  </div>
                  <div className="rounded-xl border border-burgundy bg-burgundy text-cream p-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-cream">Premium (₹499/mo)</p>
                      <p className="text-xs text-cream/75">Multi-camera, angle switching, HD &amp; replays</p>
                    </div>
                    <Badge variant="rose">Multi-Cam</Badge>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 9. SUBSCRIPTION PLANS */}
        <section id="pricing" className="bg-cream-sand/50 border-y border-cream-border py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <p className="text-xs font-bold uppercase tracking-widest text-crimson">Pricing</p>
              <h2 className="text-3xl font-display font-bold text-burgundy mt-1">Simple, Transparent Plans for India</h2>
              <p className="text-sm text-charcoal-muted mt-2">
                All limits and prices are configurable through the Super Admin console.
              </p>
              <div className="inline-flex items-center rounded-full border border-cream-border bg-white p-1 mt-6">
                <button
                  onClick={() => setBillingCycle('MONTHLY')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                    billingCycle === 'MONTHLY' ? 'bg-burgundy text-cream' : 'text-charcoal-muted'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setBillingCycle('ANNUAL')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                    billingCycle === 'ANNUAL' ? 'bg-burgundy text-cream' : 'text-charcoal-muted'
                  }`}
                >
                  Annual (Save ~17%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {DEFAULT_PLANS.map((plan) => {
                const price = billingCycle === 'ANNUAL' ? plan.annualPriceInr : plan.monthlyPriceInr;
                return (
                  <div
                    key={plan.code}
                    className={`rounded-2xl p-7 border flex flex-col justify-between ${
                      plan.highlighted
                        ? 'bg-burgundy text-cream border-burgundy shadow-elevated'
                        : 'bg-white text-charcoal border-cream-border shadow-card'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className={`text-xl font-bold ${plan.highlighted ? 'text-cream' : 'text-burgundy'}`}>
                          {plan.name}
                        </h3>
                        {plan.highlighted && <Badge variant="rose">Popular</Badge>}
                      </div>
                      <p className={`text-xs mt-1.5 ${plan.highlighted ? 'text-cream/75' : 'text-charcoal-muted'}`}>
                        {plan.tagline}
                      </p>
                      <div className="mt-5 flex items-baseline gap-1">
                        <span className={`text-4xl font-display font-bold ${plan.highlighted ? 'text-cream' : 'text-burgundy'}`}>
                          {formatInr(price)}
                        </span>
                        <span className={`text-xs ${plan.highlighted ? 'text-cream/70' : 'text-charcoal-light'}`}>
                          /{billingCycle === 'ANNUAL' ? 'year' : 'month'}
                        </span>
                      </div>
                      <ul className="mt-6 space-y-2.5">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-2.5 text-sm">
                            <Check className={`h-4 w-4 shrink-0 mt-0.5 ${plan.highlighted ? 'text-rose' : 'text-crimson'}`} />
                            <span className={plan.highlighted ? 'text-cream/90' : 'text-charcoal-muted'}>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link href={`/subscriptions?plan=${plan.code}&cycle=${billingCycle}`} className="mt-7 block">
                      <Button variant={plan.highlighted ? 'cream' : 'primary'} className="w-full">
                        {plan.monthlyPriceInr === 0 ? 'Start Free' : `Choose ${plan.name}`}
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 10. TESTIMONIALS (clearly marked sample content) */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="text-center max-w-xl mx-auto mb-10">
            <Badge variant="muted" className="mb-2">Sample Content</Badge>
            <h2 className="text-3xl font-display font-bold text-burgundy">Built for Local Cricket Communities</h2>
            <p className="text-xs text-charcoal-light mt-2">
              Illustrative sample testimonials demonstrating organizer feedback layouts prior to production launch.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sampleTestimonials.map((t) => (
              <Card key={t.name} className="p-6">
                <p className="text-sm text-charcoal-muted leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                <div className="mt-5 pt-4 border-t border-cream-border">
                  <p className="text-sm font-bold text-burgundy">{t.name}</p>
                  <p className="text-xs text-charcoal-light">{t.role} · Sample</p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* 11. FAQ SECTION */}
        <section id="faq" className="bg-cream-card border-t border-cream-border py-16 lg:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-crimson">FAQ</p>
              <h2 className="text-3xl font-display font-bold text-burgundy mt-1">Frequently Asked Questions</h2>
            </div>
            <div className="space-y-3">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="cn-card overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between text-left gap-4"
                    >
                      <span className="text-sm font-bold text-burgundy">{item.q}</span>
                      <ChevronDown className={`h-4 w-4 text-crimson shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-charcoal-muted leading-relaxed border-t border-cream-border/60 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* 12. FOOTER */}
      <PublicFooter />
    </div>
  );
}
