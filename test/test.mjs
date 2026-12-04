// Self-check: node test/test.mjs
import assert from 'node:assert/strict';
import { TOPICS, MODULES, FOODS, MEALS, SLOTS, BANNED, SESSIONS, CONTACT_CAP } from '../app/js/content.js';
import * as cfa from '../app/js/cfa.js';
import * as fit from '../app/js/fitness.js';
import * as diet from '../app/js/diet.js';
import * as game from '../app/js/game.js';
import * as store from '../app/js/state.js';
import { addDays, dow, range, html } from '../app/js/util.js';
import * as todayUi from '../app/js/ui/today.js';
import * as fitnessUi from '../app/js/ui/fitness.js';
import * as dietUi from '../app/js/ui/diet.js';
import * as cfaUi from '../app/js/ui/cfa.js';
import * as statsUi from '../app/js/ui/stats.js';
import * as settingsUi from '../app/js/ui/settings.js';

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error(`FAIL ${name}\n`, e); process.exitCode = 1; }
};
const fresh = (today = '2026-11-30') => { const s = store.defaults(today); s.onboarded = true; return s; };
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- CFA ----------
test('102 modules in 10 topics, official counts', () => {
  assert.equal(MODULES.length, 102);
  assert.deepEqual(TOPICS.map((t) => `${t.id}${t.modules.length}`), ['QM11', 'EC8', 'FSA12', 'CI7', 'EQ12', 'FI19', 'DER10', 'ALT7', 'PM6', 'ETH10']);
  assert.ok(MODULES.every((m) => m.diff >= 1 && m.diff <= 3 && m.name.length > 3));
});

test('default schedule reproduces the target blocks', () => {
  const c = fresh().cfa;
  const blocks = [['QM', '2026-11-30', '2026-12-08'], ['EC', '2026-12-09', '2026-12-14'], ['FSA', '2026-12-15', '2026-12-26'],
    ['CI', '2026-12-28', '2027-01-01'], ['EQ', '2027-01-02', '2027-01-11'], ['FI', '2027-01-12', '2027-01-23'],
    ['DER', '2027-01-25', '2027-01-29'], ['ALT', '2027-01-30', '2027-01-30'], ['PM', '2027-02-01', '2027-02-02'], ['ETH', '2027-02-03', '2027-02-05']];
  for (const [id, from, to] of blocks) {
    const dates = MODULES.filter((m) => m.topic === id).map((m) => c.plan[m.id]).sort();
    assert.deepEqual([dates[0], dates.at(-1)], [from, to], id);
  }
});

test('every module is planned before practice, never on a Sunday, in study order', () => {
  for (const start of ['2026-11-29', '2026-11-30', '2026-12-16', '2027-01-20', '2027-02-02']) {
    const c = fresh(start).cfa;
    const dates = MODULES.map((m) => c.plan[m.id]);
    assert.equal(dates.filter(Boolean).length, 102, start);
    assert.ok(dates.every((d) => d < '2027-02-06' && d >= c.startDate && dow(d) !== 0), start);
    assert.deepEqual(dates, [...dates].sort(), start);
  }
});

test('practice phase: four mocks on 7, 10, 13, 16 Feb, reviews after, final three days', () => {
  const c = fresh().cfa;
  const types = Object.fromEntries(range('2027-02-06', '2027-02-23').map((d) => [d, cfa.dayType(c, d).type]));
  assert.deepEqual(Object.keys(types).filter((d) => types[d] === 'mock'), ['2027-02-07', '2027-02-10', '2027-02-13', '2027-02-16']);
  for (const d of ['2027-02-08', '2027-02-11', '2027-02-14', '2027-02-17']) assert.equal(types[d], 'review');
  assert.equal(types['2027-02-18'], 'optmock');
  assert.deepEqual(['2027-02-19', '2027-02-20', '2027-02-21'].map((d) => types[d]), ['final', 'final', 'final']);
  assert.equal(types['2027-02-22'], 'exam');
  assert.equal(types['2027-02-23'], 'after');
  assert.equal(cfa.dayType(c, '2026-12-06').type, 'catchup');
});

