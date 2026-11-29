// Diet tab: targets, water, quick add, meal slots and today's log.
import { html, num, round } from '../util.js';
import * as diet from '../diet.js';
import * as game from '../game.js';
import { SLOTS, BANNED } from '../content.js';
import { panel, meter, field } from './shared.js';

const QUICK = [['+1 egg', 'egg', 1], ['+2 eggs', 'egg', 2], ['+250 ml milk', 'milk', 1], ['+100 g chicken', 'chicken', 1],
  ['+1 fruit', 'fruit', 1], ['+1 plate rice', 'rice', 1], ['+2 roti', 'roti', 2]];

export function view({ state, today }) {
  const d = state.diet;
  const t = diet.targets(state);
  const have = diet.totals(d, today);
  const water = diet.water(d, today);
  const db = diet.foodDb(d);
  const log = diet.dayLog(d, today);
  const tip = diet.calorieSuggestion(state, today);
  return html`
    ${panel('', html`
      <p class="eyebrow">Protein</p>
      <p><span class="huge">${Math.round(have.p)}</span> <span class="sub">/ ${t.protein} g</span></p>
      ${meter(have.p, t.protein, 'Protein', 'big')}
      <div class="row between"><span>Calories</span><span class="sub">${Math.round(have.kcal)} / ${t.kcal} kcal</span></div>
      ${meter(have.kcal, t.kcal, 'Calories', have.kcal > t.kcal * 1.1 ? 'over' : '')}
      <p class="sub">Carbs ${Math.round(have.c)} / ${t.carbs} g · Fat ${Math.round(have.f)} / ${t.fat} g</p>
      <div class="row between"><span>Fruit servings</span><span class="sub">${round(have.fruit, 1)} / ${diet.FRUIT_TARGET}</span></div>
      ${meter(have.fruit, diet.FRUIT_TARGET, 'Fruit servings')}
      <div class="row between"><span>Water</span><span class="sub">${round(water / 1000, 1)} / 3.5 L</span></div>
      ${meter(water, diet.WATER_TARGET, 'Water')}
      <div class="row"><button class="btn grow" data-act="water" data-arg="500">+500 ml</button><button class="ghost" data-act="water" data-arg="-500" aria-label="Remove 500 ml">−500</button></div>`, 'system')}
    ${tip ? panel('Calorie check', html`<p>${tip.why} Suggestion: <strong>${tip.delta > 0 ? '+' : ''}${tip.delta} kcal</strong> a day.</p>
      <div class="row"><button class="btn grow" data-act="adjust" data-arg="${tip.delta}">Apply</button><button class="ghost" data-act="adjust" data-arg="0">Not now</button></div>`, 'banner') : ''}
    ${panel('Quick add', html`
      <div class="chips">
        ${QUICK.filter(([, id]) => diet.allowed(d, db[id])).map(([label, id, q]) => html`<button class="chip" data-act="quick" data-arg="${id}:${q}">${label}</button>`)}
        ${['banana', 'apple'].every((id) => diet.allowed(d, db[id])) ? html`<button class="chip" data-act="quick" data-arg="banana:1,apple:1">+ fruit bowl</button>` : ''}
      </div>
      <form data-form="addfood" class="row">
        <label class="field grow"><span>Any food</span><select id="f-food" name="food">
          ${Object.entries(db).filter(([, f]) => diet.allowed(d, f)).map(([id, f]) => html`<option value="${id}">${f.name} (${f.unit})</option>`)}
        </select></label>
        ${field('Qty', 'qty', 1)}<button class="btn">Add</button>
      </form>
      <details id="custom"><summary>Custom entry</summary>
        <form data-form="customentry">
          ${field('Name', 'name', '', { type: 'text', required: true, id: 'ce-name' })}
          <div class="grid">${field('Protein (g)', 'p', '', { id: 'ce-p' })}${field('Calories', 'kcal', '', { id: 'ce-kcal' })}${field('Fruit servings', 'fruit', '', { id: 'ce-fruit' })}</div>
          <button class="btn">Add entry</button>
        </form>
      </details>`)}
    <h2 class="heading">Meal plan</h2>
    ${Object.entries(SLOTS).map(([slot, label]) => {
      const eaten = log.find((e) => e.slot === slot);
      const m = diet.currentMeal(d, slot, state.profile.goal);
      if (!eaten && !m) return panel(label, html`<p class="sub">Every option here uses a food you switched off. Use quick add, or turn foods back on in Settings.</p>`);
      return html`<section class="panel meal ${eaten ? 'done' : ''}">
        <p class="eyebrow">${label}</p>
        <h3>${eaten ? eaten.name : m.name}</h3>
        <p class="sub">${Math.round((eaten || m).p)} g protein · ${Math.round((eaten || m).kcal)} kcal</p>
        ${eaten ? '' : html`<p class="sub">${m.items.join(' + ')}</p>`}
        <div class="row">
          <button class="btn grow ${eaten ? 'on' : ''}" data-act="ate" data-arg="${slot}">${eaten ? '✓ Eaten · undo' : 'Ate it'}</button>
          ${eaten ? '' : html`<button class="ghost" data-act="mswap" data-arg="${slot}" aria-label="Swap ${label}">Swap</button>`}
        </div>
      </section>`;
    })}
    ${panel('Today’s log', log.length ? html`<ul class="list">${log.map((e, i) => html`
      <li class="row between"><span>${e.name}<span class="sub">${Math.round(e.p)} g · ${Math.round(e.kcal)} kcal</span></span>
      <button class="ghost" data-act="unlog" data-arg="${i}" aria-label="Remove ${e.name}">✕</button></li>`)}</ul>` : html`<p class="sub">Nothing logged yet.</p>`)}`;
}

