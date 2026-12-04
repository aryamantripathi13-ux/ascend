// Today's quests, day snapshots, XP, levels, ranks, streak and the weekly review. Pure logic.
import { MODULE, STANDARDS, SUPPLEMENTS, TOPIC } from './content.js';
import * as cfa from './cfa.js';
import * as fit from './fitness.js';
import * as diet from './diet.js';
import { addDays, diffDays, monday, range, sum, avg, round } from './util.js';

// A new log lifts an earlier manual untick, so the quest can complete itself again.
export function relog(state, date, ...ids) {
  const ov = state.days[date]?.ov;
  for (const id of ids) if (ov?.[id] === false) delete ov[id];
}

const quest = (id, g, title, xp, auto, extra = {}) => ({ id, g, title, xp, auto: !!auto, bonus: false, kind: 'toggle', sub: '', ...extra });
// A recurring item is due when nothing has been logged in the previous `every - 1` days.
const due = (list, date, every) => !list.some((x) => x.d < date && x.d > addDays(date, -every));
const has = (list, date) => list.some((x) => x.d === date);

function training(state, date) {
  const f = state.fitness;
  const p = fit.prescription(state, date);
  const out = [];
  if (p.session.key === 'recovery') {
    out.push(quest('mobility', 'training', 'Mobility flow, 10–15 min', 20, false, { href: '#fitness', sub: 'Recovery day' }));
    out.push(quest('sleep', 'training', 'Sleep 8+ hours', 20, false, { href: '#fitness', sub: 'Recovery is training' }));
  } else
    out.push(quest('workout', 'training', p.session.name, 50, fit.workoutComplete(state, date), {
      href: '#fitness', sub: `Week ${p.week}${p.deload ? ' · deload' : ''} · ${p.session.focus}`,
    }));
  if (p.skills)
    out.push(quest('skills', 'training', `Basketball: ${p.skills.name}`, 25, fit.skillsComplete(state, date), { href: '#fitness', sub: p.skills.drills.map((d) => d.name).join(' · ') }));
  if (p.cardio)
    out.push(quest('cardio', 'training', `${p.cardio.name}, ${p.cardio.minutes} min`, 25, false, { href: '#fitness', sub: 'Easy pace: you can still talk' }));
  out.push(quest('steps', 'training', '8,000+ steps', 15, false, { href: '#fitness', sub: 'Everyday walking' }));
  if (due(f.weights, date, 7))
    out.push(quest('weigh', 'training', 'Weekly weigh-in', 20, has(f.weights, date), { href: '#fitness/body', kind: 'log' }));
  if (due(f.measures, date, 14))
    out.push(quest('measure', 'training', 'Body measurements', 20, has(f.measures, date), { href: '#fitness/body', kind: 'log', sub: 'Every 2 weeks' }));
  if (due(f.tests, date, 28) && (p.session.key.startsWith('athletic') || has(f.tests, date)))
    out.push(quest('tests', 'training', 'Athletic tests', 40, has(f.tests, date), { href: '#fitness/body', kind: 'log', sub: 'Vertical, 20 m sprint, pull-ups, press' }));
  return out;
}

function nutrition(state, date) {
  const t = diet.targets(state);
  const have = diet.totals(state.diet, date);
  const water = diet.water(state.diet, date);
  const q = (id, title, xp, auto, sub) => quest(id, 'nutrition', title, xp, auto, { href: '#diet', sub });
  const taken = (state.profile.supplements || []).filter((k) => SUPPLEMENTS[k]);
  return [
    q('protein', 'Hit protein target', 30, have.p >= t.protein, `${Math.round(have.p)} / ${t.protein} g`),
    q('kcal', 'Hit calories (±10%)', 20, Math.abs(have.kcal - t.kcal) <= t.kcal * 0.1, `${Math.round(have.kcal)} / ${t.kcal} kcal`),
    q('fruit', `${diet.FRUIT_TARGET} fruit servings`, 15, have.fruit >= diet.FRUIT_TARGET, `${round(have.fruit, 1)} / ${diet.FRUIT_TARGET}`),
    q('water', 'Water 3.5 L', 10, water >= diet.WATER_TARGET, `${round(water / 1000, 1)} / 3.5 L`),
    ...(taken.length ? [quest('supps', 'nutrition', 'Take supplements', 10, false, { sub: taken.map((k) => SUPPLEMENTS[k]).join(' · ') })] : []),
  ];
}