test('hours per day starts near 3.6 and rises when behind', () => {
  const c = fresh().cfa;
  assert.equal(cfa.hoursPerDay(c, '2026-11-30').toFixed(1), '3.6');
  assert.ok(cfa.hoursPerDay(c, '2027-01-15') > 5);
});

test('backlog, day off and rebalance', () => {
  const c = fresh().cfa;
  assert.equal(cfa.backlog(c, '2026-11-30').length, 0);
  const first = cfa.planned(c, '2026-11-30').map((m) => m.id);
  assert.ok(first.length);
  assert.deepEqual(cfa.backlog(c, '2026-12-01').map((m) => m.id), first);
  cfa.setModuleDone(c, 'QM-1', '2026-12-01');
  c.daysOff.push('2026-12-02', '2026-12-03');
  cfa.rebalance(c, '2026-12-02');
  const left = MODULES.filter((m) => !c.done[m.id]);
  assert.ok(left.every((m) => c.plan[m.id] >= '2026-12-04' && c.plan[m.id] <= '2027-02-05' && dow(c.plan[m.id]) !== 0));
  assert.equal(cfa.backlog(c, '2026-12-02').length, 0);
});

test('spaced review at +1 +3 +7 +16 +35', () => {
  const c = fresh().cfa;
  cfa.setModuleDone(c, 'QM-1', '2026-11-30');
  assert.deepEqual(cfa.dueReviews(c, '2026-11-30'), []);
  assert.deepEqual(cfa.dueReviews(c, '2026-12-01'), ['QM-1']);
  c.rev['QM-1'] = cfa.nextRevIndex(c, 'QM-1', '2026-12-01');
  assert.deepEqual(cfa.dueReviews(c, '2026-12-02'), []);
  assert.deepEqual(cfa.dueReviews(c, '2026-12-03'), ['QM-1']);
  assert.equal(cfa.nextRevIndex(c, 'QM-1', '2026-12-20'), 4);
});

test('accuracy, weak topics, readiness', () => {
  const c = fresh().cfa;
  cfa.logSet(c, '2026-12-01', 'FI-1', 10, 5);
  cfa.logSet(c, '2026-12-01', 'QM', 10, 9);
  assert.deepEqual(cfa.weakTopics(c, 2).map((t) => t.id), ['FI', 'QM']);
  const r = cfa.readiness(c);
  assert.ok(r.score >= 0 && r.score <= 100);
});

test('import accepts the schema (fenced or arrays) and rejects junk', () => {
  const one = { module: 'FI-11', questions: [{ q: 'Q?', options: ['A a', 'B b', 'C c'], answer: 'B', explanation: 'x' }, { q: 'bad', options: ['A'], answer: 'Z' }], flashcards: [{ front: 'f', back: 'b' }] };
  const r = cfa.parseImport('Notes...\n```json\n' + JSON.stringify(one) + '\n```\nmore');
  assert.equal(r.items[0].questions.length, 1);
  assert.equal(r.errors.length, 1);
  assert.equal(cfa.parseImport(JSON.stringify([one, { ...one, module: 'qm-1' }])).items.length, 2);
  for (const bad of ['', 'hello', '{', '{"module":"__proto__"}', '{"module":"ZZ-1"}', '[null]']) assert.equal(cfa.parseImport(bad).items.length, 0, bad);
  const c = fresh().cfa;
  assert.deepEqual(cfa.addImport(c, r.items, '2026-12-01'), { questions: 1, cards: 1 });
  assert.deepEqual(cfa.addImport(c, r.items, '2026-12-01'), { questions: 0, cards: 0 });
  cfa.rateCard(c.cards[0], 'good', '2026-12-01');
  assert.equal(c.cards[0].due, '2026-12-02');
});

