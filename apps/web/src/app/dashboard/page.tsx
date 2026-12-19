'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, CalendarDays, CreditCard, Plus, Radio, Trophy, Tv, UserCheck, Users, Video } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState, StatCard } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { formatDateTime, oversFromBalls } from '@/lib/utils';

interface DashboardPayload {
  metrics: {
    totalTournaments: number;
    activeTournaments: number;
    totalTeams: number;
    totalPlayers: number;
    upcomingMatchesCount: number;
    liveMatchesCount: number;
  };
  subscription: {
    plan: { code: string; name: string; maxActiveTournaments: number | null; maxTeamsPerTournament: number | null; maxSimultaneousCameras: number };
    usage: { activeTournaments: number; totalTeams: number; totalPlayers: number };
  };
  upcomingMatches: Array<{
    id: string;
    venue: string;
    scheduledAt: string;
    teamA: { name: string };
    teamB: { name: string };
    tournament: { name: string };
  }>;
  liveMatches: Array<{
    id: string;
    venue: string;
    teamA: { name: string; shortName: string };
    teamB: { name: string; shortName: string };
    tournament: { name: string };
    innings: Array<{ totalRuns: number; totalWickets: number; legalBalls: number }>;
  }>;
  recentActivity: Array<{ id: string; action: string; entityType: string; createdAt: string }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<DashboardPayload>('/users/dashboard')
      .then((res) => setData(res.data ?? null))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell
      title="Organizer Overview"
      subtitle="Live tournament metrics, fixtures, subscription usage, and matchday actions."
      actions={
        <Link href="/tournaments">
          <Button size="sm">
            <Plus className="h-4 w-4" /> New Tournament
          </Button>
        </Link>
      }
    >
      {error && <div className="mb-6"><AlertBanner tone="error" message={error} /></div>}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-cream-sand/70 animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Metric Widgets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              accent
              label="Live Matches"
              value={data.metrics.liveMatchesCount}
              sublabel="Real-time WebSocket active"
              icon={<Radio className="h-5 w-5" />}
            />
            <StatCard
              label="Tournaments"
              value={data.metrics.totalTournaments}
              sublabel={`${data.metrics.activeTournaments} active right now`}
              icon={<Trophy className="h-5 w-5" />}
            />
            <StatCard
              label="Teams"
              value={data.metrics.totalTeams}
              sublabel="Registered clubs & squads"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Players"
              value={data.metrics.totalPlayers}
              sublabel="Across platform rosters"
              icon={<UserCheck className="h-5 w-5" />}
            />
          </div>

          {/* Subscription Status Strip */}
          <Card className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-cream-card">
            <div className="flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-burgundy text-cream flex items-center justify-center shrink-0">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-burgundy">Current Plan: {data.subscription.plan.name}</p>
                  <Badge variant="burgundy">{data.subscription.plan.code}</Badge>
                </div>
                <p className="text-xs text-charcoal-muted mt-1">
                  Active Tournaments: {data.subscription.usage.activeTournaments} /{' '}
                  {data.subscription.plan.maxActiveTournaments ?? 'Unlimited'} · Max Teams/Tournament:{' '}
                  {data.subscription.plan.maxTeamsPerTournament ?? 'Unlimited'} · Cameras:{' '}
                  {data.subscription.plan.maxSimultaneousCameras}
                </p>
              </div>
            </div>
            <Link href="/subscriptions">
              <Button variant="outline" size="sm">Manage Plan</Button>
            </Link>
          </Card>

          {/* Live & Upcoming Columns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-burgundy flex items-center gap-2">
                  <Radio className="h-4 w-4 text-crimson" /> Live Matches
                </h2>
                <Link href="/matches" className="text-xs font-semibold text-crimson hover:underline">View all</Link>
              </div>
              {data.liveMatches.length === 0 ? (
                <EmptyState
                  icon={<Radio className="h-5 w-5" />}
                  title="No live matches"
                  description="Start scoring any scheduled fixture to monitor it live here."
                  action={<Link href="/matches"><Button size="sm" variant="outline">Open Matches</Button></Link>}
                />
              ) : (
                <div className="space-y-3">
                  {data.liveMatches.map((m) => {
                    const inn = m.innings[m.innings.length - 1];
                    return (
                      <div key={m.id} className="rounded-xl border border-cream-border bg-cream-card p-4">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-semibold text-charcoal-muted">{m.tournament.name}</span>
                          <Badge variant="live">LIVE</Badge>
                        </div>
                        <p className="font-bold text-burgundy">{m.teamA.name} vs {m.teamB.name}</p>
                        {inn && (
                          <p className="font-display text-lg font-bold text-crimson mt-1">
                            {inn.totalRuns}/{inn.totalWickets}{' '}
                            <span className="text-xs font-sans font-semibold text-charcoal-muted">
                              ({oversFromBalls(inn.legalBalls)} ov)
                            </span>
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Link href={`/scoring/${m.id}`}><Button size="sm">Score Desk</Button></Link>
                          <Link href={`/live/${m.id}`}><Button size="sm" variant="outline">Public Link</Button></Link>
                          <Link href={`/scoreboard/${m.id}`}><Button size="sm" variant="outline"><Tv className="h-3.5 w-3.5" /> TV</Button></Link>
                          <Link href={`/camera/${m.id}`}><Button size="sm" variant="outline"><Video className="h-3.5 w-3.5" /> Studio</Button></Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-burgundy flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-crimson" /> Upcoming Matches
                </h2>
                <Link href="/matches" className="text-xs font-semibold text-crimson hover:underline">Manage</Link>
              </div>
              {data.upcomingMatches.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays className="h-5 w-5" />}
                  title="No upcoming fixtures"
                  description="Generate fixtures inside a tournament or schedule a match manually."
                />
              ) : (
                <div className="space-y-3">
                  {data.upcomingMatches.map((m) => (
                    <div key={m.id} className="rounded-xl border border-cream-border bg-white p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-burgundy truncate">{m.teamA.name} vs {m.teamB.name}</p>
                        <p className="text-xs text-charcoal-muted truncate">{m.tournament.name} · {m.venue}</p>
                        <p className="text-[11px] text-charcoal-light mt-0.5">{formatDateTime(m.scheduledAt)}</p>
                      </div>
                      <Link href={`/scoring/${m.id}`} className="shrink-0">
                        <Button size="sm" variant="outline">Start</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Recent Activity */}
          <Card className="p-5">
            <h2 className="text-base font-bold text-burgundy flex items-center gap-2 mb-4">
              <Activity className="h-4 w-4 text-crimson" /> Recent Activity
            </h2>
            {data.recentActivity.length === 0 ? (
              <p className="text-sm text-charcoal-muted">No recent audit events recorded yet.</p>
            ) : (
              <div className="divide-y divide-cream-border">
                {data.recentActivity.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <span className="font-semibold text-burgundy">{item.action.replaceAll('_', ' ')}</span>
                      <span className="text-xs text-charcoal-light ml-2">({item.entityType})</span>
                    </div>
                    <span className="text-xs text-charcoal-light shrink-0">{formatDateTime(item.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </DashboardShell>
  );
}
