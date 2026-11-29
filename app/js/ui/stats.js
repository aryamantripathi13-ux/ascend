// Stats tab: rank, streak calendar, weekly reviews, PRs and trends.
import { html, addDays, fmtDate, range, round, later } from '../util.js';
import * as game from '../game.js';
import { avg7 } from '../fitness.js';
import { SAFE_SCORE } from '../cfa.js';
import { panel, stat, lineChart } from './shared.js';
import { rankPanel } from './today.js';
import { prBoard } from './fitness.js';

function review(state, end, label, open) {
  const r = game.weeklyReview(state, end);
  return html`<details class="panel" id="wr-${end}" ${open ? html`open` : ''}><summary>${label} <span class="sub">${fmtDate(r.from)} – ${fmtDate(r.end)}</span></summary>
    <div class="grid">
      ${stat('Workouts', `${r.workouts}/${r.workoutsPlanned}`)}
      ${stat('Days cleared', `${r.cleared}/${r.days}`)}
      ${stat('Avg protein', r.protein == null ? '—' : `${Math.round(r.protein)} g`, `target ${r.proteinTarget} g`)}
      ${stat('Weight (7-day avg)', r.weight == null ? '—' : `${round(r.weight, 1)} kg`, r.weightChange == null ? '' : `${r.weightChange >= 0 ? '+' : ''}${round(r.weightChange, 2)} kg on last week`)}
      ${stat('CFA modules', `${r.modulesDone}/${r.modulesPlanned}`, 'done vs planned')}
      ${stat('Question accuracy', r.set.pct == null ? '—' : `${Math.round(r.set.pct)}%`, `${r.set.n} questions`)}
    </div>
    ${r.pain.length ? html`<p class="warn">Pain flagged: ${r.pain.map((p) => `${p.name} (${fmtDate(p.date)})`).join(', ')}. If it persists, get it checked.</p>` : ''}
    <p><strong class="accent">Focus for next week:</strong> ${r.focus}</p>
  </details>`;
}

export function view({ state, today }) {
  const p = game.progress(state, today);
  const n = game.dayNumber(state, today);
  const weeks = Math.floor(n / 7);
  const grid = range(later(addDays(today, -27), state.journeyStart), today);
  const w = state.fitness.weights;
  return html`
    ${rankPanel(p)}
    ${panel('Progress', html`
      <div class="grid three">${stat('Total XP', p.xp)}${stat('Streak', p.streak.current)}${stat('Best streak', p.streak.best)}</div>
      <p class="sub">${p.next ? `Rank ${p.next[0]} needs level ${p.next[1]} and a ${p.next[2]}-day streak.` : 'Top rank reached. Keep it.'}</p>
      <div class="days" aria-label="Last 28 days">${grid.map((d) => {
        const s = game.statsFor(state, d);
        const cls = s.cleared ? 'cleared' : p.streak.frozen.includes(d) ? 'frozen' : d === today ? 'now' : 'missed';
        return html`<i class="${cls}" title="${fmtDate(d)}: ${Math.round(100 * s.pct)}% ${cls}">${s.cleared ? '✓' : cls === 'frozen' ? '❄' : ''}</i>`;
      })}</div>
      <p class="sub">✓ cleared (80%+) · ❄ freeze used</p>`)}
    <h2 class="heading">Weekly review</h2>
    ${weeks ? Array.from({ length: weeks }, (_, i) => weeks - i).map((k, i) => review(state, addDays(state.journeyStart, k * 7 - 1), `Week ${k}`, i === 0))
      : html`<p class="sub">Your first review lands on day 7.</p>${review(state, today, 'This week so far', false)}`}
    ${prBoard(state)}
    ${panel('Weight, 7-day average', lineChart(w.map((x) => ({ x: x.d, y: avg7(w, x.d) })), { label: '7-day average weight', unit: ' kg' }))}
    ${panel('Mock scores', lineChart([...state.cfa.mocks].sort((a, b) => a.d.localeCompare(b.d)).map((m) => ({ x: m.d, y: m.score })), { label: 'Mock scores', unit: '%', ref: SAFE_SCORE, refLabel: '70% safe zone (unofficial)', digits: 0 }))}`;
}