test('prompts name the module and schema', () => {
  const p = cfa.modulePrompt('FI-11');
  assert.ok(p.includes('Learning Module 11: Yield-Based Bond Duration Measures and Properties') && p.includes('"module": "FI-11"'));
  assert.ok(cfa.drillPrompt(fresh().cfa).length > 100 && cfa.formulaPrompt('QM').includes('Quantitative'));
});

// ---------- diet ----------
test('no banned food anywhere in foods, meals or the diet screen', () => {
  const text = [...Object.values(FOODS).map((f) => f.name), ...Object.values(MEALS).flat().map((m) => m.name)];
  for (const t of text) assert.ok(!BANNED.test(t), t);
  for (const bad of ['Pineapple', 'guava juice', 'Dal fry', 'chana masala', 'Rajma', 'veg wrap', 'green peas', 'onion omelette']) assert.ok(BANNED.test(bad), bad);
  for (const fine of ['Pear', 'Dates', 'Egg', 'Chicken tikka']) assert.ok(!BANNED.test(fine), fine);
  const s = fresh();
  Object.assign(s.diet.toggles, { curd: true, paneer: true, whey: true, cheese: true });
  const page = String(dietUi.view({ state: s, today: '2026-11-30' }));
  assert.ok(!BANNED.test(page.replace(/<[^>]*>/g, ' ')));
});

test('targets and meal options respect toggles', () => {
  const s = fresh();
  assert.deepEqual([diet.targets(s).kcal, diet.targets(s).protein, diet.targets(s).fat], [3240, 165, 75]);
  const check = () => {
    for (const slot of Object.keys(SLOTS)) {
      const options = diet.mealOptions(s.diet, slot);
      assert.ok(options.length, slot);
      for (const m of options) for (const [id] of m.items) assert.ok(diet.allowed(s.diet, diet.foodDb(s.diet)[id]), `${slot} ${id}`);
    }
  };
  check();
  assert.ok(diet.mealOptions(s.diet, 'post').every((m) => !m.items.some(([id]) => id === 'whey')));
  Object.assign(s.diet.carbs, { bread: false });
  check();
});

test('default meal day hits protein, calories and fruit', () => {
  const s = fresh();
  const day = Object.keys(SLOTS).map((slot) => diet.currentMeal(s.diet, slot));
  const total = (k) => day.reduce((t, m) => t + m[k], 0);
  assert.ok(total('p') >= 165, `protein ${total('p')}`);
  assert.ok(Math.abs(total('kcal') - 3240) <= 324, `kcal ${total('kcal')}`);
  assert.ok(total('fruit') >= 4);
});

test('rice, roti and oats are gone, even for saved data', () => {
  const s = fresh();
  Object.assign(s.diet.toggles, { curd: true, paneer: true, whey: true, cheese: true });
  Object.assign(s.diet.carbs, { rice: true, roti: true, oats: true });
  s.diet.foods.rice = { p: 6, kcal: 320, c: 70, f: 1 };
  s.diet.pick = { breakfast: 9, lunch: 6, dinner: 7 };
  const gone = /(rice|roti|oats?|wraps?)/i;
  for (const t of [...Object.values(diet.foodDb(s.diet)).map((f) => f.name), ...Object.values(MEALS).flat().map((m) => m.name)]) assert.ok(!gone.test(t), t);
  for (const ui of [dietUi, settingsUi]) {
    const page = String(ui.view({ state: s, today: '2026-11-30' })).replace(/<[^>]*>/g, ' ');
    assert.ok(!gone.test(page), page.match(gone)?.[0]);
  }
  assert.ok(!gone.test(String(settingsUi.onboarding({ state: s })).replace(/<[^>]*>/g, ' ')));
});

