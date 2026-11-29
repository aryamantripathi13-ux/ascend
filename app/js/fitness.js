// Program day, prescription, double progression, deload, contacts, tests and body stats. Pure logic.
import { SESSIONS, CONTACT_CAP } from './content.js';
import { addDays, diffDays, monday, range, avg, sum } from './util.js';

const COUNTED = ['plyo', 'sprint'];
const BODYWEIGHT = ['pullup', 'dips'];
const EXERCISES = SESSIONS.flatMap((s) => s.exercises);

export function sessionFor(fitness, date) {
  const n = Math.max(0, diffDays(fitness.programStart, date));
  const week = Math.floor(n / 7) + 1;
  // After week 12 the Peak phase simply continues.
  return { idx: n % 7, week, phase: week <= 4 ? 'F' : week <= 8 ? 'B' : 'P', session: SESSIONS[n % 7] };
}

export function deloadReason(state, date) {
  const examWeek = monday(state.cfa.examDate);
  if (date >= addDays(examWeek, -7) && date <= addDays(examWeek, 6)) return 'CFA exam block';
  if (state.fitness.deloads.some((d) => date >= d && date <= addDays(d, 6))) return 'Lifts stalled';
  return null;
}

function scale(ex, p, deload) {
  let sets = ex.sets[p], reps = ex.reps[p];
  if (deload) {
    if (sets > 1) sets = Math.max(1, Math.round(sets * 0.6));
    else reps = reps.map((r) => Math.max(1, Math.round(r * 0.6)));
  }
  return { sets, reps };
}

export function variant(fitness, ex) {
  const names = [ex.name, ...ex.swaps];
  const i = (fitness.swaps[ex.id] || 0) % names.length;
  return { name: names[i], key: i ? `${ex.id}~${i}` : ex.id, swapName: names[(i + 1) % names.length] };
}

export function prescription(state, date) {
  const s = sessionFor(state.fitness, date);
  const deload = deloadReason(state, date);
  const p = 'FBP'.indexOf(s.phase);
  const prepare = (ex) => ({ ...ex, ...scale(ex, p, deload), ...variant(state.fitness, ex) });
  const { skills, cardio } = s.session;
  return {
    ...s, deload,
    exercises: s.session.exercises.map(prepare),
    skills: skills ? { name: skills.name, drills: skills.drills.map((d) => ({ ...d, ...variant(state.fitness, d) })) } : null,
    cardio: cardio ? { name: cardio.name, minutes: deload ? Math.round((cardio.minutes[p] * 0.6) / 5) * 5 : cardio.minutes[p] } : null,
  };
}

export const loggedSets = (log, key) => (log?.ex?.[key]?.sets || []).filter(Boolean);

// A tick (or untick) wins; otherwise the exercise is done once every prescribed set is logged.
export const exerciseDone = (state, date, ex) => {
  const log = state.fitness.logs[date];
  return log?.ex?.[ex.key]?.done ?? loggedSets(log, ex.key).length >= ex.sets;
};

export function toggleDone(state, date, ex) {
  const done = !exerciseDone(state, date, ex);
  const entry = entryFor(state, date, ex);
  entry.done = done;
  // Without weights to type, the prescribed work is recorded so jump and sprint counts stay right.
  // Typed weights are never touched.
  if (ex.type !== 'w') entry.sets = done ? Array.from({ length: ex.sets }, () => ({ w: 0, r: ex.reps[1] })) : [];
  return done;
}

const allDone = (state, date, list) => list.length > 0 && list.every((ex) => exerciseDone(state, date, ex));
export const workoutComplete = (state, date) => allDone(state, date, prescription(state, date).exercises);
export const skillsComplete = (state, date) => allDone(state, date, prescription(state, date).skills?.drills || []);

export function entryFor(state, date, ex) {
  const log = (state.fitness.logs[date] ||= { ex: {} });
  const entry = (log.ex[ex.key] ||= { sets: [] });
  entry.n = ex.sets;
  entry.hi = ex.reps[1];
  entry.name = ex.name;
  return entry;
}
export function logSet(state, date, ex, i, set) {
  const entry = entryFor(state, date, ex);
  delete entry.done;
  for (let j = 0; j < i; j++) entry.sets[j] ??= null;
  entry.sets[i] = set;
}

export function lastEntry(fitness, key, before) {
  const date = Object.keys(fitness.logs)
    .filter((d) => d < before && loggedSets(fitness.logs[d], key).length)
    .sort()
    .pop();
  return date ? { date, ...fitness.logs[date].ex[key] } : null;
}

