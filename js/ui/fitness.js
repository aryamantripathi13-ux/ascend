// Fitness tab: today's workout, week overview, body tracking and court log.
import { html, addDays, fmtDate, num, round, sum } from '../util.js';
import * as fit from '../fitness.js';
import * as game from '../game.js';
import { SESSIONS, PHASES, ZONES } from '../content.js';
import { panel, tabs, field, stat, lineChart } from './shared.js';

const NAV = [['#fitness', 'Workout', 'workout'], ['#fitness/week', 'Week', 'week'], ['#fitness/body', 'Body', 'body'], ['#fitness/court', 'Court', 'court']];
const UNIT = { plyo: 'jumps', sprint: 'sprints', reps: 'reps', sec: 'sec', min: 'min', w: 'reps' };
const MEASURES = { waist: 'Waist', shoulders: 'Shoulders', chest: 'Chest', arm: 'Arm', thigh: 'Thigh' };

const target = (ex) => `${ex.sets} × ${ex.reps[0] === ex.reps[1] ? ex.reps[0] : ex.reps.join('–')} ${UNIT[ex.type] || ''}`;
const setText = (ex, s) => (ex.type === 'w' ? `${s.w}×${s.r}` : `${s.r}`);

function exerciseCard(state, today, ex) {
  const log = state.fitness.logs[today]?.ex?.[ex.key];
  const hint = fit.suggest(state, today, ex);
  const done = fit.exerciseDone(state, today, ex);
  const recentPain = fit.painFlags(state.fitness, addDays(today, -6), today).some((p) => p.name === ex.name);
  const rows = Array.from({ length: ex.type === 'shoot' ? 0 : ex.sets }, (_, i) => {
    const saved = log?.sets?.[i];
    const v = saved || hint.prefill(i);
    return html`
      <div class="set ${saved ? 'logged' : ''}">
        <span class="sub">${ex.sets > 1 ? `Set ${i + 1}` : 'Done'}</span>
        ${ex.type === 'w' ? html`<input id="w-${ex.key}-${i}" inputmode="decimal" value="${v.w}" placeholder="kg" aria-label="${ex.name} set ${i + 1} weight in kg"><span class="sub">kg ×</span>` : ''}
        <input id="r-${ex.key}-${i}" inputmode="numeric" value="${v.r}" aria-label="${ex.name} set ${i + 1} ${UNIT[ex.type]}">
        <button class="tick" role="checkbox" aria-checked="${String(!!saved)}" aria-label="Log set ${i + 1}" data-act="logset" data-arg="${ex.id}:${i}">✓</button>
      </div>`;
  });
  return html`
    <section class="panel ex ${done ? 'done' : ''}">
      <h3>${ex.name} ${hint.levelUp ? html`<span class="badge">Level up +2.5 kg</span>` : ''} ${done ? html`<span class="badge ok">Done</span>` : ''}</h3>
      <p class="sub">${target(ex)}${ex.rest ? ` · rest ${ex.rest} min` : ''}</p>
      <p class="sub">${ex.cue}</p>
      ${hint.last ? html`<p class="sub">Last (${fmtDate(hint.last.date)}): ${hint.done.map((s) => setText(ex, s)).join(', ')}</p>` : ''}
      ${ex.type === 'shoot' ? html`<a class="btn" href="#fitness/court">Open court log</a>` : rows}
      ${log?.pain || recentPain ? html`<p class="warn">Pain flagged. Swap to ${ex.swapName}. If it persists, get it checked.</p>` : ''}
      <div class="row wrap">
        ${ex.type !== 'shoot' && hint.last ? html`<button class="ghost" data-act="copylast" data-arg="${ex.id}">Copy last</button>` : ''}
        <button class="ghost ${log?.pain ? 'hot' : ''}" data-act="swap" data-arg="${ex.id}">Swap → ${ex.swapName}</button>
        <button class="ghost ${log?.pain ? 'danger' : ''}" data-act="pain" data-arg="${ex.id}" aria-pressed="${String(!!log?.pain)}">Pain</button>
      </div>
    </section>`;
}

function header(p) {
  return panel('', html`
    <p class="eyebrow">Week ${p.week} · ${PHASES[p.phase]} · Day ${p.idx + 1}</p>
    <h1>${p.session.name}</h1>
    <p class="sub">${p.session.focus}</p>
    ${p.deload ? html`<p class="warn">Deload: about 40% less volume (${p.deload}).</p>` : ''}`, 'system');
}