function add(ctx, entry) {
  diet.dayEntry(ctx.state.diet, ctx.today).log.push(entry);
  game.relog(ctx.state, ctx.today, 'protein', 'kcal', 'fruit');
  ctx.vibrate();
}
function addFoods(ctx, items) {
  const db = diet.foodDb(ctx.state.diet);
  const name = items.map(([id, q]) => `${q} × ${db[id].name}`).join(' + ');
  add(ctx, { name, ...diet.macros(db, items) });
}

export const actions = {
  quick(ctx, arg) {
    addFoods(ctx, arg.split(',').map((x) => x.split(':')).map(([id, q]) => [id, +q]));
  },
  water(ctx, arg) {
    const day = diet.dayEntry(ctx.state.diet, ctx.today);
    day.water = Math.max(0, day.water + Number(arg));
    game.relog(ctx.state, ctx.today, 'water');
    ctx.vibrate();
  },
  ate(ctx, slot) {
    const log = diet.dayEntry(ctx.state.diet, ctx.today).log;
    const i = log.findIndex((e) => e.slot === slot);
    if (i >= 0) return void log.splice(i, 1);
    const meal = diet.currentMeal(ctx.state.diet, slot, ctx.state.profile.goal);
    if (!meal) return;
    const { name, p, kcal, c, f, fruit } = meal;
    add(ctx, { slot, name, p, kcal, c, f, fruit });
  },
  mswap(ctx, slot) {
    const d = ctx.state.diet;
    d.pick[slot] = ((d.pick[slot] || 0) + 1) % (diet.currentMeal(d, slot)?.count || 1);
  },
  unlog(ctx, i) {
    diet.dayEntry(ctx.state.diet, ctx.today).log.splice(+i, 1);
  },
  adjust(ctx, delta) {
    ctx.state.diet.calAdjust += Number(delta);
    ctx.state.diet.lastAdjust = ctx.today;
    ctx.toast(+delta ? `Calorie target is now ${diet.targets(ctx.state).kcal}.` : 'Left unchanged.');
  },
};

export const forms = {
  addfood(ctx, data) {
    const id = data.get('food'), qty = num(data.get('qty'));
    if (!diet.allowed(ctx.state.diet, diet.foodDb(ctx.state.diet)[id])) return 'Pick a food from the list.';
    if (!qty || qty > 50) return 'Enter a quantity above 0.';
    addFoods(ctx, [[id, qty]]);
  },
  customentry(ctx, data) {
    const name = String(data.get('name') || '').trim();
    if (!name) return 'Give the entry a name.';
    if (BANNED.test(name)) return 'That isn’t on your food list.';
    const [p, kcal, fruit] = ['p', 'kcal', 'fruit'].map((k) => num(data.get(k) || 0));
    if (p == null || kcal == null || fruit == null) return 'Numbers only.';
    add(ctx, { name, p, kcal, c: 0, f: 0, fruit });
  },
};