test('on a cut the default meals fit the lower target and keep protein', () => {
  const s = fresh();
  s.profile.goal = 'cut';
  const t = diet.targets(s);
  const day = Object.keys(SLOTS).map((slot) => diet.currentMeal(s.diet, slot, 'cut'));
  const total = (k) => day.reduce((sum, m) => sum + m[k], 0);
  assert.equal(t.kcal, 2590);
  assert.ok(Math.abs(total('kcal') - t.kcal) <= t.kcal * 0.1, 'kcal ' + total('kcal'));
  assert.ok(total('p') >= t.protein && total('fruit') >= 4, 'protein ' + total('p'));
});

test('switching foods off removes them everywhere and never breaks the screen', () => {
  const s = fresh();
  s.diet.foods.chicken = { off: true };
  for (const slot of Object.keys(SLOTS)) assert.ok(diet.mealOptions(s.diet, slot).every((m) => !m.items.some(([id]) => id === 'chicken')));
  for (const id of Object.keys(FOODS)) s.diet.foods[id] = { off: true };
  assert.equal(diet.currentMeal(s.diet, 'lunch'), null);
  assert.ok(String(dietUi.view({ state: s, today: '2026-11-30' })).includes('switched off'));
});

test('calorie suggestion only suggests, in the right direction', () => {
  const s = fresh();
  const weigh = (...list) => (s.fitness.weights = list.map(([d, kg]) => ({ d, kg })));
  weigh(['2026-12-01', 83], ['2026-12-08', 83.9]);
  assert.equal(diet.calorieSuggestion(s, '2026-12-08').delta, -150);
  weigh(['2026-12-01', 83], ['2026-12-08', 83.05], ['2026-12-15', 83.1]);
  assert.equal(diet.calorieSuggestion(s, '2026-12-15').delta, 150);
  assert.equal(s.diet.calAdjust, 0);
  s.diet.lastAdjust = '2026-12-14';
  assert.equal(diet.calorieSuggestion(s, '2026-12-15'), null);
});

// ---------- fitness ----------
test('weekly jump and sprint volume stays under the cap in every phase', () => {
  for (const [p, key] of ['F', 'B', 'P'].entries()) {
    const planned = SESSIONS.flatMap((s) => s.exercises).filter((e) => e.type === 'plyo' || e.type === 'sprint').reduce((t, e) => t + e.sets[p] * e.reps[p][1], 0);
    assert.ok(planned <= CONTACT_CAP[key], `${key}: ${planned} > ${CONTACT_CAP[key]}`);
  }
});

test('heavy legs and max jumps never fall on consecutive days', () => {
  const legs = SESSIONS.map((s) => s.key.startsWith('athletic'));
  assert.ok(legs.every((x, i) => !(x && legs[(i + 1) % 7])));
});

test('deload in the exam week and the week before, about 40% less', () => {
  const s = fresh();
  assert.equal(fit.deloadReason(s, '2027-02-14'), null);
  assert.ok(fit.deloadReason(s, '2027-02-15') && fit.deloadReason(s, '2027-02-28'));
  assert.equal(fit.deloadReason(s, '2027-03-01'), null);
  const sets = (d) => fit.prescription(s, d).exercises.reduce((t, e) => t + e.sets, 0);
  const normal = sets('2027-02-08'), light = sets('2027-02-15');
  assert.ok(light / normal > 0.45 && light / normal < 0.72, `${light}/${normal}`);
});

test('double progression suggests +2.5 kg only when every set hits the top', () => {
  const s = fresh();
  const ex = () => fit.prescription(s, '2026-12-07').exercises[0];
  const first = fit.prescription(s, '2026-11-30').exercises[0];
  for (let i = 0; i < first.sets; i++) fit.logSet(s, '2026-11-30', first, i, { w: 40, r: 10 });
  assert.deepEqual(fit.suggest(s, '2026-12-07', ex()).prefill(0), { w: 42.5, r: 6 });
  s.fitness.logs['2026-11-30'].ex.incline.sets[2].r = 9;
  assert.equal(fit.suggest(s, '2026-12-07', ex()).levelUp, false);
  assert.deepEqual(fit.suggest(s, '2026-12-07', ex()).prefill(2), { w: 40, r: 9 });
});

