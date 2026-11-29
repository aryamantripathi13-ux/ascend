// CFA schedule, backlog, spaced review, accuracy, readiness, imports and Claude prompts. Pure logic.
import { MODULES, MODULE, TOPICS, TOPIC } from './content.js';
import { addDays, diffDays, dow, later, range, sum, avg } from './util.js';

export const INTERVALS = [1, 3, 7, 16, 35];
export const MOCK_OFFSETS = [1, 4, 7, 10];
const OPTIONAL_MOCK = 12;
export const SAFE_SCORE = 70;
// 300 h over the 84 default days, split by calendar days: 68 learning, 16 practice.
export const LEARN_HOURS = (300 * 68) / 84;
export const PRACTICE_HOURS = 300 - LEARN_HOURS;

export const phases = (exam) => ({
  practiceStart: addDays(exam, -16),
  finalStart: addDays(exam, -3),
  learnEnd: addDays(exam, -17),
});

export const studyDays = (cfa, from) =>
  range(from, phases(cfa.examDate).learnEnd).filter((d) => dow(d) !== 0 && !cfa.daysOff.includes(d));

const topicDiff = Object.fromEntries(TOPICS.map((t) => [t.id, sum(t.modules, (m) => m.diff)]));
const share = (m) => (TOPIC[m.topic].days * m.diff) / topicDiff[m.topic];

// Each module owns a slice of the default timeline; slices are rescaled onto the days available,
// so the default start reproduces the topic blocks and a late start compresses them proportionally.
export function allocate(modules, days, fallback) {
  const plan = {};
  const total = sum(modules, share);
  let before = 0;
  for (const m of modules) {
    const mid = before + share(m) / 2;
    plan[m.id] = days.length ? days[Math.min(days.length - 1, Math.floor((mid / total) * days.length))] : fallback;
    before += share(m);
  }
  return plan;
}

// Redistributes unfinished modules from `from`; a day that already has work done keeps its load.
export function rebalance(cfa, from) {
  let start = later(from, cfa.startDate);
  if (Object.values(cfa.done).includes(start)) start = addDays(start, 1);
  const left = MODULES.filter((m) => !cfa.done[m.id]);
  Object.assign(cfa.plan, allocate(left, studyDays(cfa, start), start));
  return cfa;
}

export function dayType(cfa, date) {
  const { practiceStart, finalStart } = phases(cfa.examDate);
  if (date > cfa.examDate) return { type: 'after' };
  if (date === cfa.examDate) return { type: 'exam' };
  if (date < cfa.startDate) return { type: 'pre' };
  if (cfa.daysOff.includes(date)) return { type: 'off' };
  if (date >= finalStart) return { type: 'final', i: diffDays(finalStart, date) };
  if (date >= practiceStart) {
    const i = diffDays(practiceStart, date);
    if (MOCK_OFFSETS.includes(i)) return { type: 'mock', n: MOCK_OFFSETS.indexOf(i) + 1 };
    if (MOCK_OFFSETS.includes(i - 1)) return { type: 'review' };
    if (i === OPTIONAL_MOCK) return { type: 'optmock' };
    return { type: 'sets', i: Math.floor(i / 3) };
  }
  return { type: dow(date) === 0 ? 'catchup' : 'learn' };
}

export const planned = (cfa, date) => MODULES.filter((m) => cfa.plan[m.id] === date);
export const backlog = (cfa, date) => MODULES.filter((m) => !cfa.done[m.id] && cfa.plan[m.id] < date);

export function hoursPerDay(cfa, date) {
  const left = sum(MODULES.filter((m) => !cfa.done[m.id]), (m) => m.diff);
  const moduleHours = (LEARN_HOURS * left) / sum(MODULES, (m) => m.diff);
  const from = later(date, cfa.startDate);
  const { learnEnd } = phases(cfa.examDate);
  const open = (to) => range(from, to).filter((d) => !cfa.daysOff.includes(d)).length;
  if (from <= learnEnd) return moduleHours / Math.max(1, open(learnEnd));
  const days = open(addDays(cfa.examDate, -1));
  return (moduleHours + PRACTICE_HOURS * Math.min(1, days / 16)) / Math.max(1, days);
}

