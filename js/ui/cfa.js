// CFA tab: plan, modules, practice (quiz, cards, logs, imports, prompts) and dashboard.
import { html, addDays, diffDays, fmtDate, num, range, later, round } from '../util.js';
import * as cfa from '../cfa.js';
import * as game from '../game.js';
import { TOPICS, TOPIC, MODULES, MODULE } from '../content.js';
import { panel, tabs, questRow, meter, stat, field, lineChart } from './shared.js';
import { cfaFooter, countdown } from './today.js';

const NAV = [['#cfa', 'Plan', 'plan'], ['#cfa/modules', 'Modules', 'modules'], ['#cfa/practice', 'Practice', 'practice'], ['#cfa/dash', 'Dashboard', 'dash']];
const DIFF = ['', 'Light', 'Normal', 'Heavy'];
const TYPE = { pre: 'Not started', learn: 'Learn', catchup: 'Review & catch-up', off: 'Day off', mock: 'Mock exam', review: 'Mock review', optmock: 'Optional mock / weak sets', sets: 'Weak-topic sets', final: 'Final review', exam: 'EXAM', after: '' };
const short = (d) => fmtDate(d, { day: 'numeric', month: 'short' });

const copyButton = (label, kind, arg = '') => html`<button class="btn wide" data-act="prompt" data-arg="${kind}:${arg}">${label}</button>`;

const refSelect = (id, selected) => html`<label class="field"><span>Module or topic</span><select id="${id}" name="ref">
  ${TOPICS.map((t) => html`<optgroup label="${t.name}">
    <option value="${t.id}" ${selected === t.id ? html`selected` : ''}>${t.name} (mixed set)</option>
    ${t.modules.map((m) => html`<option value="${m.id}" ${selected === m.id ? html`selected` : ''}>${m.id} ${m.name}</option>`)}
  </optgroup>`)}</select></label>`;

const logForm = (ref) => panel('Log a practice set', html`
  <form data-form="logset">${refSelect('log-ref', ref)}
    <div class="grid">${field('Attempted', 'n', '', { id: 'log-n', required: true })}${field('Correct', 'c', '', { id: 'log-c', required: true })}</div>
    <button class="btn">Save set</button></form>`, 'system');

const mockForm = (c) => panel('Log a mock score', html`
  <form data-form="mock"><div class="grid">${field('Score (%)', 'score', '', { id: 'mock-score', required: true })}${field('Note', 'note', '', { type: 'text', id: 'mock-note' })}</div>
    <button class="btn">Save mock</button></form>
  ${c.mocks.length ? html`<ul class="list">${c.mocks.map((m, i) => html`<li class="row between"><span>${short(m.d)} · <strong>${m.score}%</strong> <span class="sub">${m.note}</span></span><button class="ghost" data-act="delmock" data-arg="${i}" aria-label="Delete mock">✕</button></li>`)}</ul>` : ''}`, 'system');

function plan({ state, today, ui }) {
  const c = state.cfa;
  const quests = game.quests(state, today).filter((q) => q.g === 'cfa');
  const done = Object.keys(c.done).length;
  const next = range(later(addDays(today, 1), c.startDate), addDays(later(today, c.startDate), 14)).filter((d) => d <= c.examDate);
  const behind = cfa.backlog(c, today).length;
  return html`
    ${panel('', html`
      <p class="eyebrow">${countdown(c, today)}</p>
      <h1>${done} / ${MODULES.length} modules</h1>
      ${meter(done, MODULES.length, 'Modules done')}
      <p class="sub">Exam ${fmtDate(c.examDate, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })} · ${behind} in backlog</p>`, 'system')}
    ${panel(`Today · ${TYPE[cfa.dayType(c, today).type]}`, html`
      <ul class="quests">${quests.map((q) => questRow(q, ui.popped))}</ul>
      ${quests.length ? '' : html`<p class="sub">Nothing from CFA today.</p>`}
      ${cfaFooter(state, today)}
      <button class="ghost" data-act="rebalance">Rebalance plan</button>`)}
    ${panel('Next 14 days', html`<ul class="list">${next.map((d) => {
      const mods = cfa.planned(c, d).filter((m) => !c.done[m.id]);
      const type = cfa.dayType(c, d);
      return html`<li><strong>${fmtDate(d)}</strong> <span class="sub">${TYPE[type.type]}${type.n ? ` ${type.n}` : ''}</span>
        ${mods.map((m) => html`<a class="sub block" href="#cfa/m/${m.id}">${m.id} ${m.name}</a>`)}</li>`;
    })}</ul>`)}
    ${panel('Blocks', html`<table>${TOPICS.map((t) => {
      const dates = t.modules.map((m) => c.plan[m.id]).filter(Boolean).sort();
      return html`<tr><td>${t.name}</td><td class="sub">${dates.length ? `${short(dates[0])} – ${short(dates[dates.length - 1])}` : '—'}</td><td>${t.modules.filter((m) => c.done[m.id]).length}/${t.modules.length}</td></tr>`;
    })}
      <tr><td>Practice + mocks</td><td class="sub">${short(cfa.phases(c.examDate).practiceStart)} – ${short(addDays(cfa.phases(c.examDate).finalStart, -1))}</td><td></td></tr>
      <tr><td>Final review</td><td class="sub">${short(cfa.phases(c.examDate).finalStart)} – ${short(addDays(c.examDate, -1))}</td><td></td></tr>
    </table>
    <p class="sub">Mocks: ${cfa.MOCK_OFFSETS.map((i) => short(addDays(cfa.phases(c.examDate).practiceStart, i))).join(', ')}</p>`)}`;
}

