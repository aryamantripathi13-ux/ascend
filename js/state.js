// The single versioned state object: defaults, migrations, backups, resets. Pure logic.
import { allocate, studyDays } from './cfa.js';
import { quests } from './game.js';
import { MODULES } from './content.js';
import { later, isDate } from './util.js';

export const SCHEMA_VERSION = 1;
export const EXAM_DATE = '2027-02-22';
export const PLAN_START = '2026-11-30';
// MIGRATIONS[n] upgrades a version-n state to n+1. Add one whenever SCHEMA_VERSION goes up.
export const MIGRATIONS = {};

export function newCfa(today, examDate = EXAM_DATE, startDate = later(today, PLAN_START)) {
  const c = { examDate, startDate, plan: {}, done: {}, rev: {}, daysOff: [], sets: [], mocks: [], bank: {}, cards: [], mistakes: [] };
  // First plan uses the whole window from the start date; later regeneration starts from today.
  c.plan = allocate(MODULES, studyDays(c, later(today, startDate)), later(today, startDate));
  return c;
}

export const newFitness = (programStart) => ({ programStart, logs: {}, swaps: {}, deloads: [], weights: [], measures: [], tests: [], court: {} });

export function defaults(today) {
  return {
    schemaVersion: SCHEMA_VERSION,
    onboarded: false,
    journeyStart: today,
    lastSaved: null,
    profile: { name: 'Addy', sex: 'male', age: 18, height: 180, weight: 83, goal: 'lean', activity: 1.6, ppk: 2, fpk: 0.9, kcalOverride: null },
    cfa: newCfa(today),
    fitness: newFitness(today),
    diet: {
      pick: {}, days: {}, foods: {},
      toggles: { curd: false, paneer: false, whey: false, cheese: false },
      carbs: { rice: true, roti: true, bread: true, oats: true },
      calAdjust: 0, lastAdjust: null, noteSeen: false,
    },
    days: {},
  };
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Adds keys a newer version introduced, without touching anything the user already has.
function fill(template, value) {
  for (const [k, v] of Object.entries(template)) {
    if (value[k] === undefined) value[k] = v;
    else if (isObject(v) && isObject(value[k]) && Object.keys(v).length) fill(v, value[k]);
  }
  return value;
}

export function migrate(stored, today) {
  if (!isObject(stored) || !Number.isInteger(stored.schemaVersion)) throw new Error('Not an ASCEND data file.');
  if (stored.schemaVersion > SCHEMA_VERSION) throw new Error('This data is from a newer version of the app. Update the app first.');
  let s = stored;
  while (s.schemaVersion < SCHEMA_VERSION) {
    s = MIGRATIONS[s.schemaVersion](s);
    s.schemaVersion++;
  }
  const base = defaults(today);
  // An existing plan must never be merged with a fresh one.
  base.cfa.plan = {};
  return fill(base, s);
}

export const makeBackup = (state, exportedAt) => JSON.stringify({ app: 'ascend', exportedAt, state });

export function readBackup(text, today) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('That file is not valid JSON.'); }
  const s = data?.state;
  if (data?.app !== 'ascend' || !isObject(s)) throw new Error('That is not an ASCEND backup file.');
  const ok = ['profile', 'cfa', 'fitness', 'diet', 'days'].every((k) => isObject(s[k]))
    && isDate(s.journeyStart) && isDate(s.cfa.examDate) && isDate(s.cfa.startDate) && isDate(s.fitness.programStart);
  if (!ok) throw new Error('That backup is incomplete or damaged. Nothing was changed.');
  return migrate(s, today);
}

// ---------- resets ----------
const count = (o) => Object.keys(o).length;

function stripGroup(state, group) {
  for (const day of Object.values(state.days)) {
    for (const [id, q] of Object.entries(day.q || {}))
      if (q.g === group) { delete day.q[id]; delete day.ov[id]; }
    if (group === 'cfa') { delete day.rev; delete day.cards; }
  }
}

export const describe = {
  today: () => ['Today’s ticks, including modules and reviews ticked today', 'Kept: food, water, workout sets, scores and every other log'],
  fitness: (s) => [
    `${count(s.fitness.logs)} logged workout days, swaps and pain flags`,
    `${s.fitness.weights.length} weigh-ins, ${s.fitness.measures.length} measurement entries`,
    `${s.fitness.tests.length} athletic test entries and ${count(s.fitness.court)} court logs (PRs go with them)`,
    'Training XP from every day',
    'Kept: CFA data, food and water logs, profile and program start date',
  ],
  cfa: (s) => [
    `${count(s.cfa.done)} completed modules and their review history`,
    `${s.cfa.sets.length} practice entries, ${s.cfa.mocks.length} mock scores, ${s.cfa.mistakes.length} mistake log items`,
    `${s.cfa.cards.length} flashcards and the imported questions for ${count(s.cfa.bank)} modules`,
    `${s.cfa.daysOff.length} days off; the schedule is rebuilt`,
    'CFA XP from every day',
    'Kept: fitness and diet data, exam date and start date',
  ],
  all: (s) => [
    'Everything: profile, fitness, diet and CFA data, XP, streaks and settings',
    `${count(s.days)} days of history`,
    'Cached app files (re-downloaded when you are online)',
  ],
};

export function resetToday(state, today) {
  const day = (state.days[today] ||= { ov: {} });
  if (day.rev) for (const [m, i] of Object.entries(day.rev)) state.cfa.rev[m] = i;
  delete day.rev;
  for (const [m, d] of Object.entries(state.cfa.done))
    if (d === today) { delete state.cfa.done[m]; delete state.cfa.rev[m]; }
  day.ov = {};
  for (const q of quests(state, today)) if (q.done && !q.module) day.ov[q.id] = false;
  day.celebrated = false;
}

export function resetFitness(state) {
  state.fitness = newFitness(state.fitness.programStart);
  stripGroup(state, 'training');
}

export function resetCfa(state, today) {
  const { examDate, startDate } = state.cfa;
  state.cfa = newCfa(today, examDate, startDate);
  stripGroup(state, 'cfa');
}