const warmup = (p) => html`
  <details class="panel" id="warmup" ${p.idx === 6 ? html`open` : ''}><summary>${p.idx === 6 ? 'Recovery plan' : 'Warm-up (every session)'}</summary>
    <ul>${p.session.warmup.map((w) => html`<li>${w}</li>`)}</ul></details>`;

function workout({ state, today }) {
  const p = fit.prescription(state, today);
  const c = fit.contacts(state, today);
  const quests = game.quests(state, today).filter((q) => ['workout', 'mobility', 'sleep'].includes(q.id));
  return html`
    ${header(p)}
    ${p.exercises.some((e) => e.type === 'plyo' || e.type === 'sprint') ? html`<p class="sub ${c.used > c.cap ? 'bad' : ''}">Jump + sprint contacts this week: ${c.used} / ${c.cap}${c.used >= c.cap ? '. Cap reached, stop jumping and sprinting.' : ''}</p>` : ''}
    ${warmup(p)}
    ${p.exercises.map((ex) => exerciseCard(state, today, ex))}
    ${quests.map((q) => html`<button class="btn wide ${q.done ? 'on' : ''}" data-act="tick" data-arg="${q.id}">${q.done ? '✓ ' : ''}${q.id === 'workout' ? (q.done ? 'Workout complete' : 'Mark workout done') : q.title}</button>`)}`;
}

function week({ state, today, args }) {
  const s = fit.sessionFor(state.fitness, today);
  const start = addDays(state.fitness.programStart, (s.week - 1) * 7);
  if (args[0] === 'preview') {
    const date = addDays(start, Math.min(6, Number(args[1]) || 0));
    const p = fit.prescription(state, date);
    return html`${header(p)}${warmup(p)}
      ${p.exercises.map((ex) => panel('', html`<h3>${ex.name}</h3><p class="sub">${target(ex)}${ex.rest ? ` · rest ${ex.rest} min` : ''}</p><p class="sub">${ex.cue}</p>`))}
      <a class="btn wide" href="#fitness/week">Back to week</a>`;
  }
  return html`
    ${panel(`Week ${s.week} · ${PHASES[s.phase]}`, html`<ul class="list">${SESSIONS.map((session, i) => {
      const d = addDays(start, i);
      const q = state.days[d]?.q;
      const done = q?.workout?.done || q?.mobility?.done;
      return html`<li class="${d === today ? 'now' : ''}"><a href="#fitness/preview/${i}"><span>Day ${i + 1} · ${session.name}</span><span class="sub">${fmtDate(d)}${done ? ' · ✓ done' : d === today ? ' · today' : ''}</span></a></li>`;
    })}</ul>`)}
    ${panel('12-week plan', html`<ul class="list">
      <li>Weeks 1–4 · Foundation: baselines, learn the movements, moderate volume</li>
      <li>Weeks 5–8 · Build: more volume, heavier compounds, more jumps</li>
      <li>Weeks 9–12 · Peak: higher intensity, power and speed</li>
      <li>Deload: CFA exam week and the week before, or after week 6 if lifts stall</li>
    </ul>`)}`;
}

const series = (list, f) => list.map((x) => ({ x: x.d, y: f(x) })).filter((p) => p.y != null);

export function prBoard(state) {
  const r = fit.records(state);
  return panel('PR board', html`
    <div class="grid">${r.tests.map((t) => stat(t.name, t.value == null ? '—' : `${round(t.value, 2)} ${t.unit}`))}</div>
    ${r.lifts.length ? html`<table>${r.lifts.map((l) => html`<tr><td>${l.name}</td><td>${l.w} kg × ${l.r}</td><td class="sub">${fmtDate(l.date)}</td></tr>`)}</table>` : html`<p class="sub">Lift PRs appear after your first logged sets.</p>`}`);
}

