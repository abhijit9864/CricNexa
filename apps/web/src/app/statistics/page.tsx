'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { Card, EmptyState } from '@/components/ui/primitives';
import { apiFetch } from '@/lib/api';

interface PlayerStat {
  id: string;
  fullName: string;
  teams: Array<{ shortName: string }>;
  stats: { runs: number; strikeRate: number; fours: number; sixes: number; wickets: number; economy: number };
}

export default function StatisticsPage() {
  const [players, setPlayers] = useState<PlayerStat[]>([]);

  useEffect(() => {
    apiFetch<PlayerStat[]>('/players').then((r) => setPlayers(r.data ?? [])).catch(() => {});
  }, []);

  const topBatters = [...players].sort((a, b) => b.stats.runs - a.stats.runs).slice(0, 10);
  const topBowlers = [...players].sort((a, b) => b.stats.wickets - a.stats.wickets).slice(0, 10);

  return (
    <DashboardShell title="Statistics & Analytics" subtitle="Batting and bowling leaderboards aggregated from live delivery ledgers.">
      {players.length === 0 ? (
        <EmptyState icon={<BarChart3 className="h-6 w-6" />} title="No statistics available yet" description="Record live match deliveries to populate batting and bowling leaderboards." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-burgundy mb-4">Top Run Scorers</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                  <th className="py-2 text-left">Batter</th>
                  <th className="py-2 text-right">Runs</th>
                  <th className="py-2 text-right">4s/6s</th>
                  <th className="py-2 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-border/60">
                {topBatters.map((p, i) => (
                  <tr key={p.id}>
                    <td className="py-2.5 font-bold text-burgundy">{i + 1}. {p.fullName}</td>
                    <td className="py-2.5 text-right font-bold text-crimson">{p.stats.runs}</td>
                    <td className="py-2.5 text-right text-xs">{p.stats.fours}/{p.stats.sixes}</td>
                    <td className="py-2.5 text-right text-xs">{p.stats.strikeRate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card className="p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-burgundy mb-4">Top Wicket Takers</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-cream-border text-xs uppercase text-charcoal-light">
                  <th className="py-2 text-left">Bowler</th>
                  <th className="py-2 text-right">Wkts</th>
                  <th className="py-2 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-border/60">
                {topBowlers.map((p, i) => (
                  <tr key={p.id}>
                    <td className="py-2.5 font-bold text-burgundy">{i + 1}. {p.fullName}</td>
                    <td className="py-2.5 text-right font-bold text-crimson">{p.stats.wickets}</td>
                    <td className="py-2.5 text-right text-xs">{p.stats.economy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