test('stalled lifts trigger one deload after week 6', () => {
  const s = fresh();
  for (const d of ['2027-01-11', '2027-01-18', '2027-01-25'])
    for (const [offset, id] of [[0, 'incline'], [1, 'trapbar']]) {
      const date = addDays(d, offset);
      const ex = fit.prescription(s, date).exercises.find((e) => e.id === id);
      fit.logSet(s, date, ex, 0, { w: 50, r: 5 });
    }
  assert.equal(fit.checkStall(s, '2027-02-01'), true);
  assert.equal(fit.checkStall(s, '2027-02-02'), false);
  assert.ok(fit.deloadReason(s, '2027-02-05'));
});

// ---------- game ----------
test('quests: XP values, ticking and CFA module completion', () => {
  const s = fresh();
  const d = '2026-11-30';
  const xp = Object.fromEntries(game.quests(s, d).map((x) => [x.id, x.xp]));
  assert.deepEqual([xp.workout, xp.protein, xp.weigh, xp['mod:QM-1'], xp.practice], [50, 30, 20, 40, 20]);
  game.toggle(s, d, 'workout');
  game.toggle(s, d, 'mod:QM-1');
  assert.equal(s.cfa.done['QM-1'], d);
  game.snapshot(s, d);
  assert.equal(game.totalXp(s), 90);
  game.toggle(s, d, 'workout');
  game.snapshot(s, d);
  assert.equal(game.totalXp(s), 40);
});

test('basketball drills are plain ticks that complete the day’s quest', () => {
  const s = fresh();
  const d = '2026-11-30';
  const q = () => game.quests(s, d).find((x) => x.id === 'skills');
  assert.equal(q().done, false);
  for (const drill of fit.prescription(s, d).skills.drills) fit.toggleDone(s, d, drill);
  assert.equal(q().done, true);
  const court = fit.prescription(s, '2026-12-03');
  for (const ex of court.exercises) fit.toggleDone(s, '2026-12-03', ex);
  assert.equal(fit.workoutComplete(s, '2026-12-03'), true);
  assert.equal(fit.contacts(s, '2026-12-03').used, 4); // the suicides still count
});

test('easy cardio never lands on a jump day, and shrinks on deload', () => {
  const s = fresh();
  const week = range('2026-11-30', '2026-12-06').map((d) => fit.prescription(s, d));
  assert.deepEqual(week.map((p) => !!p.cardio), [true, false, true, false, true, false, true]);
  assert.ok(week.every((p) => !(p.cardio && p.session.key.startsWith('athletic'))));
  assert.equal(fit.prescription(s, '2027-02-15').cardio.minutes, 20);
  assert.ok(game.quests(s, '2026-12-01').some((x) => x.id === 'steps'));
});

test('ticking an exercise never erases typed weights', () => {
  const s = fresh();
  const d = '2026-11-30';
  const ex = fit.prescription(s, d).exercises[0];
  fit.logSet(s, d, ex, 0, { w: 40, r: 8 });
  assert.equal(fit.toggleDone(s, d, ex), true);
  assert.equal(fit.toggleDone(s, d, ex), false);
  assert.deepEqual(s.fitness.logs[d].ex.incline.sets, [{ w: 40, r: 8 }]);
  for (let i = 1; i < ex.sets; i++) fit.logSet(s, d, ex, i, { w: 40, r: 8 });
  assert.equal(fit.exerciseDone(s, d, ex), true);
});

test('calorie suggestion on a cut points the other way', () => {
  const s = fresh();
  s.profile.goal = 'cut';
  const weigh = (...kg) => (s.fitness.weights = kg.map((w, i) => ({ d: addDays('2026-12-01', i * 7), kg: w })));
  weigh(83, 81.8);
  assert.equal(diet.calorieSuggestion(s, '2026-12-08').delta, 150);
  weigh(83, 82.9, 82.8);
  assert.equal(diet.calorieSuggestion(s, '2026-12-15').delta, -150);
  weigh(83, 82.6, 82.2);
  assert.equal(diet.calorieSuggestion(s, '2026-12-15'), null);
});

