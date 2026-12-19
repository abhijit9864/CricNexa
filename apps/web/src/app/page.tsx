'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  Database,
  Globe,
  Lock,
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
import { HeroAnimatedPreview } from '@/components/home/HeroAnimatedPreview';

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
    role: 'Sports Broadcaster · Jaipur',
    quote:
      'Managing camera angles separately from scoring always slowed down grassroots streams. Having Pro and Premium studio permissions built right in is a game changer.',
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicNavbar />

      <main className="flex-1 bg-white">
        {/* HERO SECTION — Dedicated Centered Opening Screen */}
        <section className="relative overflow-hidden bg-white text-charcoal border-b border-cream-border/60 min-h-[calc(100vh-5rem)] flex items-center justify-center">
          <div className="relative mx-auto max-w-5xl w-full px-4 sm:px-6 lg:px-8 py-12 lg:py-16 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose bg-white px-4 py-1.5 shadow-sm mb-6">
              <span className="h-2 w-2 rounded-full bg-crimson animate-pulse-dot" />
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-burgundy">
                Score Live · Manage Smarter · Stream Anywhere
              </span>
            </div>
            <h1 className="text-4xl sm:text-6xl lg:text-[4.25rem] font-display font-extrabold leading-[1.06] tracking-[-0.03em] text-burgundy">
              Every Match. Every Ground.{' '}
              <span className="text-crimson block sm:inline">One Platform.</span>
            </h1>
            <p className="mt-6 text-base sm:text-xl font-medium text-charcoal-muted max-w-2xl mx-auto leading-relaxed">
              Manage cricket tournaments, score every ball and broadcast matches with CricNexa.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/register">
                <Button variant="primary" size="lg">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/matches">
                <Button variant="outline" size="lg">
                  Explore Live Matches
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* PRESENTATION ANIMATION SECTION */}
        <section id="preview" className="bg-white border-b border-cream-border/60 py-14 lg:py-16">
          <div className="mx-auto max-w-6xl w-full px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <p className="text-xs font-bold uppercase tracking-widest text-crimson">Platform Preview</p>
              <h2 className="text-3xl font-display font-extrabold text-burgundy mt-1">
                Everything You Need on Matchday
              </h2>
              <p className="text-sm text-charcoal-muted mt-2">
                Explore live scoring, full-screen TV boards, automatic NRR tables, and multi-camera broadcasting.
              </p>
            </div>
            <HeroAnimatedPreview />
          </div>
        </section>

        {/* SUPPORTED FORMATS & STRUCTURES STRIP */}
        <section className="bg-white border-b border-cream-border/60 py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-crimson">Formats Supported</p>
                <h2 className="text-xl sm:text-2xl font-display font-extrabold text-burgundy mt-1">
                  Run any tournament format with no fixed team limit
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {['T10', 'T20', '30 Overs', '40 Overs', '50 Overs', 'Custom Overs', 'League', 'Knockout', 'League + Knockout'].map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-cream-border bg-white px-4 py-1.5 text-xs font-bold text-burgundy shadow-sm"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* BUILT FOR EVERY ROLE */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 bg-white">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-crimson">One Connected Ecosystem</p>
            <h2 className="text-3xl font-display font-extrabold text-burgundy mt-1">
              Purpose-built for everyone around the ground
            </h2>
            <p className="text-sm text-charcoal-muted mt-2">
              Separate management and public display experiences powered by the same real-time database.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Trophy,
                role: 'Tournament Organizers',
                points: ['Complete tournament CRUD', 'Team registrations & seeding', 'Auto fixture generation', 'Points table with NRR'],
              },
              {
                icon: Radio,
                role: 'Match Scorers',
                points: ['Fast mobile & laptop keypad', 'Extras, penalties & retired hurt', 'Automatic strike rotation', 'Safe undo with audit history'],
              },
              {
                icon: Video,
                role: 'Broadcasters & Clubs',
                points: ['WebRTC mobile camera studio', 'RTMP encoder ingest keys', 'Multi-camera angle switching', 'Recording-ready architecture'],
              },
              {
                icon: BarChart3,
                role: 'Players & Spectators',
                points: ['Free public live match URLs', 'Ball-by-ball commentary feed', 'Batting & bowling scorecards', 'Full-screen HDMI TV boards'],
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.role} className="cn-card p-6 hover:border-rose hover:shadow-elevated transition-all">
                  <div className="h-10 w-10 rounded-xl bg-burgundy text-white flex items-center justify-center mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-burgundy mb-3">{card.role}</h3>
                  <ul className="space-y-2">
                    {card.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs text-charcoal-muted">
                        <Check className="h-3.5 w-3.5 text-crimson shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* HOW CRICNEXA WORKS */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-11 lg:py-14 bg-white">
          <div className="text-center max-w-2xl mx-auto mb-8">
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
              <div key={item.step} className="cn-card p-6 relative hover:shadow-elevated transition-shadow">
                <span className="font-display text-3xl font-bold text-rose">{item.step}</span>
                <h3 className="text-base font-bold text-burgundy mt-3">{item.title}</h3>
                <p className="text-sm text-charcoal-muted mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CORE MODULES */}
        <section id="features" className="bg-white border-y border-cream-border/60 py-11 lg:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8">
              <Badge variant="burgundy" className="mb-3">CORE MODULES</Badge>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-burgundy">
                Built for serious cricket organizers &amp; scorers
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
                  <div key={feat.title} className="cn-card p-6 hover:border-rose hover:shadow-elevated transition-all">
                    <div className="h-10 w-10 rounded-xl bg-burgundy text-white flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold text-burgundy">{feat.title}</h3>
                    <p className="text-sm text-charcoal-muted mt-2 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CAMERA STREAMING FEATURES */}
        <section id="streaming" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-11 lg:py-14 bg-white">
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
                      <div className="h-9 w-9 rounded-xl bg-crimson/10 text-crimson flex items-center justify-center shrink-0">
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
              <div className="cn-card p-6 sm:p-8 bg-white">
                <h3 className="text-base font-bold text-burgundy mb-4">Streaming Access by Plan</h3>
                <div className="space-y-3">
                  <div className="rounded-xl border border-cream-border/80 bg-white p-4 flex items-center justify-between">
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
                  <div className="rounded-xl border border-burgundy bg-burgundy text-white p-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white">Premium (₹499/mo)</p>
                      <p className="text-xs text-white/80">Multi-camera, angle switching, HD &amp; replays</p>
                    </div>
                    <Badge variant="rose">Multi-Cam</Badge>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECURITY, RELIABILITY & ARCHITECTURE */}
        <section className="bg-white border-b border-cream-border/60 py-12 lg:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-bold uppercase tracking-widest text-crimson">Production Architecture</p>
                <h2 className="text-3xl font-display font-extrabold text-burgundy mt-1">
                  Engineered for accuracy, security &amp; matchday trust
                </h2>
                <p className="text-sm text-charcoal-muted mt-3 leading-relaxed">
                  Unlike spreadsheet trackers or fragile client-only score apps, CricNexa calculates every rule on the backend inside database transactions and enforces quotas and permissions server-side.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    icon: Database,
                    title: 'Immutable Delivery Ledger',
                    desc: 'Every ball is saved in PostgreSQL so undo, edit, and recalculations never corrupt totals or strike rotation.',
                  },
                  {
                    icon: Lock,
                    title: 'RBAC & Encrypted Credentials',
                    desc: 'Super Admin, Organizer, Scorer & Viewer roles with JWT refresh rotation and AES-256-GCM encrypted RTMP stream keys.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Verified Razorpay Billing',
                    desc: 'Server-side HMAC-SHA256 signature verification, webhook reconciliation, and GST-ready INR invoices. No card data stored.',
                  },
                  {
                    icon: Zap,
                    title: 'Real-Time Socket.IO Sync',
                    desc: 'Instant score pushes from the scoring desk to unlimited free public live pages and TV scoreboards simultaneously.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="cn-card p-5">
                      <div className="h-9 w-9 rounded-xl bg-crimson/10 text-crimson flex items-center justify-center mb-3">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-bold text-burgundy">{item.title}</h3>
                      <p className="text-xs text-charcoal-muted mt-1.5 leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SUBSCRIPTION PLANS */}
        <section id="pricing" className="bg-white border-y border-cream-border/60 py-11 lg:py-14">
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
                    billingCycle === 'MONTHLY' ? 'bg-burgundy text-white' : 'text-charcoal-muted'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setBillingCycle('ANNUAL')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                    billingCycle === 'ANNUAL' ? 'bg-burgundy text-white' : 'text-charcoal-muted'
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
                    className={`rounded-2xl p-7 border flex flex-col justify-between transition-shadow hover:shadow-elevated ${
                      plan.highlighted
                        ? 'bg-white text-charcoal border-2 border-crimson shadow-elevated'
                        : 'bg-white text-charcoal border-cream-border/90 shadow-card'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold text-burgundy">{plan.name}</h3>
                        {plan.highlighted && <Badge variant="live">Popular</Badge>}
                      </div>
                      <p className="text-xs mt-1.5 text-charcoal-muted">{plan.tagline}</p>
                      <div className="mt-5 flex items-baseline gap-1">
                        <span className="text-4xl font-display font-bold text-burgundy">
                          {formatInr(price)}
                        </span>
                        <span className="text-xs text-charcoal-light">
                          /{billingCycle === 'ANNUAL' ? 'year' : 'month'}
                        </span>
                      </div>
                      <ul className="mt-6 space-y-2.5">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-2.5 text-sm">
                            <Check className="h-4 w-4 shrink-0 mt-0.5 text-crimson" />
                            <span className="text-charcoal-muted">{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link href={`/subscriptions?plan=${plan.code}&cycle=${billingCycle}`} className="mt-7 block">
                      <Button variant={plan.highlighted ? 'primary' : 'secondary'} className="w-full">
                        {plan.monthlyPriceInr === 0 ? 'Start Free' : `Choose ${plan.name}`}
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* TESTIMONIALS (clearly marked sample content) */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-11 lg:py-14 bg-white">
          <div className="text-center max-w-xl mx-auto mb-8">
            <Badge variant="muted" className="mb-2">Sample Content</Badge>
            <h2 className="text-3xl font-display font-bold text-burgundy">Built for Cricket Communities</h2>
            <p className="text-xs text-charcoal-light mt-2">
              Illustrative sample testimonials demonstrating organizer feedback layouts prior to production launch.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sampleTestimonials.map((t) => (
              <Card key={t.name} className="p-6">
                <p className="text-sm text-charcoal-muted leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                <div className="mt-5 pt-4 border-t border-cream-border/70">
                  <p className="text-sm font-bold text-burgundy">{t.name}</p>
                  <p className="text-xs text-charcoal-light">{t.role} · Sample</p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* FAQ SECTION */}
        <section id="faq" className="bg-white border-t border-cream-border/60 py-11 lg:py-14">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-7">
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

      {/* FINAL CALL TO ACTION BANNER */}
      <section className="bg-white py-12 lg:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-burgundy text-white px-6 py-12 sm:px-12 text-center shadow-elevated">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose mb-3">
              Start in Minutes
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold text-white max-w-2xl mx-auto">
              Ready to run your next cricket tournament on CricNexa?
            </h2>
            <p className="text-sm sm:text-base text-white/80 max-w-xl mx-auto mt-3">
              Launch free with live ball-by-ball scoring and public TV scoreboards. Upgrade to Pro or Premium whenever you are ready to stream.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/register">
                <Button variant="cream" size="lg">
                  Create Free Account <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/#pricing">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-rose/50 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  Compare Plans
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <PublicFooter />
    </div>
  );
}
