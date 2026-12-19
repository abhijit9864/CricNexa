import { apiFetch } from '@/lib/api';
import { MatchSnapshot } from '@/components/scoring/types';

function esc(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates and downloads a clean, print-ready CricNexa Match Report (HTML)
 * containing full match summary, batting & bowling scorecards, extras,
 * fall of wickets, and ball-by-ball commentary.
 */
export async function downloadMatchReport(matchId: string): Promise<void> {
  const res = await apiFetch<MatchSnapshot>(`/scoring/${matchId}`);
  const snap = res.data;
  if (!snap) throw new Error('Unable to load match data for report.');

  const { match, innings, commentary } = snap;
  const dateStr = new Date(match.scheduledAt).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const inningsHtml = innings
    .map(
      (inn) => `
      <section class="card">
        <div class="inn-header">
          <h2>Innings ${inn.inningsNumber} — ${esc(inn.battingTeam.name)}</h2>
          <span class="score">${inn.totalRuns}/${inn.totalWickets} <small>(${esc(inn.overs)} / ${inn.oversLimit} ov · RR ${inn.runRate.toFixed(2)})</small></span>
        </div>

        <h3>Batting Scorecard</h3>
        <table>
          <thead>
            <tr>
              <th>Batter</th>
              <th>Dismissal</th>
              <th class="num">R</th>
              <th class="num">B</th>
              <th class="num">4s</th>
              <th class="num">6s</th>
              <th class="num">SR</th>
            </tr>
          </thead>
          <tbody>
            ${inn.batting
              .map(
                (b) => `
              <tr>
                <td><strong>${esc(b.playerName)}</strong></td>
                <td class="muted">${
                  b.isOut
                    ? esc(
                        `${b.wicketType.replace('_', ' ')}${b.dismissalBowlerName ? ` b ${b.dismissalBowlerName}` : ''}${b.dismissalFielderName ? ` (${b.dismissalFielderName})` : ''}`,
                      )
                    : b.isRetiredHurt
                      ? 'Retired Hurt'
                      : 'Not out'
                }</td>
                <td class="num"><strong>${b.runs}</strong></td>
                <td class="num">${b.balls}</td>
                <td class="num">${b.fours}</td>
                <td class="num">${b.sixes}</td>
                <td class="num">${b.strikeRate.toFixed(1)}</td>
              </tr>`,
              )
              .join('')}
          </tbody>
        </table>
        <p class="extras">
          <strong>Extras: ${inn.extrasTotal}</strong> (Wides: ${inn.wides}, No Balls: ${inn.noBalls}, Byes: ${inn.byes}, Leg Byes: ${inn.legByes}, Penalties: ${inn.penalties})
        </p>

        ${
          inn.fallOfWickets.length > 0
            ? `<p class="fow"><strong>Fall of Wickets:</strong> ${inn.fallOfWickets
                .map((f) => `${f.wicketNumber}-${f.runs} (${esc(f.dismissedPlayerName)}, ${esc(f.overs)} ov)`)
                .join(' · ')}</p>`
            : ''
        }

        <h3>Bowling Figures</h3>
        <table>
          <thead>
            <tr>
              <th>Bowler</th>
              <th class="num">O</th>
              <th class="num">M</th>
              <th class="num">R</th>
              <th class="num">W</th>
              <th class="num">WD</th>
              <th class="num">NB</th>
              <th class="num">Econ</th>
            </tr>
          </thead>
          <tbody>
            ${inn.bowling
              .map(
                (bw) => `
              <tr>
                <td><strong>${esc(bw.playerName)}</strong></td>
                <td class="num">${esc(bw.overs)}</td>
                <td class="num">${bw.maidens}</td>
                <td class="num">${bw.runsConceded}</td>
                <td class="num"><strong>${bw.wickets}</strong></td>
                <td class="num">${bw.wides}</td>
                <td class="num">${bw.noBalls}</td>
                <td class="num">${bw.economy.toFixed(2)}</td>
              </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </section>`,
    )
    .join('');

  const commentaryHtml =
    commentary.length > 0
      ? `
      <section class="card">
        <h3>Ball-by-Ball Commentary</h3>
        <div class="commentary">
          ${commentary
            .slice()
            .reverse()
            .map(
              (c) => `
            <div class="ball-row">
              <span class="over">${esc(c.overBall || '•')}</span>
              <span>${c.eventTag ? `<strong class="tag">${esc(c.eventTag)}</strong> ` : ''}${esc(c.text)}</span>
            </div>`,
            )
            .join('')}
        </div>
      </section>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CricNexa Match Report — ${esc(match.teamA.name)} vs ${esc(match.teamB.name)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", system-ui, -apple-system, sans-serif; background: #F7F0E8; color: #29212A; margin: 0; padding: 28px; line-height: 1.45; }
    .container { max-width: 920px; margin: 0 auto; }
    .hero { background: #421C27; color: #F7F0E8; border-radius: 18px; padding: 28px 32px; margin-bottom: 20px; }
    .brand { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #D9A6A0; font-weight: 700; }
    h1 { margin: 8px 0 6px; font-size: 28px; }
    .result { display: inline-block; margin-top: 10px; background: #8F2635; color: #fff; padding: 6px 14px; border-radius: 999px; font-weight: 700; font-size: 13px; }
    .meta { margin-top: 10px; font-size: 13px; color: #EED6D2; }
    .card { background: #fff; border: 1px solid #E0D1C2; border-radius: 16px; padding: 22px 24px; margin-bottom: 18px; }
    .inn-header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #F7F0E8; padding-bottom: 10px; margin-bottom: 16px; flex-wrap: wrap; gap: 8px; }
    h2 { margin: 0; color: #421C27; font-size: 19px; }
    h3 { margin: 16px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: #8F2635; }
    .score { font-size: 22px; font-weight: 800; color: #8F2635; }
    .score small { font-size: 12px; color: #5D4E55; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #86767D; border-bottom: 1px solid #E0D1C2; padding: 7px 6px; }
    td { padding: 8px 6px; border-bottom: 1px solid #F3EAE0; }
    .num { text-align: right; }
    .muted { color: #5D4E55; font-size: 12px; }
    .extras, .fow { font-size: 12px; color: #5D4E55; background: #FBF7F2; border-radius: 10px; padding: 8px 12px; margin-top: 10px; }
    .commentary { display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; }
    .ball-row { display: flex; gap: 10px; padding-bottom: 6px; border-bottom: 1px solid #F3EAE0; }
    .over { font-family: monospace; font-weight: 700; color: #8F2635; min-width: 38px; }
    .tag { background: #421C27; color: #F7F0E8; padding: 1px 6px; border-radius: 4px; font-size: 10px; }
    .footer { text-align: center; font-size: 11px; color: #86767D; margin-top: 20px; }
    .print-btn { float: right; background: #F7F0E8; color: #421C27; border: none; border-radius: 8px; padding: 8px 14px; font-weight: 700; cursor: pointer; font-size: 12px; }
    @media print { body { background: #fff; padding: 0; } .print-btn { display: none; } .card { break-inside: avoid; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="hero">
      <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
      <div class="brand">CricNexa Official Match Report</div>
      <h1>${esc(match.teamA.name)} vs ${esc(match.teamB.name)}</h1>
      <div class="meta">
        ${esc(match.tournament.name)} · ${esc(match.roundName || 'Match')} · ${match.oversPerInnings} Overs · ${esc(match.venue)} · ${esc(dateStr)}
      </div>
      ${match.resultText ? `<div class="result">${esc(match.resultText)}</div>` : `<div class="result">Status: ${esc(match.status)}</div>`}
    </div>

    ${inningsHtml}
    ${commentaryHtml}

    <div class="footer">
      Generated by CricNexa · ${esc(new Date().toLocaleString('en-IN'))}
    </div>
  </div>
</body>
</html>`;

  const slug = `${match.teamA.shortName}-vs-${match.teamB.shortName}`.replace(/[^a-zA-Z0-9_-]/g, '');
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `CricNexa-Report-${slug}-${match.id.slice(-6)}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