// ---------- spaced review ----------
export function dueReviews(cfa, date, limit = 3) {
  return Object.keys(cfa.done)
    .map((id) => ({ id, i: cfa.rev[id] || 0 }))
    .filter((r) => r.i < INTERVALS.length)
    .map((r) => ({ ...r, due: addDays(cfa.done[r.id], INTERVALS[r.i]) }))
    .filter((r) => r.due <= date)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, limit)
    .map((r) => r.id);
}
// A late review jumps to the next interval still in the future, so it isn't due again tomorrow.
export function nextRevIndex(cfa, id, date) {
  let i = (cfa.rev[id] || 0) + 1;
  while (i < INTERVALS.length && addDays(cfa.done[id], INTERVALS[i]) <= date) i++;
  return i;
}

export function setModuleDone(cfa, id, date) {
  if (date) cfa.done[id] = date;
  else delete cfa.done[id];
  delete cfa.rev[id];
}

// ---------- accuracy and readiness ----------
export function logSet(cfa, date, ref, n, c, src = 'manual') {
  const same = src === 'app' && cfa.sets.find((s) => s.d === date && s.ref === ref && s.src === 'app');
  if (same) { same.n += n; same.c += c; } else cfa.sets.push({ d: date, ref, n, c, src });
}
export function accuracy(sets) {
  const n = sum(sets, (s) => s.n), c = sum(sets, (s) => s.c);
  return { n, c, pct: n ? (100 * c) / n : null };
}
export const topicOf = (ref) => ref.split('-')[0];
export const topicAccuracy = (cfa) =>
  TOPICS.map((t) => ({ topic: t, ...accuracy(cfa.sets.filter((s) => topicOf(s.ref) === t.id)) }));
export const moduleAccuracy = (cfa, id) => accuracy(cfa.sets.filter((s) => s.ref === id));

const weightOf = (t) => (t.weight[0] + t.weight[1]) / 2;
const ranked = (cfa) =>
  topicAccuracy(cfa).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101) || weightOf(b.topic) - weightOf(a.topic));
// Lowest logged accuracy first; untested topics follow, heaviest exam weight first.
export const weakTopics = (cfa, k = 3) => ranked(cfa).slice(0, k).map((a) => a.topic);

export function readiness(cfa) {
  const total = sum(TOPICS, weightOf);
  const coverage = sum(TOPICS, (t) => (weightOf(t) * t.modules.filter((m) => cfa.done[m.id]).length) / t.modules.length) / total;
  const acc = sum(topicAccuracy(cfa), (a) => (a.pct == null ? 0 : weightOf(a.topic) * Math.min(1, a.pct / SAFE_SCORE))) / total;
  const recent = [...cfa.mocks].sort((a, b) => a.d.localeCompare(b.d)).slice(-2).map((m) => m.score);
  const mock = recent.length ? Math.min(1, avg(recent) / SAFE_SCORE) : 0;
  return { coverage, accuracy: acc, mock, score: Math.round(40 * coverage + 30 * acc + 30 * mock) };
}

// ---------- flashcards ----------
export const dueCards = (cfa, date) => cfa.cards.filter((c) => c.due <= date);
export function rateCard(card, rating, date) {
  if (rating === 'again') {
    card.iv = 0;
    card.ease = Math.max(1.3, card.ease - 0.2);
  } else if (rating === 'good') card.iv = card.iv ? Math.round(card.iv * card.ease) : 1;
  else {
    card.iv = card.iv ? Math.round(card.iv * card.ease * 1.3) : 3;
    card.ease += 0.15;
  }
  card.due = addDays(date, card.iv);
}

// ---------- import ----------
const text = (v) => typeof v === 'string' && v.trim().length > 0 && v.length < 5000;