function modules({ state }) {
  const c = state.cfa;
  return html`${TOPICS.map((t) => html`
    <details class="panel" id="t-${t.id}"><summary>${t.name} <span class="sub">${t.modules.filter((m) => c.done[m.id]).length}/${t.modules.length} · ${t.weight.join('–')}%</span></summary>
      <ul class="quests">${t.modules.map((m) => html`
        <li class="quest ${c.done[m.id] ? 'done' : ''}">
          <button class="tick" role="checkbox" aria-checked="${String(!!c.done[m.id])}" aria-label="${m.name} done" data-act="mod" data-arg="${m.id}">✓</button>
          <a class="qbody" href="#cfa/m/${m.id}"><span class="qtitle">LM${m.n} ${m.name}</span>
            <span class="sub">${c.done[m.id] ? `Done ${short(c.done[m.id])}` : c.plan[m.id] ? `Planned ${short(c.plan[m.id])}` : ''} · ${DIFF[m.diff]}</span></a>
        </li>`)}</ul>
    </details>`)}`;
}

function modulePage({ state, args }) {
  const m = MODULE[args[1]];
  if (!m) return html`<p>Unknown module. <a href="#cfa/modules">All modules</a></p>`;
  const c = state.cfa;
  const acc = cfa.moduleAccuracy(c, m.id);
  const done = c.done[m.id];
  const bank = c.bank[m.id]?.length || 0;
  const cards = c.cards.filter((x) => x.m === m.id).length;
  return html`
    ${panel('', html`
      <p class="eyebrow">${TOPIC[m.topic].name} · LM${m.n} · ${m.id}</p>
      <h1>${m.name}</h1>
      <p class="sub">${DIFF[m.diff]} · ${done ? `Studied ${fmtDate(done)}` : `Planned ${c.plan[m.id] ? fmtDate(c.plan[m.id]) : '—'}`}</p>
      ${done ? html`<p class="sub">Reviews: ${cfa.INTERVALS.map((n, i) => `${i < (c.rev[m.id] || 0) ? '✓' : '○'} ${short(addDays(done, n))}`).join('  ')}</p>` : ''}
      <p class="sub">Accuracy: ${acc.n ? `${Math.round(acc.pct)}% (${acc.c}/${acc.n})` : 'no sets yet'}</p>
      <button class="btn wide ${done ? 'on' : ''}" data-act="mod" data-arg="${m.id}">${done ? '✓ Studied · undo' : 'Mark as studied'}</button>
      <p class="sub">Study the notes and the LES content, then log a practice set.</p>`, 'system')}
    ${panel('Claude', html`<p class="sub">Paste into Claude with computer access to your Learning Ecosystem, then import the JSON it returns.</p>
      ${copyButton('Copy Claude prompt', 'module', m.id)}<a class="btn wide" href="#cfa/practice">Import its JSON</a>`)}
    ${bank || cards ? panel('Built-in practice', html`
      ${bank ? html`<button class="btn wide" data-act="quiz" data-arg="${m.id}">Practice ${bank} questions</button>` : ''}
      ${cards ? html`<a class="btn wide" href="#cfa/cards">${cards} flashcards</a>` : ''}`) : ''}
    ${logForm(m.id)}`;
}