test('backlog comes first, is a bonus and never lowers the day', () => {
  const today = game.quests(fresh(), '2026-12-02');
  assert.ok(today.some((q) => q.tag === 'Backlog' && q.bonus));
  assert.ok(today.findIndex((q) => q.tag === 'Backlog') < today.findIndex((q) => q.module && !q.tag));
});

test('auto quests complete from logs; recovery day has real quests', () => {
  const s = fresh();
  s.diet.days['2026-11-30'] = { log: [{ name: 'x', p: 170, kcal: 3200, fruit: 4 }], water: 3500 };
  assert.equal(game.quests(s, '2026-11-30').filter((q) => q.g === 'nutrition' && q.done).length, 4);
  const rest = game.quests(s, '2026-12-06').map((q) => q.id);
  assert.ok(['mobility', 'sleep', 'protein', 'quiz', 'ethics'].every((id) => rest.includes(id)));
});

test('streak: one freeze per week, then it breaks', () => {
  const s = fresh();
  const set = (d, done) => (s.days[d] = { ov: {}, q: { a: { g: 'training', xp: 10, done } } });
  range('2026-11-30', '2026-12-04').forEach((d) => set(d, d !== '2026-12-02'));
  assert.deepEqual([game.streak(s, '2026-12-04').current, game.streak(s, '2026-12-04').freezeUsed], [4, true]);
  assert.equal(game.streak(s, '2026-12-05').current, 4); // today not cleared yet
  assert.equal(game.streak(s, '2026-12-07').current, 0); // 5th and 6th missed, freeze already spent
  assert.equal(game.streak(s, '2026-12-07').best, 4);
});

test('levels grow on a curve and S rank needs a 30-day streak', () => {
  assert.deepEqual([game.level(0).level, game.level(100).level, game.level(240).level], [1, 2, 3]);
  const s = fresh();
  const missed = ['2026-12-21', '2026-12-22'];
  range('2026-11-30', '2027-01-20').forEach((d) => (s.days[d] = { ov: {}, q: { a: { g: 'x', xp: 600, done: !missed.includes(d) } } }));
  assert.equal(game.progress(s, '2027-01-20').rank, 'A');
  for (const d of missed) s.days[d].q.a.done = true;
  assert.equal(game.progress(s, '2027-01-20').rank, 'S');
});

test('weekly review gives one blunt focus line', () => {
  const s = fresh();
  cfa.logSet(s.cfa, '2026-12-02', 'FSA-1', 12, 7);
  for (const m of cfa.backlog(s.cfa, '2026-12-07')) cfa.setModuleDone(s.cfa, m.id, '2026-12-05');
  assert.match(game.weeklyReview(s, '2026-12-06').focus, /Financial Statement Analysis accuracy 58%/);
});

// ---------- storage ----------
function busy() {
  const s = fresh();
  const d = '2026-11-30';
  const ex = fit.prescription(s, d).exercises[0];
  fit.logSet(s, d, ex, 0, { w: 40, r: 8 });
  fit.upsert(s.fitness.weights, { d, kg: 83 });
  fit.upsert(s.fitness.tests, { d, pullups: 12 });
  s.fitness.court[d] = { zones: {}, rh: [3, 5] };
  s.diet.days[d] = { log: [{ name: 'Egg', p: 6, kcal: 70, fruit: 0 }], water: 500 };
  game.snapshot(s, d);
  game.toggle(s, d, 'mod:QM-1');
  game.toggle(s, d, 'workout');
  game.toggle(s, d, 'water');
  cfa.logSet(s.cfa, d, 'QM-1', 10, 8);
  s.cfa.mocks.push({ d, score: 61, note: '' });
  s.cfa.cards.push({ id: '1', m: 'QM-1', f: 'f', b: 'b', due: d, iv: 0, ease: 2.3 });
  game.snapshot(s, d);
  return s;
}