// Double progression: every set at the top of the range last time → +2.5 kg and back to the bottom.
export function suggest(state, date, ex) {
  const last = lastEntry(state.fitness, ex.key, date);
  const done = last ? last.sets.filter(Boolean) : [];
  const levelUp = ex.type === 'w' && !!last && done.length >= last.n && done.every((s) => s.r >= last.hi);
  const weight = levelUp ? Math.max(...done.map((s) => s.w)) + 2.5 : null;
  return {
    last, done, levelUp, weight,
    prefill: (i) => (levelUp ? { w: weight, r: ex.reps[0] }
      : done[i] || done[done.length - 1] || { w: BODYWEIGHT.includes(ex.key) ? 0 : '', r: ex.reps[0] }),
  };
}

export const e1rm = (w, r) => (r > 1 ? w * (1 + r / 30) : w);

// After week 6: two or more main lifts failing to improve two sessions running triggers a one-week deload.
export function checkStall(state, date) {
  const { fitness } = state;
  if (sessionFor(fitness, date).week <= 6 || deloadReason(state, date)) return false;
  const last = [...fitness.deloads].sort().pop();
  if (last && diffDays(last, date) < 21) return false;
  const since = last ? addDays(last, 7) : fitness.programStart;
  const dates = Object.keys(fitness.logs).filter((d) => d >= since && d < date).sort();
  const stalled = EXERCISES.filter((ex) => ex.main).filter((ex) => {
    const { key } = variant(fitness, ex);
    const body = BODYWEIGHT.includes(ex.id) ? state.profile.weight : 0;
    const best = dates
      .map((d) => loggedSets(fitness.logs[d], key))
      .filter((sets) => sets.length)
      .slice(-3)
      .map((sets) => Math.max(...sets.map((s) => e1rm(s.w + body, s.r))));
    return best.length === 3 && best[1] <= best[0] && best[2] <= best[0];
  });
  if (stalled.length < 2) return false;
  fitness.deloads.push(date);
  return true;
}

const countedIds = EXERCISES.filter((e) => COUNTED.includes(e.type)).map((e) => e.id);

export function contacts(state, date) {
  const s = sessionFor(state.fitness, date);
  const start = addDays(state.fitness.programStart, (s.week - 1) * 7);
  const used = sum(range(start, addDays(start, 6)), (d) =>
    sum(Object.entries(state.fitness.logs[d]?.ex || {}), ([key, e]) =>
      countedIds.includes(key.split('~')[0]) ? sum(e.sets.filter(Boolean), (x) => x.r) : 0));
  const cap = Math.round(CONTACT_CAP[s.phase] * (deloadReason(state, date) ? 0.6 : 1));
  return { used, cap };
}

export const painFlags = (fitness, from, to) =>
  range(from, to).flatMap((d) =>
    Object.values(fitness.logs[d]?.ex || {}).filter((e) => e.pain).map((e) => ({ date: d, name: e.name })));

// ---------- body stats ----------
export const upsert = (list, entry) => {
  const i = list.findIndex((x) => x.d === entry.d);
  if (i >= 0) list[i] = { ...list[i], ...entry };
  else list.push(entry);
  list.sort((a, b) => a.d.localeCompare(b.d));
};
export const avg7 = (weights, date) =>
  avg(weights.filter((w) => w.d <= date && w.d > addDays(date, -7)).map((w) => w.kg));

export const TESTS = {
  vertical: { name: 'Standing vertical', unit: 'in', best: Math.max },
  sprint: { name: '20 m sprint', unit: 's', best: Math.min },
  pullups: { name: 'Max pull-ups', unit: 'reps', best: Math.max },
  bench: { name: 'Bench / incline e1RM', unit: 'kg', best: Math.max },
};

export function records(state) {
  const tests = Object.entries(TESTS).map(([id, t]) => {
    const values = state.fitness.tests.filter((x) => x[id] != null).map((x) => x[id]);
    return { ...t, id, value: values.length ? t.best(...values) : null };
  });
  const lifts = {};
  for (const d of Object.keys(state.fitness.logs).sort())
    for (const [key, e] of Object.entries(state.fitness.logs[d].ex || {})) {
      if (!EXERCISES.some((x) => x.id === key.split('~')[0] && x.main)) continue;
      for (const s of e.sets.filter(Boolean)) {
        const value = e1rm(s.w, s.r);
        if (s.w > 0 && (!lifts[key] || value > lifts[key].value)) lifts[key] = { name: e.name, w: s.w, r: s.r, value, date: d };
      }
    }
  return { tests, lifts: Object.values(lifts) };
}