function study(state, date) {
  const c = state.cfa;
  const day = state.days[date] || {};
  const info = cfa.dayType(c, date);
  const type = info.type;
  if (type === 'after') return [];
  if (type === 'exam') return [quest('exam', 'cfa', 'Sit CFA Level I', 150, false, { href: '#cfa', sub: 'Good luck. Trust the work.' })];
  // Before the plan starts, or on a day off, only work actually finished today shows up.
  const quiet = type === 'off' || type === 'pre';

  const out = [];
  const q = (id, title, xp, auto, extra) => out.push(quest(id, 'cfa', title, xp, auto, extra));
  const moduleQuest = (m, bonus, tag) =>
    q(`mod:${m.id}`, `📘 ${m.name}`, 40, !!c.done[m.id], {
      href: `#cfa/m/${m.id}`, bonus, tag, sub: `${TOPIC[m.topic].name} · LM${m.n}`, module: m.id,
    });
  // Backlog first, then today's plan, then anything finished today ahead of schedule.
  const late = cfa.backlog(c, date);
  const todays = cfa.planned(c, date).filter((m) => !c.done[m.id] || c.done[m.id] === date);
  const doneToday = Object.keys(c.done).filter((id) => c.done[id] === date).map((id) => MODULE[id]);
  const lateDone = doneToday.filter((m) => c.plan[m.id] < date);
  const ahead = doneToday.filter((m) => c.plan[m.id] > date);
  if (!quiet) for (const m of late) moduleQuest(m, true, 'Backlog');
  for (const m of lateDone) moduleQuest(m, true, 'Backlog');
  for (const m of todays) if (!quiet || c.done[m.id]) moduleQuest(m, quiet);
  for (const m of ahead) moduleQuest(m, true, 'Ahead');
  if (quiet) return out;

  // In-app answering counts as a set from 5 questions up; manual entries always count.
  const loggedToday = c.sets.some((s) => s.d === date && (s.src !== 'app' || s.n >= 5));
  if (type === 'learn' && todays.length)
    q('practice', '✍️ Practice set for today’s module', 20, loggedToday, { href: `#cfa/log/${todays[0].id}`, kind: 'log', sub: 'Log attempted and correct' });
  if (type === 'catchup') {
    const standard = STANDARDS[Math.floor(diffDays(c.startDate, date) / 7) % STANDARDS.length];
    q('quiz', 'Cumulative quiz on everything covered', 40, false, { href: '#cfa/practice', sub: 'Review & catch-up day. No new modules.' });
    q('ethics', `Ethics touch: ${standard}`, 20, false, { href: '#cfa/practice', sub: 'Key points only' });
  }
  if (type === 'mock' || type === 'optmock')
    q('mock', type === 'mock' ? `Full mock exam ${info.n}` : 'Optional 5th mock', 150, has(c.mocks, date), {
      href: '#cfa/mock', kind: 'log', bonus: type === 'optmock', sub: 'Log the score to complete',
    });
  if (type === 'review') q('mockreview', 'Redo every wrong mock question', 40, false, { href: '#cfa/practice', sub: 'Add each one to the mistake log' });
  if (type === 'sets' || type === 'optmock') {
    const weak = cfa.weakTopics(c, 3)[(info.i || 0) % 3];
    q('weakset', `Weak-topic set: ${weak.name}`, 40, loggedToday, { href: `#cfa/log/${weak.id}`, kind: 'log' });
  }
  if (type === 'final') {
    const list = [
      [['formula', 'Formula sheet pass'], ['ethicsrev', 'Ethics standards review'], ['mistakes', 'Mistake log review']],
      [['mistakes', 'Mistake log review'], ['ethicsrev', 'Ethics standards review'], ['lightset', 'One light question set']],
      [['formula', 'Light formula sheet glance'], ['rest', 'Pack ID and calculator, sleep early']],
    ][info.i];
    for (const [id, title] of list) q(id, title, 30, false, { href: '#cfa/practice', sub: 'No new material' });
  }

  const reviewed = day.rev ? Object.keys(day.rev) : cfa.dueReviews(c, date);
  if (reviewed.length)
    q('review', '🔁 Spaced review', 20, !!day.rev, { href: `#cfa/m/${reviewed[0]}`, sub: reviewed.map((id) => `${id} ${MODULE[id].name}`).join(' · '), review: reviewed });
  const waiting = cfa.dueCards(c, date).length;
  if (waiting || day.cards)
    q('cards', '🃏 Flashcards due', 20, !waiting, { href: '#cfa/cards', sub: waiting ? `${waiting} due` : `${day.cards} reviewed` });
  return out;
}

export function quests(state, date) {
  const ov = state.days[date]?.ov || {};
  return [...training(state, date), ...nutrition(state, date), ...study(state, date)].map((q) => ({
    ...q,
    // Module and review ticks live in CFA data itself; everything else can be overridden by hand.
    done: q.module || q.id === 'review' ? q.auto : ov[q.id] ?? q.auto,
  }));
}

export function toggle(state, date, id) {
  const q = quests(state, date).find((x) => x.id === id);
  if (!q) return null;
  const day = (state.days[date] ||= { ov: {} });
  const c = state.cfa;
  if (q.module) cfa.setModuleDone(c, q.module, q.done ? null : date);
  else if (id === 'review') {
    if (day.rev) {
      for (const [m, i] of Object.entries(day.rev)) c.rev[m] = i;
      delete day.rev;
    } else {
      day.rev = {};
      for (const m of q.review) {
        day.rev[m] = c.rev[m] || 0;
        c.rev[m] = cfa.nextRevIndex(c, m, date);
      }
    }
  } else if (!q.done === q.auto) delete day.ov[id];
  else day.ov[id] = !q.done;
  return { ...q, done: !q.done };
}