function practice({ state, today, ui }) {
  const c = state.cfa;
  const banked = Object.keys(c.bank).filter((id) => c.bank[id].length).sort();
  const due = cfa.dueCards(c, today).length;
  return html`
    ${panel('Practice in the app', html`
      ${banked.length ? html`
        <button class="btn wide" data-act="quiz" data-arg="weak">Weak topics first (20 questions)</button>
        <button class="btn wide" data-act="quiz" data-arg="all">Cumulative quiz (20 questions)</button>
        <label class="field"><span>One module</span><select id="quiz-module" data-change="quizmodule"><option value="">Choose…</option>${banked.map((id) => html`<option value="${id}">${id} ${MODULE[id]?.name} (${c.bank[id].length})</option>`)}</select></label>`
        : html`<p class="sub">No questions yet. Copy a module’s Claude prompt, then import the JSON below.</p>`}
      <a class="btn wide" href="#cfa/cards">Flashcards: ${due} due</a>`, 'system')}
    ${logForm('QM-1')}
    ${mockForm(c)}
    ${panel('Import questions and flashcards', html`
      <form data-form="import">
        <label class="field"><span>Paste JSON</span><textarea id="import-text" name="json" rows="5" placeholder='{ "module": "FI-11", "questions": [...], "flashcards": [...] }'></textarea></label>
        <button class="btn">Import pasted JSON</button>
      </form>
      <label class="field"><span>Or upload a .json file</span><input type="file" id="import-file" accept=".json,.txt,application/json" data-change="importfile"></label>
      ${ui.importErrors?.length ? html`<ul class="warn">${ui.importErrors.map((e) => html`<li>${e}</li>`)}</ul>` : ''}`)}
    ${panel('Claude prompts', html`
      <label class="field"><span>Mock review: paste your wrong answers (logged mistakes are added)</span><textarea id="wrong-text" rows="4"></textarea></label>
      ${copyButton('Copy mock review prompt', 'mock')}
      ${copyButton('Copy weak-topic drill prompt', 'drill')}
      <label class="field"><span>Formula sheet topic</span><select id="formula-topic">${TOPICS.map((t) => html`<option value="${t.id}">${t.name}</option>`)}</select></label>
      ${copyButton('Copy formula sheet prompt', 'formula')}`)}
    ${panel(`Mistake log (${c.mistakes.length})`, c.mistakes.length ? html`
      <button class="btn wide" data-act="quiz" data-arg="mistakes">Redo mistakes</button>
      ${c.mistakes.slice().reverse().map((q) => html`<details id="x-${q.id}"><summary>${q.m} · ${q.q}</summary>
        <ul>${q.o.map((o) => html`<li>${o}</li>`)}</ul>
        <p class="sub">You said ${q.mine}. Correct: ${q.a}.</p><p>${q.x}</p>
        <button class="ghost" data-act="fixed" data-arg="${q.id}">Remove from log</button></details>`)}`
      : html`<p class="sub">Wrong answers from in-app practice land here.</p>`)}`;
}

function quiz({ ui }) {
  const z = ui.quiz;
  if (!z) return html`<p>No quiz running. <a href="#cfa/practice">Start one</a></p>`;
  const q = z.items[z.i];
  if (!q) return panel('Set finished', html`<p class="huge">${z.right}/${z.items.length}</p><p class="sub">Saved to accuracy. Wrong answers are in the mistake log.</p><a class="btn wide" href="#cfa/practice">Done</a>`, 'system');
  return panel(`Question ${z.i + 1} of ${z.items.length} · ${q.m}`, html`
    <p>${q.q}</p>
    ${q.o.map((option, i) => {
      const letter = 'ABCD'[i];
      const cls = !z.picked ? '' : letter === q.a ? 'right' : letter === z.picked ? 'wrong' : '';
      return html`<button class="option ${cls}" data-act="answer" data-arg="${letter}">${option}${cls === 'right' ? ' ✓' : cls === 'wrong' ? ' ✗' : ''}</button>`;
    })}
    ${z.picked ? html`<p><strong>${z.picked === q.a ? 'Correct.' : `Wrong. Answer: ${q.a}.`}</strong> ${q.x}</p><button class="btn wide" data-act="nextq">Next</button>` : ''}`, 'system');
}

function cards({ state, today, ui }) {
  const due = cfa.dueCards(state.cfa, today);
  const card = due[0];
  if (!card) return panel('Flashcards', html`<p>No cards due.</p><a class="btn wide" href="#cfa/practice">Back to practice</a>`);
  return panel(`${due.length} due · ${card.m}`, html`
    <p class="card-front">${card.f}</p>
    ${ui.flip === card.id ? html`<hr><p>${card.b}</p>
      <div class="grid three">${['again', 'good', 'easy'].map((r) => html`<button class="btn" data-act="rate" data-arg="${r}">${r[0].toUpperCase() + r.slice(1)}</button>`)}</div>`
      : html`<button class="btn wide" data-act="flip" data-arg="${card.id}">Show answer</button>`}`, 'system');
}

