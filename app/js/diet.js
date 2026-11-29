// Targets, food list, meal options, day totals and the weekly calorie suggestion. Pure logic.
import { FOODS, MEALS, BANNED } from './content.js';
import { addDays, diffDays, sum, round } from './util.js';
import { avg7 } from './fitness.js';

export const GOALS = { lean: ['Lean gain', 250], maintain: ['Maintain', 0], cut: ['Cut', -400] };
export const FRUIT_TARGET = 4;
export const WATER_TARGET = 3500;

export function targets(state) {
  const p = state.profile;
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'female' ? -161 : 5);
  const maintenance = bmr * p.activity;
  const formula = Math.round((maintenance + GOALS[p.goal][1]) / 10) * 10;
  const kcal = (p.kcalOverride || formula) + state.diet.calAdjust;
  const protein = Math.round((p.weight * p.ppk) / 5) * 5;
  const fat = Math.round(p.weight * p.fpk);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), maintenance: Math.round(maintenance), formula, kcal, protein, fat, carbs };
}

export function foodDb(diet) {
  const out = {};
  for (const [id, f] of Object.entries(FOODS)) out[id] = { ...f, ...diet.foods[id] };
  // Only your own foods are added: an old edit to a food that no longer ships is ignored.
  for (const [id, f] of Object.entries(diet.foods)) if (!out[id] && f.custom) out[id] = f;
  return out;
}

export const allowed = (diet, f) =>
  !!f && !f.off && (!f.toggle || !!diet.toggles[f.toggle]) && (!f.carb || !!diet.carbs[f.carb]) && !BANNED.test(f.name);

export function macros(db, items) {
  const t = { p: 0, kcal: 0, c: 0, f: 0, fruit: 0 };
  for (const [id, qty] of items)
    for (const k of Object.keys(t)) t[k] += (db[id][k] || 0) * qty;
  for (const k of Object.keys(t)) t[k] = round(t[k], 1);
  return t;
}

export function mealOptions(diet, slot) {
  const db = foodDb(diet);
  return MEALS[slot].filter((m) => m.items.every(([id]) => allowed(diet, db[id])));
}

const STAPLES = ['bread'];

export function currentMeal(diet, slot, goal) {
  const options = mealOptions(diet, slot);
  if (!options.length) return null;
  const meal = options[(diet.pick[slot] || 0) % options.length];
  const db = foodDb(diet);
  // On a cut the same meals fit the lower target by halving the carb staple; protein foods stay.
  const halve = goal === 'cut' && meal.items.some(([id]) => STAPLES.includes(id));
  const portions = meal.items.map(([id, qty]) => [id, halve && STAPLES.includes(id) ? qty / 2 : qty]);
  const items = portions.map(([id, qty]) => `${round(qty, 2)} × ${db[id].name} (${db[id].unit})`);
  return { name: halve ? `${meal.name} · half carbs` : meal.name, items, ...macros(db, portions), count: options.length };
}

export const dayLog = (diet, date) => diet.days[date]?.log || [];
export const water = (diet, date) => diet.days[date]?.water || 0;
export const dayEntry = (diet, date) => (diet.days[date] ||= { log: [], water: 0 });

export function totals(diet, date) {
  const log = dayLog(diet, date);
  return Object.fromEntries(['p', 'kcal', 'c', 'f', 'fruit'].map((k) => [k, round(sum(log, (e) => e[k] || 0), 1)]));
}

// Suggest only: the user confirms. Quiet for 7 days after any answer.
export function calorieSuggestion(state, date) {
  const { diet, fitness } = state;
  if (diet.lastAdjust && diffDays(diet.lastAdjust, date) < 7) return null;
  const [now, prev, before] = [0, 7, 14].map((n) => avg7(fitness.weights, addDays(date, -n)));
  if (now == null || prev == null) return null;
  const change = now - prev;
  const { goal, weight } = state.profile;
  if (goal === 'cut') {
    // Faster than 1% of bodyweight a week risks muscle; under 0.25% for two weeks is a stall.
    if (-change > weight * 0.01) return { delta: 150, why: `Weight is down ${round(-change, 2)} kg this week, faster than 1% of bodyweight.` };
    const slow = weight * 0.0025;
    if (before != null && -change < slow && before - prev < slow) return { delta: -150, why: 'Weight has barely moved for 2 weeks of cutting.' };
    return null;
  }
  if (change > 0.5) return { delta: -150, why: `Weight is up ${round(change, 2)} kg this week (over 0.5 kg).` };
  if (goal === 'maintain') return change < -0.5 ? { delta: 150, why: `Weight is down ${round(-change, 2)} kg this week.` } : null;
  if (before != null && change < 0.1 && prev - before < 0.1)
    return { delta: 150, why: 'Weight has risen less than 0.1 kg a week for 2 weeks.' };
  return null;
}