function body({ state, today }) {
  const f = state.fitness;
  const avg = fit.avg7(f.weights, today);
  const todays = f.weights.find((w) => w.d === today)?.kg;
  const m = f.measures.find((x) => x.d === today) || {};
  const t = f.tests.find((x) => x.d === today) || {};
  const ratio = series(f.measures, (x) => (x.waist && x.shoulders ? x.shoulders / x.waist : null));
  return html`
    ${panel('Weigh-in', html`
      <div class="grid">${stat('7-day average', avg == null ? '—' : `${round(avg, 1)} kg`)}${stat('Today', todays ? `${todays} kg` : '—')}</div>
      <form data-form="weigh" class="row">${field('Weight (kg)', 'kg', todays, { required: true })}<button class="btn">Save</button></form>
      ${lineChart(series(f.weights, (w) => fit.avg7(f.weights, w.d)), { label: '7-day average weight', unit: ' kg' })}`)}
    ${panel('Measurements (cm), every 2 weeks', html`
      <form data-form="measure"><div class="grid">${Object.entries(MEASURES).map(([k, label]) => field(label, k, m[k], { id: `m-${k}` }))}</div><button class="btn">Save measurements</button></form>`)}
    ${panel('Shoulder-to-waist ratio', html`<p class="sub">Your aesthetic KPI. Higher is wider shoulders, smaller waist.</p>${lineChart(ratio, { label: 'Shoulder to waist ratio', digits: 2 })}`)}
    ${panel('Athletic tests, every 4 weeks', html`
      <form data-form="tests">
        <p class="sub">Vertical: reach method. Fill any test you did.</p>
        <div class="grid">
          ${field('Standing reach (cm)', 'reach', t.reach)}${field('Jump touch (cm)', 'touch', t.touch)}
          ${field('20 m sprint (s)', 'sprint', t.sprint)}${field('Max pull-ups', 'pullups', t.pullups)}
          ${field('Bench/incline (kg)', 'bw', t.bw)}${field('Reps at that weight', 'br', t.br)}
        </div><button class="btn">Save tests</button>
      </form>
      ${Object.entries(fit.TESTS).map(([k, info]) => html`<h3>${info.name} (${info.unit})</h3>${lineChart(series(f.tests, (x) => x[k]), { label: info.name, digits: 2 })}`)}`)}
    ${prBoard(state)}`;
}

function court({ state, today }) {
  const all = Object.entries(state.fitness.court).sort(([a], [b]) => a.localeCompare(b));
  const now = state.fitness.court[today];
  const shots = (log, i) => sum(Object.entries(log.zones).filter(([z]) => z !== 'ft'), ([, v]) => v[i]);
  const row = (id, label, v) => html`<div class="shot"><span>${label}</span>
    <input id="c-${id}-m" name="${id}-m" inputmode="numeric" value="${v?.[0] ?? ''}" placeholder="made" aria-label="${label} made">
    <span class="sub">/</span>
    <input id="c-${id}-a" name="${id}-a" inputmode="numeric" value="${v?.[1] ?? ''}" placeholder="att" aria-label="${label} attempts"></div>`;
  return html`
    ${panel('Today’s court log', html`
      <form data-form="court">
        <p class="sub">Made / attempted by zone.</p>
        ${Object.entries(ZONES).map(([z, label]) => row(z, label, now?.zones?.[z]))}
        ${row('rh', 'Right-hand finishes', now?.rh)}
        <button class="btn">Save court log</button>
      </form>`, 'system')}
    ${panel('Field goal % per session', lineChart(all.filter(([, l]) => shots(l, 1)).map(([d, l]) => ({ x: d, y: (100 * shots(l, 0)) / shots(l, 1) })), { label: 'Field goal percentage', unit: '%', digits: 0 }))}
    ${panel('Right-hand finishes made', lineChart(all.filter(([, l]) => l.rh?.[1]).map(([d, l]) => ({ x: d, y: l.rh[0] })), { label: 'Right hand finishes made', digits: 0 }))}
    ${panel('All-time by zone', html`<table>${Object.entries(ZONES).map(([z, label]) => {
      const made = sum(all, ([, l]) => l.zones[z]?.[0] || 0), att = sum(all, ([, l]) => l.zones[z]?.[1] || 0);
      return html`<tr><td>${label}</td><td>${made}/${att}</td><td>${att ? `${Math.round((100 * made) / att)}%` : '—'}</td></tr>`;
    })}</table>`)}`;
}

export function view(ctx) {
  const [sub] = ctx.args;
  const key = sub === 'preview' ? 'week' : ['week', 'body', 'court'].includes(sub) ? sub : 'workout';
  const body_ = key === 'week' ? week({ ...ctx, args: sub === 'preview' ? ctx.args : [] }) : { workout, body, court }[key](ctx);
  return html`${tabs(NAV, key)}${body_}`;
}

const find = (ctx, id) => fit.prescription(ctx.state, ctx.today).exercises.find((e) => e.id === id);

function afterSets(ctx, ex) {
  game.relog(ctx.state, ctx.today, 'workout');
  ctx.vibrate();
  const c = fit.contacts(ctx.state, ctx.today);
  if ((ex.type === 'plyo' || ex.type === 'sprint') && c.used > c.cap) ctx.toast(`Contact cap passed (${c.used}/${c.cap}). Stop jumping and sprinting this week.`);
}