function dash({ state }) {
  const c = state.cfa;
  const r = cfa.readiness(c);
  const acc = cfa.topicAccuracy(c);
  const mocks = [...c.mocks].sort((a, b) => a.d.localeCompare(b.d));
  const band = (p) => (p < 60 ? ['bad', 'weak'] : p <= 70 ? ['mid', 'borderline'] : ['good', 'strong']);
  return html`
    ${panel('Readiness (unofficial)', html`<p><span class="huge">${r.score}</span> <span class="sub">/ 100</span></p>
      <div class="grid three">${stat('Coverage', `${Math.round(100 * r.coverage)}%`)}${stat('Accuracy', `${Math.round(100 * r.accuracy)}%`)}${stat('Mocks', `${Math.round(100 * r.mock)}%`)}</div>
      <p class="sub">40% coverage by exam weight, 30% accuracy and 30% last two mocks, each against ${cfa.SAFE_SCORE}%.</p>`, 'system')}
    ${panel(`Coverage · ${Object.keys(c.done).length}/${MODULES.length} modules`, html`${TOPICS.map((t) => {
      const n = t.modules.filter((m) => c.done[m.id]).length;
      return html`<div class="row between"><span>${t.name}</span><span class="sub">${n}/${t.modules.length} · weight ${t.weight.join('–')}%</span></div>${meter(n, t.modules.length, t.name)}`;
    })}`)}
    ${panel('Accuracy by topic', html`${acc.map((a) => html`
      <div class="row between"><span>${a.topic.name}</span><span class="sub">${a.pct == null ? 'no data' : `${Math.round(a.pct)}% ${band(a.pct)[1]} · ${a.n} q`}</span></div>
      ${meter(a.pct || 0, 100, `${a.topic.name} accuracy`, a.pct == null ? '' : band(a.pct)[0])}`)}
      <p class="sub">Red below 60%, amber 60–70%, green above 70%.</p>`)}
    ${panel('Mock scores', html`${lineChart(mocks.map((m) => ({ x: m.d, y: m.score })), { label: 'Mock scores', unit: '%', ref: cfa.SAFE_SCORE, refLabel: '70% safe zone (unofficial)', digits: 0 })}`)}`;
}

export function view(ctx) {
  const [sub] = ctx.args;
  const pages = {
    modules, practice, dash, quiz, cards,
    m: modulePage,
    log: ({ args }) => logForm(args[1]),
    mock: ({ state }) => mockForm(state.cfa),
  };
  const key = { m: 'modules', log: 'practice', mock: 'practice', quiz: 'practice', cards: 'practice' }[sub] || (pages[sub] ? sub : 'plan');
  return html`${tabs(NAV, key)}${(pages[sub] || plan)(ctx)}`;
}

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function quizItems(c, source) {
  if (source === 'mistakes') return shuffle(c.mistakes.slice()).slice(0, 20);
  const pool = Object.entries(c.bank).flatMap(([m, list]) => (source === 'all' || source === 'weak' || source === m ? list.map((q) => ({ ...q, m })) : []));
  shuffle(pool);
  if (source === 'weak') {
    const order = cfa.weakTopics(c, TOPICS.length).map((t) => t.id);
    pool.sort((a, b) => order.indexOf(cfa.topicOf(a.m)) - order.indexOf(cfa.topicOf(b.m)));
  }
  return pool.slice(0, 20);
}

