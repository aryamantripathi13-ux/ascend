// Settings (profile, food, CFA, program, data) and first-launch onboarding.
import { html, fmtDate, num, isDate } from '../util.js';
import * as diet from '../diet.js';
import * as cfa from '../cfa.js';
import * as store from '../state.js';
import { BANNED, FOODS, SUPPLEMENTS } from '../content.js';
import { panel, field, skyline, installSteps } from './shared.js';

const DAIRY = { curd: 'Curd / yogurt', paneer: 'Paneer', whey: 'Whey protein', cheese: 'Cheese' };
const CARBS = { bread: 'Bread' };

const check = (name, label, on, change) => html`<label class="check"><input type="checkbox" id="${change ? 'k' : 'o'}-${name}" name="${name}" ${on ? html`checked` : ''}
  ${change ? html`data-change="${change}" data-arg="${name}"` : ''}><span>${label}</span></label>`;

export const savedAgo = (iso) => {
  if (!iso) return 'not saved yet';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`;
};

export function onboarding(ctx) {
  const { state } = ctx;
  const p = state.profile;
  return html`
    <header class="hero">${skyline()}<div><span class="eyebrow">System online</span><span class="huge">ASCEND</span></div></header>
    ${ctx.standalone ? '' : panel('Get the app first', installSteps(ctx), 'banner')}
    <p>Two missions: your body and CFA Level I. Confirm these and start.</p>
    <form data-form="onboard">
      ${panel('You', html`
        ${field('Name', 'name', p.name, { type: 'text', required: true })}
        <div class="grid three">${field('Weight (kg)', 'weight', p.weight, { required: true })}${field('Height (cm)', 'height', p.height, { required: true })}${field('Age', 'age', p.age, { required: true })}</div>`, 'system')}
      ${panel('CFA exam', field('Exam date', 'exam', state.cfa.examDate, { type: 'date', required: true }), 'system')}
      ${panel('Carb staples', html`<div class="grid">${Object.entries(CARBS).map(([k, label]) => check(k, label, state.diet.carbs[k]))}</div>`, 'system')}
      ${panel('Optional dairy', html`<div class="grid">${Object.entries(DAIRY).map(([k, label]) => check(k, label, state.diet.toggles[k]))}</div>`, 'system')}
      <button class="btn wide big">Start Day 1</button>
    </form>
    <label class="field"><span>Have a backup? Restore it instead</span><input type="file" id="onboard-import" accept=".json,application/json" data-change="restore"></label>`;
}

const section = (id, title, body) => html`<details class="panel" id="s-${id}"><summary>${title}</summary>${body}</details>`;

const foodForm = (id, f) => html`
  <form data-form="food" class="food"><input type="hidden" name="id" value="${id}">
    <div class="row between"><strong>${f.name}</strong><span class="sub">${f.unit}</span></div>
    <div class="grid four">${[['p', 'Protein'], ['kcal', 'kcal'], ['c', 'Carbs'], ['f', 'Fat']].map(([k, label]) => field(label, k, f[k], { id: `food-${id}-${k}` }))}</div>
    <label class="check"><input type="checkbox" id="food-${id}-on" name="on" ${f.off ? '' : html`checked`}><span>Allowed</span></label>
    <div class="row"><button class="ghost">Save</button>${f.custom ? html`<button type="button" class="ghost danger" data-act="delfood" data-arg="${id}">Delete</button>` : ''}</div>
  </form>`;

export function view(ctx) {
  const { state, persisted } = ctx;
  const p = state.profile, d = state.diet, c = state.cfa;
  const t = diet.targets(state);
  const goal = diet.GOALS[p.goal];
  return html`
    <h1>Settings</h1>
    ${d.noteSeen ? '' : panel('One note on food', html`<p>You eat no vegetables, so fruit is your fibre and micronutrient source. ${p.supplements.includes('multivitamin') ? 'Your multivitamin helps cover the gaps.' : 'Consider asking a doctor whether you should take a multivitamin.'}</p><button class="ghost" data-act="noteseen">Got it</button>`, 'banner')}
    ${section('profile', 'Profile and targets', html`
      <form data-form="profile">
        ${field('Name', 'name', p.name, { type: 'text', required: true })}
        <div class="grid">
          ${field('Weight (kg)', 'weight', p.weight)}${field('Height (cm)', 'height', p.height)}${field('Age', 'age', p.age)}
          <label class="field"><span>Goal</span><select id="f-goal" name="goal">${Object.entries(diet.GOALS).map(([k, [label, n]]) => html`<option value="${k}" ${k === p.goal ? html`selected` : ''}>${label} (${n >= 0 ? '+' : ''}${n})</option>`)}</select></label>
          ${field('Activity factor', 'activity', p.activity)}${field('Protein g/kg', 'ppk', p.ppk)}${field('Fat g/kg', 'fpk', p.fpk)}${field('Calorie override (blank = formula)', 'kcalOverride', p.kcalOverride)}
        </div>
        <h3>Supplements I take</h3>
        <div class="grid">${Object.entries(SUPPLEMENTS).map(([k, label]) => html`<label class="check"><input type="checkbox" id="supp-${k}" name="supp" value="${k}" ${p.supplements.includes(k) ? html`checked` : ''}><span>${label}</span></label>`)}</div>
        <button class="btn">Save profile</button>
      </form>
      <div class="calc">
        <p>BMR (Mifflin-St Jeor) = 10×${p.weight} + 6.25×${p.height} − 5×${p.age} ${p.sex === 'female' ? '− 161' : '+ 5'} = <strong>${t.bmr}</strong></p>
        <p>× activity ${p.activity} = <strong>${t.maintenance}</strong>, ${goal[1] >= 0 ? '+' : '−'}${Math.abs(goal[1])} (${goal[0].toLowerCase()}) = <strong>${t.formula}</strong></p>
        <p>${p.kcalOverride ? `Override ${p.kcalOverride}. ` : ''}Weekly adjustments ${d.calAdjust >= 0 ? '+' : ''}${d.calAdjust} → <strong>${t.kcal} kcal</strong></p>
        <p>Protein ${p.ppk} g/kg = <strong>${t.protein} g</strong> · Fat ${p.fpk} g/kg = <strong>${t.fat} g</strong> · Carbs (rest) = <strong>${t.carbs} g</strong></p>
        ${d.calAdjust ? html`<button class="ghost" data-act="clearadjust">Clear adjustments</button>` : ''}
      </div>`)}
    ${section('food', 'Food list', html`
      <h3>Carb staples</h3><div class="grid">${Object.entries(CARBS).map(([k, label]) => check(k, label, d.carbs[k], 'carb'))}</div>
      <h3>Optional dairy</h3><div class="grid">${Object.entries(DAIRY).map(([k, label]) => check(k, label, d.toggles[k], 'dairy'))}</div>
      <h3>Add a food</h3>
      <form data-form="newfood">
        <div class="grid">${field('Name', 'name', '', { type: 'text', required: true, id: 'nf-name' })}${field('Unit (e.g. 1 bowl)', 'unit', '', { type: 'text', id: 'nf-unit' })}
          ${field('Protein (g)', 'p', '', { id: 'nf-p' })}${field('kcal', 'kcal', '', { id: 'nf-kcal' })}${field('Carbs (g)', 'c', '', { id: 'nf-c' })}${field('Fat (g)', 'f', '', { id: 'nf-f' })}</div>
        ${check('fruit', 'Counts as a fruit serving', false)}<button class="btn">Add food</button>
      </form>
      <details id="foodedit"><summary>Edit foods and macros</summary>${Object.entries(diet.foodDb(d)).map(([id, f]) => foodForm(id, f))}</details>`)}
    ${section('cfa', 'CFA', html`
      <form data-form="cfadates">
        <div class="grid">${field('Exam date', 'exam', c.examDate, { type: 'date', required: true })}${field('Start date', 'start', c.startDate, { type: 'date', required: true })}</div>
        <button class="btn">Save and regenerate schedule</button>
      </form>
      <button class="ghost" data-act="regen">Regenerate schedule</button>`)}
    ${section('program', 'Training program', html`<p class="sub">Started ${fmtDate(state.fitness.programStart)}.</p><button class="ghost" data-act="restart">Restart from week 1</button>`)}
    ${panel('Data', html`
      <p class="sub">Last saved: <span id="saved">${savedAgo(state.lastSaved)}</span> · Storage ${persisted ? 'protected from eviction' : 'not marked persistent, so keep backups'}</p>
      <button class="btn wide" data-act="export">Export backup</button>
      <label class="field"><span>Import backup (.json)</span><input type="file" id="settings-import" accept=".json,application/json" data-change="restore"></label>
      <button class="btn wide" data-act="reset" data-arg="today">Reset today</button>
      <button class="btn wide" data-act="reset" data-arg="fitness">Reset Fitness progress</button>
      <button class="btn wide" data-act="reset" data-arg="cfa">Reset CFA progress</button>
      <button class="btn wide danger" data-act="reset" data-arg="all">Delete ALL data</button>`, 'system')}
    ${panel('App', ctx.standalone ? html`<p class="sub">Installed. Export a backup weekly; phones can clear app storage.</p>` : installSteps(ctx))}`;
}

const body = (data) => {
  const weight = num(data.get('weight')), height = num(data.get('height')), age = num(data.get('age'));
  const name = String(data.get('name') || '').trim();
  if (!name) return { error: 'Enter your name.' };
  if (!(weight >= 30 && weight <= 250)) return { error: 'Weight should be 30–250 kg.' };
  if (!(height >= 120 && height <= 230)) return { error: 'Height should be 120–230 cm.' };
  if (!(age >= 13 && age <= 90)) return { error: 'Age should be 13–90.' };
  return { name, weight, height, age };
};

const titles = { today: 'Reset today?', fitness: 'Reset Fitness progress?', cfa: 'Reset CFA progress?', all: 'Delete ALL data?' };

export const actions = {
  export: (ctx) => ctx.exportBackup(),
  noteseen(ctx) { ctx.state.diet.noteSeen = true; },
  clearadjust(ctx) { ctx.state.diet.calAdjust = 0; ctx.state.diet.lastAdjust = null; },
  delfood(ctx, id) {
    delete ctx.state.diet.foods[id];
  },
  regen(ctx) {
    cfa.rebalance(ctx.state.cfa, ctx.today);
    ctx.toast(`Schedule regenerated: ${cfa.hoursPerDay(ctx.state.cfa, ctx.today).toFixed(1)} h/day.`);
  },
  restart(ctx) {
    ctx.confirm({
      title: 'Restart the program from week 1?', ok: 'Restart',
      list: ['Today becomes week 1, day 1', 'Stall deloads are cleared', 'Workout logs, PRs and body stats are kept'],
      run: () => { ctx.state.fitness.programStart = ctx.today; ctx.state.fitness.deloads = []; },
    });
  },
  reset(ctx, what) {
    ctx.confirm({
      title: titles[what], list: store.describe[what](ctx.state), exportFirst: true, danger: true,
      ok: what === 'all' ? 'Delete everything' : 'Reset', word: what === 'all' ? 'DELETE' : null,
      run: () => {
        if (what === 'all') return ctx.deleteAll();
        if (what === 'today') store.resetToday(ctx.state, ctx.today);
        if (what === 'fitness') store.resetFitness(ctx.state);
        if (what === 'cfa') store.resetCfa(ctx.state, ctx.today);
        ctx.toast('Reset done.');
      },
    });
  },
};

export const forms = {
  onboard(ctx, data) {
    const me = body(data);
    if (me.error) return me.error;
    const exam = data.get('exam');
    if (!isDate(exam) || exam <= ctx.today) return 'Pick an exam date after today.';
    const s = ctx.state;
    Object.assign(s.profile, me);
    for (const k of Object.keys(CARBS)) s.diet.carbs[k] = data.has(k);
    for (const k of Object.keys(DAIRY)) s.diet.toggles[k] = data.has(k);
    s.cfa = store.newCfa(ctx.today, exam);
    s.fitness = store.newFitness(ctx.today);
    s.journeyStart = ctx.today;
    s.onboarded = true;
    ctx.requestPersist();
    ctx.go('#today');
  },
  profile(ctx, data) {
    const me = body(data);
    if (me.error) return me.error;
    const [activity, ppk, fpk] = ['activity', 'ppk', 'fpk'].map((k) => num(data.get(k)));
    if (!(activity >= 1.2 && activity <= 2.2)) return 'Activity factor should be 1.2–2.2.';
    if (!(ppk >= 1 && ppk <= 3)) return 'Protein should be 1–3 g/kg.';
    if (!(fpk >= 0.5 && fpk <= 2)) return 'Fat should be 0.5–2 g/kg.';
    const raw = String(data.get('kcalOverride') || '').trim();
    const kcalOverride = raw ? num(raw) : null;
    if (raw && !(kcalOverride >= 1500 && kcalOverride <= 6000)) return 'Calorie override should be 1500–6000, or blank.';
    const supplements = Object.keys(SUPPLEMENTS).filter((k) => data.getAll('supp').includes(k));
    Object.assign(ctx.state.profile, me, { supplements, activity, ppk, fpk, kcalOverride, goal: diet.GOALS[data.get('goal')] ? data.get('goal') : 'lean' });
    ctx.toast('Profile saved.');
  },
  food(ctx, data) {
    const id = data.get('id');
    const v = Object.fromEntries(['p', 'kcal', 'c', 'f'].map((k) => [k, num(data.get(k))]));
    if (Object.values(v).includes(null)) return 'All four macros need a number.';
    ctx.state.diet.foods[id] = { ...ctx.state.diet.foods[id], ...v, off: !data.has('on') };
    ctx.toast(`${FOODS[id]?.name || ctx.state.diet.foods[id].name} saved.`);
  },
  newfood(ctx, data) {
    const name = String(data.get('name') || '').trim();
    if (!name) return 'Give the food a name.';
    if (BANNED.test(name)) return 'That isn’t on your food list.';
    const v = Object.fromEntries(['p', 'kcal', 'c', 'f'].map((k) => [k, num(data.get(k) || 0)]));
    if (Object.values(v).includes(null)) return 'Macros must be numbers.';
    ctx.state.diet.foods[`custom-${Date.now()}`] = {
      name, unit: String(data.get('unit') || '').trim() || '1 serving', ...v, fruit: data.has('fruit') ? 1 : 0, custom: true,
    };
    ctx.toast(`${name} added.`);
  },
  cfadates(ctx, data) {
    const exam = data.get('exam'), start = data.get('start');
    if (!isDate(exam) || !isDate(start) || start >= exam) return 'The start date must be before the exam date.';
    Object.assign(ctx.state.cfa, { examDate: exam, startDate: start });
    cfa.rebalance(ctx.state.cfa, ctx.today);
    ctx.toast(`Saved: ${cfa.hoursPerDay(ctx.state.cfa, ctx.today).toFixed(1)} h/day needed.`);
  },
};

export const changes = {
  carb(ctx, el) { ctx.state.diet.carbs[el.dataset.arg] = el.checked; },
  dairy(ctx, el) { ctx.state.diet.toggles[el.dataset.arg] = el.checked; },
  async restore(ctx, el) {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    if (file.size > 2e7) return ctx.toast('That file is too large.');
    let next;
    try { next = store.readBackup(await file.text(), ctx.today); } catch (e) { return ctx.toast(e.message); }
    ctx.confirm({
      title: 'Replace everything with this backup?', ok: 'Restore backup', danger: true,
      exportFirst: ctx.state.onboarded,
      list: [`Backup last saved: ${next.lastSaved ? new Date(next.lastSaved).toLocaleString() : 'unknown'}`, `${Object.keys(next.days).length} days of history`, 'Current data on this device is overwritten'],
      run: () => ctx.replaceState(next),
    });
  },
};
