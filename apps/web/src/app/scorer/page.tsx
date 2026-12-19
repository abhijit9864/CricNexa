'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarDays, Download, FileText, Radio } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { AlertBanner, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';
import { downloadMatchReport } from '@/lib/match-report';
import { formatDateTime, oversFromBalls } from '@/lib/utils';

interface AssignedMatch {
  id: string;
  roundName?: string | null;
  venue: string;
  scheduledAt: string;
  oversPerInnings: number;
  status: string;
  resultText?: string | null;
  tournament: { name: string };
  teamA: { name: string; shortName: string };
  teamB: { name: string; shortName: string };
  innings: Array<{ totalRuns: number; totalWickets: number; legalBalls: number }>;
}

export default function ScorerDashboardPage() {
  const [matches, setMatches] = useState<AssignedMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AssignedMatch[]>('/scorers/my-matches')
      .then((res) => setMatches(res.data ?? []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load assigned matches.'))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (matchId: string) => {
    setError(null);
    setDownloadingId(matchId);
    try {
      await downloadMatchReport(matchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download report.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <DashboardShell
      title="My Assigned Matches"
      subtitle="Select an active match to score ball-by-ball, or download the report for completed matches."
    >
      {error && <div className="mb-4"><AlertBanner tone="error" message={error} /></div>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => <div key={i} className="h-36 rounded-2xl bg-cream-sand/70 animate-pulse" />)}
        </div>
      ) : matches.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No matches assigned yet"
          description="Ask your Tournament Organizer to assign a match to your scorer account. Once assigned, it will appear right here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {matches.map((m) => {
            const inn = m.innings[m.innings.length - 1];
            const isCompleted = m.status === 'COMPLETED';
            return (
              <Card key={m.id} className="p-5 hover:border-crimson hover:shadow-elevated transition-all h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-charcoal-muted truncate">{m.tournament.name}</span>
                    <Badge variant={m.status === 'LIVE' ? 'live' : 'default'}>
                      {m.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <h3 className="text-lg font-extrabold text-burgundy">
                    {m.teamA.name} <span className="text-rose font-normal">vs</span> {m.teamB.name}
                  </h3>
                  <p className="text-xs text-charcoal-muted mt-1">
                    {m.roundName || 'Match'} · {m.oversPerInnings} ov · {m.venue}
                  </p>
                  <p className="text-[11px] text-charcoal-light mt-0.5">{formatDateTime(m.scheduledAt)}</p>
                  {inn && (
                    <p className="font-display text-2xl font-extrabold text-crimson mt-3">
                      {inn.totalRuns}/{inn.totalWickets}{' '}
                      <span className="text-xs font-sans font-bold text-charcoal-muted">
                        ({oversFromBalls(inn.legalBalls)} ov)
                      </span>
                    </p>
                  )}
                  {m.resultText && <p className="text-xs font-bold text-burgundy mt-2">{m.resultText}</p>}
                </div>

                <div className="mt-5 pt-3 border-t border-cream-border flex items-center justify-between gap-2 flex-wrap">
                  {isCompleted ? (
                    <>
                      <Link href={`/live/${m.id}`}>
                        <Button size="sm" variant="outline">
                          <FileText className="h-3.5 w-3.5" /> Final Scorecard
                        </Button>
                      </Link>
                      <Button size="sm" loading={downloadingId === m.id} onClick={() => handleDownload(m.id)}>
                        <Download className="h-3.5 w-3.5" /> Download Report
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-bold text-charcoal-muted">Ready to score</span>
                      <Link href={`/scoring/${m.id}`}>
                        <Button size="sm" variant="primary">
                          <Radio className="h-3.5 w-3.5" /> Score Match <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