export const actions = {
  mod(ctx, id) {
    const c = ctx.state.cfa;
    const when = c.done[id];
    if (!when) { cfa.setModuleDone(c, id, ctx.today); ctx.vibrate(); return; }
    cfa.setModuleDone(c, id, null);
    delete ctx.state.days[when]?.q?.[`mod:${id}`];
  },
  rebalance(ctx) {
    const c = ctx.state.cfa;
    ctx.confirm({
      title: 'Rebalance the plan?',
      list: ['All unfinished modules are spread over the remaining days before the practice phase', 'The backlog is cleared into that new plan'],
      ok: 'Rebalance',
      run: () => {
        cfa.rebalance(c, ctx.today);
        const h = cfa.hoursPerDay(c, ctx.today);
        const noDays = diffDays(ctx.today, cfa.phases(c.examDate).learnEnd) < 0;
        ctx.toast(`${h.toFixed(1)} h/day needed.${h > 5 || noDays ? ' Warning: you are falling behind.' : ''}`);
      },
    });
  },
  prompt(ctx, arg) {
    const [kind, id] = arg.split(':');
    const read = (el) => document.getElementById(el)?.value || '';
    const text = {
      module: () => cfa.modulePrompt(id),
      mock: () => cfa.mockPrompt(read('wrong-text'), ctx.state.cfa.mistakes),
      drill: () => cfa.drillPrompt(ctx.state.cfa),
      formula: () => cfa.formulaPrompt(read('formula-topic')),
    }[kind]();
    ctx.copy(text);
  },
  quiz(ctx, source) {
    const items = quizItems(ctx.state.cfa, source);
    if (!items.length) return ctx.toast('No questions there yet.');
    ctx.ui.quiz = { items, i: 0, picked: null, right: 0 };
    ctx.go('#cfa/quiz');
  },
  answer(ctx, letter) {
    const z = ctx.ui.quiz;
    const q = z?.items[z.i];
    if (!q || z.picked) return;
    const c = ctx.state.cfa;
    const right = letter === q.a;
    z.picked = letter;
    z.right += right ? 1 : 0;
    cfa.logSet(c, ctx.today, q.m, 1, right ? 1 : 0, 'app');
    c.mistakes = c.mistakes.filter((x) => !(x.m === q.m && x.q === q.q));
    if (!right) c.mistakes.push({ id: `${q.m}-${Date.now()}`, m: q.m, q: q.q, o: q.o, a: q.a, x: q.x, mine: letter, d: ctx.today });
    game.relog(ctx.state, ctx.today, 'practice', 'weakset');
    ctx.vibrate();
  },
  nextq(ctx) {
    ctx.ui.quiz.i++;
    ctx.ui.quiz.picked = null;
    scrollTo(0, 0);
  },
  fixed(ctx, id) {
    ctx.state.cfa.mistakes = ctx.state.cfa.mistakes.filter((x) => x.id !== id);
  },
  flip(ctx, id) {
    ctx.ui.flip = id;
  },
  rate(ctx, rating) {
    const c = ctx.state.cfa;
    const card = cfa.dueCards(c, ctx.today)[0];
    if (!card) return;
    cfa.rateCard(card, rating, ctx.today);
    // "Again" goes to the back of today's queue.
    c.cards.push(...c.cards.splice(c.cards.indexOf(card), 1));
    const day = (ctx.state.days[ctx.today] ||= { ov: {} });
    day.cards = (day.cards || 0) + 1;
    game.relog(ctx.state, ctx.today, 'cards');
    ctx.ui.flip = null;
    ctx.vibrate();
  },
  delmock(ctx, i) {
    ctx.confirm({
      title: 'Delete this mock score?', list: [`${ctx.state.cfa.mocks[+i].score}% on ${fmtDate(ctx.state.cfa.mocks[+i].d)}`], ok: 'Delete',
      run: () => ctx.state.cfa.mocks.splice(+i, 1),
    });
  },
};

function runImport(ctx, text) {
  const { items, errors } = cfa.parseImport(text);
  ctx.ui.importErrors = errors;
  const added = cfa.addImport(ctx.state.cfa, items, ctx.today);
  if (!added.questions && !added.cards) return errors.length ? 'Nothing imported. See the notes under the import box.' : 'Nothing new in that file.';
  ctx.toast(`Imported ${added.questions} questions and ${added.cards} flashcards.`);
}

export const forms = {
  logset(ctx, data) {
    const ref = data.get('ref'), n = num(data.get('n')), c = num(data.get('c'));
    if (!MODULE[ref] && !TOPIC[ref]) return 'Pick a module or topic.';
    if (!Number.isInteger(n) || !Number.isInteger(c) || n < 1 || c > n) return 'Correct can’t exceed attempted.';
    cfa.logSet(ctx.state.cfa, ctx.today, ref, n, c);
    game.relog(ctx.state, ctx.today, 'practice', 'weakset');
    ctx.toast(`Saved: ${round((100 * c) / n)}% on ${ref}.`);
  },
  mock(ctx, data) {
    const score = num(data.get('score'));
    if (score == null || score > 100) return 'Score must be 0–100.';
    ctx.state.cfa.mocks.push({ d: ctx.today, score, note: String(data.get('note') || '').trim() });
    game.relog(ctx.state, ctx.today, 'mock');
    ctx.toast('Mock saved.');
  },
  import(ctx, data) {
    return runImport(ctx, String(data.get('json') || ''));
  },
};

export const changes = {
  quizmodule(ctx, el) {
    if (el.value) actions.quiz(ctx, el.value);
  },
  async importfile(ctx, el) {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    if (file.size > 2e6) return ctx.toast('That file is too large.');
    const error = runImport(ctx, await file.text());
    if (error) ctx.toast(error);
  },
};