test('backup round trip restores everything; bad files are refused', () => {
  const s = busy();
  assert.deepEqual(store.readBackup(store.makeBackup(s, 'now'), '2027-01-01'), clone(s));
  for (const bad of ['', '{}', '{"app":"ascend","state":{}}', JSON.stringify({ app: 'ascend', state: { ...clone(s), schemaVersion: 99 } })])
    assert.throws(() => store.readBackup(bad, '2027-01-01'), bad);
});

test('migrate adds new keys without touching existing data', () => {
  const s = clone(busy());
  delete s.diet.noteSeen;
  delete s.cfa.plan['ETH-10'];
  const plan = clone(s.cfa.plan);
  const m = store.migrate(s, '2027-01-01');
  assert.equal(m.diet.noteSeen, false);
  assert.deepEqual(m.cfa.plan, plan);
  assert.equal(m.journeyStart, '2026-11-30');
});

test('reset today unticks today only and keeps logs', () => {
  const s = busy();
  const logs = clone([s.fitness, s.diet, s.cfa.sets, s.cfa.mocks]);
  store.resetToday(s, '2026-11-30');
  game.snapshot(s, '2026-11-30');
  assert.ok(game.quests(s, '2026-11-30').every((q) => !q.done));
  assert.deepEqual(clone([s.fitness, s.diet, s.cfa.sets, s.cfa.mocks]), logs);
});

test('reset fitness keeps CFA and diet', () => {
  const s = busy();
  const keep = clone([s.cfa, s.diet, s.profile]);
  store.resetFitness(s);
  assert.deepEqual([s.fitness.logs, s.fitness.weights, s.fitness.tests, s.fitness.court], [{}, [], [], {}]);
  assert.deepEqual(clone([s.cfa, s.diet, s.profile]), keep);
  assert.ok(Object.values(s.days['2026-11-30'].q).every((q) => q.g !== 'training'));
  assert.ok(s.days['2026-11-30'].q['mod:QM-1'].done);
});

test('reset CFA keeps fitness and diet', () => {
  const s = busy();
  const keep = clone([s.fitness, s.diet, s.profile]);
  store.resetCfa(s, '2026-11-30');
  assert.deepEqual([s.cfa.done, s.cfa.sets, s.cfa.mocks, s.cfa.cards], [{}, [], [], []]);
  assert.equal(Object.keys(s.cfa.plan).length, 102);
  assert.deepEqual(clone([s.fitness, s.diet, s.profile]), keep);
  assert.ok(s.days['2026-11-30'].q.workout.done);
  assert.ok(Object.values(s.days['2026-11-30'].q).every((q) => q.g !== 'cfa'));
});