export function dayStats(list) {
  const counted = list.filter((q) => !q.bonus || q.done);
  const done = counted.filter((q) => q.done);
  const pct = counted.length ? done.length / counted.length : 0;
  return { done: done.length, total: counted.length, pct, xp: sum(done, (q) => q.xp), cleared: counted.length > 0 && pct >= 0.8 };
}

// The stored copy of a day's quests is what XP and streaks are computed from.
export function snapshot(state, date) {
  fit.checkStall(state, date);
  const day = (state.days[date] ||= { ov: {} });
  day.q = Object.fromEntries(quests(state, date).map((q) => [q.id, { g: q.g, xp: q.xp, done: q.done, bonus: q.bonus }]));
}

export const statsFor = (state, date) => dayStats(Object.values(state.days[date]?.q || {}));
export const totalXp = (state) => sum(Object.keys(state.days), (d) => statsFor(state, d).xp);

export function level(xp) {
  let n = 1, need = 100;
  while (xp >= need) { xp -= need; n++; need = 100 + 40 * (n - 1); }
  return { level: n, into: xp, need };
}

// [rank, level needed, best streak needed]
export const RANKS = [['E', 1, 0], ['D', 5, 3], ['C', 10, 7], ['B', 18, 14], ['A', 25, 21], ['S', 35, 30]];

export function streak(state, today) {
  let current = 0, best = 0;
  const frozen = {};
  for (const d of range(state.journeyStart, today)) {
    if (statsFor(state, d).cleared) current++;
    else if (d === today) break;
    else if (current && !frozen[monday(d)]) frozen[monday(d)] = d; // one freeze per Mon–Sun week
    else current = 0;
    best = Math.max(best, current);
  }
  return { current, best, freezeUsed: !!frozen[monday(today)], frozen: Object.values(frozen) };
}

export function progress(state, today) {
  const xp = totalXp(state);
  const lv = level(xp);
  const s = streak(state, today);
  const i = RANKS.findLastIndex(([, l, st]) => lv.level >= l && s.best >= st);
  return { xp, ...lv, streak: s, rank: RANKS[i][0], next: RANKS[i + 1] || null };
}

export const dayNumber = (state, date) => diffDays(state.journeyStart, date) + 1;

export function weeklyReview(state, end) {
  const from = addDays(end, -6) < state.journeyStart ? state.journeyStart : addDays(end, -6);
  const days = range(from, end);
  const c = state.cfa;
  const t = diet.targets(state);
  const workouts = days.map((d) => state.days[d]?.q?.workout).filter(Boolean);
  const fed = days.filter((d) => diet.dayLog(state.diet, d).length);
  const protein = avg(fed.map((d) => diet.totals(state.diet, d).p));
  const now = fit.avg7(state.fitness.weights, end);
  const before = fit.avg7(state.fitness.weights, addDays(end, -7));
  const inWeek = (d) => d >= from && d <= end;
  const modulesDone = Object.values(c.done).filter(inWeek).length;
  const modulesPlanned = Object.values(c.plan).filter(inWeek).length;
  const set = cfa.accuracy(c.sets.filter((s) => inWeek(s.d)));
  const pain = fit.painFlags(state.fitness, from, end);
  const behind = cfa.backlog(c, addDays(end, 1)).length;
  const weak = cfa.topicAccuracy(c).filter((a) => a.n >= 10 && a.pct < 70).sort((a, b) => a.pct - b.pct)[0];
  const done = workouts.filter((w) => w.done).length;

  let focus = 'On track. Repeat this week.';
  if (pain.length) focus = `Pain flagged on ${pain[0].name}. Swap it. If it persists, get it checked.`;
  else if (behind >= 3) focus = `${behind} modules in backlog. Clear them or rebalance before starting new ones.`;
  else if (weak) focus = `${weak.topic.name} accuracy ${Math.round(weak.pct)}%, review it before new modules.`;
  else if (protein != null && protein < t.protein * 0.9) focus = `Protein averaged ${Math.round(protein)} g of ${t.protein}. Add milk and eggs daily.`;
  else if (done < Math.min(workouts.length, 5)) focus = `${done} of ${workouts.length} sessions done. Training days come first next week.`;
  else if (!fed.length) focus = 'No food logged. Log it, or the protein target is guesswork.';

  return {
    from, end, workouts: done, workoutsPlanned: workouts.length, protein, proteinTarget: t.protein,
    weight: now, weightChange: now != null && before != null ? now - before : null,
    modulesDone, modulesPlanned, set, pain, focus,
    cleared: days.filter((d) => statsFor(state, d).cleared).length, days: days.length,
  };
}