export function parseImport(input) {
  const fenced = [...input.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]).filter((s) => /"module"/.test(s));
  let chunks = fenced;
  if (!chunks.length) {
    const start = input.search(/[[{]/);
    chunks = start < 0 ? [] : [input.slice(start, Math.max(input.lastIndexOf('}'), input.lastIndexOf(']')) + 1)];
  }
  const items = [], errors = [];
  for (const chunk of chunks) {
    let data;
    try { data = JSON.parse(chunk); } catch (e) { errors.push(`Not valid JSON: ${e.message}`); continue; }
    for (const block of [].concat(data)) {
      const id = String(block?.module || '').toUpperCase();
      if (!Object.hasOwn(MODULE, id)) { errors.push(`Unknown module "${block?.module}". Use IDs like FI-11.`); continue; }
      const item = { module: id, questions: [], flashcards: [] };
      [].concat(block.questions || []).forEach((q, i) => {
        const answer = String(q?.answer || '').trim().toUpperCase().slice(0, 1);
        const at = answer ? 'ABCD'.indexOf(answer) : -1;
        if (text(q?.q) && Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4 && q.options.every(text) && at >= 0 && at < q.options.length)
          item.questions.push({ q: q.q, o: q.options, a: answer, x: text(q.explanation) ? q.explanation : '' });
        else errors.push(`${id} question ${i + 1} skipped: needs q, 2–4 options and an answer letter.`);
      });
      [].concat(block.flashcards || []).forEach((c, i) => {
        if (text(c?.front) && text(c?.back)) item.flashcards.push({ f: c.front, b: c.back });
        else errors.push(`${id} flashcard ${i + 1} skipped: needs front and back.`);
      });
      items.push(item);
    }
  }
  if (!chunks.length) errors.push('No JSON found in that text.');
  return { items, errors };
}

export function addImport(cfa, items, date) {
  let questions = 0, cards = 0;
  for (const item of items) {
    const bank = (cfa.bank[item.module] ||= []);
    for (const q of item.questions) if (!bank.some((x) => x.q === q.q)) { bank.push(q); questions++; }
    for (const c of item.flashcards)
      if (!cfa.cards.some((x) => x.m === item.module && x.f === c.f)) {
        const id = `${item.module}-${date}-${cfa.cards.length}`;
        cfa.cards.push({ id, m: item.module, f: c.f, b: c.b, due: date, iv: 0, ease: 2.3 });
        cards++;
      }
  }
  return { questions, cards };
}

// ---------- Claude prompts ----------
const schema = (id) =>
  `{ "module": "${id}", "questions": [{ "q": "...", "options": ["A ...","B ...","C ..."], "answer": "B", "explanation": "..." }], "flashcards": [{ "front": "...", "back": "..." }] }`;

export const modulePrompt = (id) => {
  const m = MODULE[id], t = TOPIC[m.topic];
  return `Open my CFA Institute Learning Ecosystem in the browser and go to 2027 Level I → ${t.name} → Learning Module ${m.n}: ${m.name}. Using only that module's content and its LOS: (1) write concise exam-focused notes organised LOS by LOS, with every formula, its variables explained, and a worked example for each calculation (include BA II Plus keystrokes where relevant); (2) list common traps and exam-favourite concepts; (3) write 15 exam-style MCQs (3 options, A/B/C, like the real exam) with answers and full explanations, mixed difficulty; (4) make 15 flashcards. Also output the questions and flashcards as JSON in this exact schema: ${schema(id)}. Then save everything as a document titled 'CFA L1 — ${t.name} — LM${m.n} — ${m.name}'.`;
};

export const mockPrompt = (wrong, mistakes) => {
  const logged = mistakes.slice(-30).map((q, i) => `${i + 1}. [${q.m}] ${q.q}\n${q.o.join('\n')}\nMy answer: ${q.mine}. Correct: ${q.a}.`);
  return `I am preparing for the 2027 CFA Level I exam. Below are questions I got wrong. For each one: explain why the correct answer is right, why mine is wrong, the trap I likely fell into, and the topic and learning module it tests. Then write a 20-question drill set (3 options, A/B/C) aimed at those weaknesses, plus flashcards for the concepts I missed. Output the drill as JSON, one object per module inside a single array, using this schema with real module IDs (${TOPICS.map((t) => t.id).join(', ')} followed by the module number, e.g. FI-11): [${schema('FI-11')}]\n\nWrong answers:\n${[wrong.trim(), ...logged].filter(Boolean).join('\n\n') || '(paste them here)'}`;
};

export const drillPrompt = (cfa) => {
  const weak = ranked(cfa).slice(0, 3);
  const list = weak.map((a) => `${a.topic.name} (${a.pct == null ? 'no data yet' : `${Math.round(a.pct)}% on ${a.n} questions`})`);
  return `I am preparing for the 2027 CFA Level I exam. My three weakest topics are: ${list.join('; ')}. Using my CFA Institute Learning Ecosystem (2027 Level I) in the browser, write a 30-question exam-style drill (10 per topic, 3 options A/B/C, mixed difficulty) with full explanations, plus 5 flashcards per topic on the most tested ideas. Output as a JSON array, one object per learning module used, in this schema: [${schema(`${weak[0].topic.id}-1`)}]`;
};

export const formulaPrompt = (topicId) => {
  const t = TOPIC[topicId];
  return `Using my CFA Institute Learning Ecosystem in the browser, go to 2027 Level I → ${t.name}. Make a compact formula sheet covering every learning module in the topic: each formula, its variables, when to use it, a one-line worked example, BA II Plus keystrokes where relevant, and the common trap. Order it by learning module and keep it printable. Save it as a document titled 'CFA L1 — ${t.name} — Formula sheet'.`;
};
