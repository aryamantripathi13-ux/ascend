// Home screen: day header, rank, ring, today's quests.
import { html, fmtDate, diffDays, later } from '../util.js';
import * as game from '../game.js';
import * as cfa from '../cfa.js';
import { panel, questRow, ring, meter, skyline, installSteps } from './shared.js';

const GROUPS = { training: 'Training', nutrition: 'Nutrition', cfa: 'CFA' };

export const countdown = (c, today) => {
  const n = diffDays(today, c.examDate);
  return n > 0 ? `${n} days to CFA` : n === 0 ? 'Exam day' : 'Exam done';
};

export function rankPanel(p) {
  const s = p.streak;
  return panel('', html`
    <div class="row">
      <span class="rank" aria-label="Rank ${p.rank}">${p.rank}</span>
      <div class="grow rankline">
        <div class="row between"><strong>Level ${p.level}</strong><span class="sub">${p.into} / ${p.need} XP</span></div>
        ${meter(p.into, p.need, 'XP to next level')}
        <div class="sub">Streak <strong>${s.current}</strong> · freeze ${s.freezeUsed ? 'used this week' : 'ready'}</div>
      </div>
    </div>`);
}

export function cfaFooter(state, today) {
  const c = state.cfa;
  const info = cfa.dayType(c, today);
  if (info.type === 'after') return html`<p class="sub">The exam date has passed. Change it in Settings if you rescheduled.</p>`;
  if (info.type === 'exam') return '';
  const hours = cfa.hoursPerDay(c, today);
  const off = c.daysOff.includes(today);
  const note = {
    pre: `Plan starts ${fmtDate(c.startDate)}.`,
    off: 'Day off. Remaining modules were spread over later days.',
    catchup: 'Review & catch-up day: no new modules.',
  }[info.type];
  return html`
    ${note ? html`<p class="sub">${note}</p>` : ''}
    <p class="sub ${hours > 5 ? 'bad' : ''}">${hours.toFixed(1)} h/day needed${hours > 5 ? '. You are falling behind.' : ''}</p>
    ${info.type === 'pre' ? '' : html`<button class="ghost" data-act="dayoff">${off ? 'Undo day off' : 'Mark day off'}</button>`}`;
}

export function view(ctx) {
  const { state, today, ui } = ctx;
  const list = game.quests(state, today);
  const s = game.dayStats(list);
  const n = game.dayNumber(state, today);
  return html`
    <header class="hero">
      ${skyline()}
      <div><span class="eyebrow">Day</span><span class="huge">${n}</span></div>
      <div class="right"><span>${fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}</span><strong class="pill">${countdown(state.cfa, today)}</strong></div>
    </header>
    ${ctx.standalone || ui.hideInstall ? '' : panel('Get the app', html`${installSteps(ctx)}<button class="ghost" data-act="laterinstall">Not now</button>`, 'banner')}
    ${rankPanel(game.progress(state, today))}
    <div class="ringwrap">${ring(s.pct)}<p class="sub">${s.done} of ${s.total} done · ${s.xp} XP today${s.cleared ? '' : ' · 80% clears the day'}</p></div>
    ${n % 7 === 0 ? html`<a class="panel banner" href="#stats"><strong>Weekly review is ready</strong><span class="sub">${game.weeklyReview(state, today).focus}</span></a>` : ''}
    ${Object.entries(GROUPS).map(([g, title]) => {
      const rows = list.filter((q) => q.g === g);
      return panel(title, html`
        <ul class="quests">${rows.map((q) => questRow(q, ui.popped))}</ul>
        ${g === 'cfa' ? cfaFooter(state, today) : ''}`, 'system');
    })}`;
}

export const actions = {
  install: (ctx) => ctx.install(),
  laterinstall(ctx) { ctx.ui.hideInstall = true; },
  tick(ctx, id) {
    const q = game.quests(ctx.state, ctx.today).find((x) => x.id === id);
    if (!q) return;
    // Scores and measurements need numbers, so those open their form instead of ticking blind.
    if (q.kind === 'log' && !q.done && !q.auto) return ctx.go(q.href);
    const after = game.toggle(ctx.state, ctx.today, id);
    if (after.done) { ctx.ui.popped = id; ctx.vibrate(); }
  },
  dayoff(ctx) {
    const { state, today } = ctx;
    const c = state.cfa;
    const apply = (off) => {
      c.daysOff = off ? [...c.daysOff, today] : c.daysOff.filter((d) => d !== today);
      cfa.rebalance(c, later(today, c.startDate));
      ctx.toast(`Plan rebalanced: ${cfa.hoursPerDay(c, today).toFixed(1)} h/day needed.`);
    };
    if (c.daysOff.includes(today)) return apply(false);
    ctx.confirm({
      title: 'Mark today as a day off?',
      list: ['Today’s CFA quests are removed', 'Unfinished modules are spread over the remaining days', 'Training and nutrition stay as they are'],
      ok: 'Mark day off',
      run: () => apply(true),
    });
  },
};