export const actions = {
  logset(ctx, arg, el) {
    const [id, i] = arg.split(':');
    const ex = find(ctx, id);
    const entry = ctx.state.fitness.logs[ctx.today]?.ex?.[ex.key];
    if (entry?.sets?.[+i]) { entry.sets[+i] = null; return; }
    const row = el.closest('.set').querySelectorAll('input');
    const r = num(row[row.length - 1].value);
    const w = ex.type === 'w' ? num(row[0].value) : 0;
    if (!r) return ctx.toast('Enter a number first.');
    if (w == null) return ctx.toast('Enter the weight (0 for bodyweight).');
    fit.logSet(ctx.state, ctx.today, ex, +i, { w, r });
    afterSets(ctx, ex);
  },
  copylast(ctx, id, el) {
    const ex = find(ctx, id);
    const { done } = fit.suggest(ctx.state, ctx.today, ex);
    if (!done.length) return ctx.toast('Nothing to copy yet.');
    for (let i = 0; i < ex.sets; i++)
      if (!ctx.state.fitness.logs[ctx.today]?.ex?.[ex.key]?.sets?.[i]) fit.logSet(ctx.state, ctx.today, ex, i, { ...(done[i] || done[done.length - 1]) });
    el.closest('.ex').querySelectorAll('input').forEach((input) => { input.value = input.defaultValue; });
    afterSets(ctx, ex);
  },
  swap(ctx, id) {
    const f = ctx.state.fitness;
    const base = SESSIONS.flatMap((s) => s.exercises).find((e) => e.id === id);
    f.swaps[id] = ((f.swaps[id] || 0) + 1) % (base.swaps.length + 1);
  },
  pain(ctx, id) {
    const entry = fit.entryFor(ctx.state, ctx.today, find(ctx, id));
    entry.pain = !entry.pain;
    if (entry.pain) ctx.toast('Flagged. Stop if it hurts, swap the movement. If it persists, get it checked.');
  },
};

// Reads the filled numeric fields; returns null if any filled one is invalid.
function numbers(data, keys) {
  const out = {};
  for (const k of keys) {
    const raw = String(data.get(k) || '').trim();
    if (!raw) continue;
    const v = num(raw);
    if (v == null) return null;
    out[k] = v;
  }
  return out;
}

export const forms = {
  weigh(ctx, data) {
    const kg = num(data.get('kg'));
    if (!kg || kg < 30 || kg > 250) return 'Enter a weight between 30 and 250 kg.';
    fit.upsert(ctx.state.fitness.weights, { d: ctx.today, kg });
    game.relog(ctx.state, ctx.today, 'weigh');
    ctx.toast('Weigh-in saved.');
  },
  measure(ctx, data) {
    const v = numbers(data, Object.keys(MEASURES));
    if (!v || !Object.keys(v).length) return 'Enter at least one measurement in cm.';
    fit.upsert(ctx.state.fitness.measures, { d: ctx.today, ...v });
    game.relog(ctx.state, ctx.today, 'measure');
    ctx.toast('Measurements saved.');
  },
  tests(ctx, data) {
    const v = numbers(data, ['reach', 'touch', 'sprint', 'pullups', 'bw', 'br']);
    if (!v || !Object.keys(v).length) return 'Enter at least one test result.';
    if ((v.reach == null) !== (v.touch == null)) return 'Vertical needs both standing reach and jump touch.';
    if (v.reach != null && v.touch <= v.reach) return 'Jump touch must be higher than standing reach.';
    if ((v.bw == null) !== (v.br == null)) return 'Bench needs both weight and reps.';
    if (v.reach != null) v.vertical = round((v.touch - v.reach) / 2.54, 1);
    if (v.bw != null) v.bench = round(fit.e1rm(v.bw, v.br), 1);
    fit.upsert(ctx.state.fitness.tests, { d: ctx.today, ...v });
    game.relog(ctx.state, ctx.today, 'tests');
    ctx.toast('Tests saved.');
  },
  court(ctx, data) {
    const pair = (id) => {
      const m = num(data.get(`${id}-m`) || 0), a = num(data.get(`${id}-a`) || 0);
      return m == null || a == null || m > a ? null : [m, a];
    };
    const zones = {};
    for (const z of Object.keys(ZONES)) {
      const v = pair(z);
      if (!v) return `${ZONES[z]}: makes can’t exceed attempts.`;
      zones[z] = v;
    }
    const rh = pair('rh');
    if (!rh) return 'Right-hand finishes: makes can’t exceed attempts.';
    if (![...Object.values(zones), rh].some(([, a]) => a)) return 'Log at least one attempt.';
    ctx.state.fitness.court[ctx.today] = { zones, rh };
    game.relog(ctx.state, ctx.today, 'workout');
    ctx.toast('Court log saved.');
  },
};