// ---------- screens ----------
test('every screen renders on every kind of day and every button has a handler', () => {
  const uis = [todayUi, fitnessUi, dietUi, cfaUi, statsUi, settingsUi];
  const names = (k) => uis.flatMap((u) => Object.keys(u[k] || {}));
  for (const k of ['actions', 'forms', 'changes']) assert.equal(new Set(names(k)).size, names(k).length, `duplicate ${k}`);
  const used = { actions: new Set(), forms: new Set(), changes: new Set() };
  const collect = (page) => {
    for (const [k, attr] of [['actions', 'data-act'], ['forms', 'data-form'], ['changes', 'data-change']])
      for (const m of page.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))) used[k].add(m[1]);
  };
  const s = busy();
  cfa.addImport(s.cfa, [{ module: 'QM-1', questions: [{ q: '<img src=x onerror=1>', o: ['A', 'B'], a: 'A', x: '' }], flashcards: [] }], '2026-11-30');
  s.cfa.mistakes.push({ id: 'm', m: 'QM-1', q: '<script>x</script>', o: ['A', 'B'], a: 'A', x: '', mine: 'B', d: '2026-11-30' });
  const routes = [[todayUi, [[]]], [fitnessUi, [[], ['week'], ['preview', '0'], ['preview', '3'], ['preview', '6'], ['body']]], [dietUi, [[]]],
    [cfaUi, [[], ['modules'], ['m', 'QM-1'], ['m', 'nope'], ['practice'], ['log', 'FI'], ['mock'], ['quiz'], ['cards'], ['dash']]], [statsUi, [[]]], [settingsUi, [[]]]];
  const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-18', '2027-02-19', '2027-02-20', '2027-02-21', '2027-02-22', '2027-03-05'];
  for (const today of days)
    for (const [ui, list] of routes)
      for (const args of list) {
        const page = String(ui.view({ state: s, today, args, ui: { quiz: { items: s.cfa.mistakes, i: 0, picked: 'B', right: 0 } }, persisted: true }));
        const junk = page.match(/.{0,60}(undefined|NaN|\[object Object\]).{0,40}/s);
        assert.ok(!junk, `${today} ${args}: ${junk?.[0]}`);
        assert.ok(!page.includes('<script>') && !page.includes('<img src=x'), 'unescaped input');
        collect(page);
      }
  collect(String(settingsUi.onboarding({ state: s })));
  // browser tab vs installed app
  for (const extra of [{ canInstall: true }, { ios: true }]) {
    const page = String(todayUi.view({ state: s, today: '2026-11-30', ui: {}, ...extra }));
    assert.ok(page.includes('Get the app') && !/undefined|NaN/.test(page));
    collect(page);
  }
  assert.ok(!String(todayUi.view({ state: s, today: '2026-11-30', ui: {}, standalone: true })).includes('Get the app'));
  for (const k of Object.keys(used)) for (const name of used[k]) assert.ok(names(k).includes(name), `no handler for ${k} ${name}`);
});

test('templates escape by default', () => {
  assert.equal(String(html`<p>${'<b>"x"'}</p>`), '<p>&#60;b&#62;&#34;x&#34;</p>');
});

test('profile supplements: defaults, form save, backup round trip', () => {
  const s = fresh();
  assert.deepEqual(s.profile.supplements, ['creatine', 'multivitamin', 'fishoil', 'd3']);
  const text = String(settingsUi.view({ state: s, persisted: true })).replace(/<[^>]*>/g, ' ');
  for (const name of ['Creatine', 'Multivitamin', 'Fish oil', 'Vitamin D3 capsules']) assert.ok(text.includes(name), name);
  const data = new FormData();
  for (const [k, v] of Object.entries({ name: 'Addy', weight: 83, height: 180, age: 18, activity: 1.6, ppk: 2, fpk: 0.9, kcalOverride: '', goal: 'lean' })) data.set(k, v);
  data.append('supp', 'creatine'); data.append('supp', 'd3'); data.append('supp', 'bogus');
  const ctx = { state: s, toast() {} };
  assert.equal(settingsUi.forms.profile(ctx, data), undefined);
  assert.deepEqual(s.profile.supplements, ['creatine', 'd3']);
  const back = store.readBackup(store.makeBackup(s, '2026-11-30'), '2026-11-30');
  assert.deepEqual(back.profile.supplements, ['creatine', 'd3']);
});

test('supplements quest: lists what you take, ticks by hand, hidden when none', () => {
  const s = fresh(), d = '2026-12-01';
  const q = () => game.quests(s, d).find((x) => x.id === 'supps');
  assert.equal(q().sub, 'Creatine · Multivitamin · Fish oil · Vitamin D3 capsules');
  assert.equal(q().done, false);
  game.toggle(s, d, 'supps');
  assert.equal(q().done, true);
  game.snapshot(s, d);
  assert.equal(s.days[d].q.supps.xp, 10);
  s.profile.supplements = ['d3'];
  assert.equal(q().sub, 'Vitamin D3 capsules');
  s.profile.supplements = [];
  assert.equal(q(), undefined);
});

console.log(`${passed} checks passed${process.exitCode ? ', some FAILED' : ''}`);
