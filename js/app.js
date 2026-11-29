// Shell: load, render by hash route, delegate events, save after every change.
import * as db from './db.js';
import * as game from './game.js';
import { backlog } from './cfa.js';
import { migrate, defaults, makeBackup, SCHEMA_VERSION } from './state.js';
import { html, iso } from './util.js';
import * as today_ from './ui/today.js';
import * as fitness from './ui/fitness.js';
import * as diet from './ui/diet.js';
import * as cfa from './ui/cfa.js';
import * as stats from './ui/stats.js';
import * as settings from './ui/settings.js';

const pages = { today: today_, fitness, diet, cfa, stats, settings };
const modules = Object.values(pages);
const all = (key) => Object.assign({}, ...modules.map((m) => m[key] || {}));
const actions = all('actions'), forms = all('forms'), changes = all('changes');

const $ = (s) => document.querySelector(s);
const view = $('#view');
let state, today = iso(), persisted = false, shown = '', installPrompt = null;

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const route = () => {
  const [page, ...args] = location.hash.slice(1).split('/');
  return { page: pages[page] ? page : 'today', args };
};

const ctx = {
  ui: {},
  get state() { return state; },
  get today() { return today; },
  get persisted() { return persisted; },
  get args() { return route().args; },
  get standalone() { return standalone(); },
  get canInstall() { return !!installPrompt; },
  get ios() { return ios(); },
  async install() {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = null; // Chrome allows one use per event
    await prompt.prompt();
  },
  go(hash) { if (location.hash === hash) render(); else location.hash = hash; },
  toast,
  confirm,
  copy,
  exportBackup,
  deleteAll,
  requestPersist,
  vibrate() { navigator.vibrate?.(20); },
  replaceState(next) { state = next; ctx.ui = {}; save(); ctx.go('#today'); render(); toast('Backup restored.'); },
};

// ---------- rendering ----------
const isDirty = (el) =>
  el.tagName === 'SELECT' ? [...el.options].some((o) => o.selected !== o.defaultSelected)
    : el.type !== 'file' && el.type !== 'checkbox' && el.value !== el.defaultValue;

function render() {
  if (!state) return;
  const { page } = route();
  const key = state.onboarded ? location.hash : 'onboarding';
  const same = key === shown;
  // Keep half-typed input, open sections, focus and scroll across re-renders of the same screen.
  const drafts = same ? [...view.querySelectorAll('input[id], textarea[id], select[id]')].filter(isDirty).map((el) => [el.id, el.value]) : [];
  const open = same ? new Map([...view.querySelectorAll('details[id]')].map((d) => [d.id, d.open])) : new Map();
  const focus = same && document.activeElement?.closest('#view') ? selectorFor(document.activeElement) : null;
  const y = scrollY;
  let body;
  try {
    body = state.onboarded ? pages[page].view(ctx) : settings.onboarding(ctx);
  } catch (e) {
    console.error(e);
    body = html`<section class="panel"><h2>This screen failed to load</h2><p>${e.message}</p><p>Your data is safe. <button class="btn" data-act="export">Export backup</button></p></section>`;
  }
  view.classList.toggle('enter', !same); // animate new screens only, never a tick
  view.innerHTML = String(body);
  for (const [id, value] of drafts) { const el = document.getElementById(id); if (el) el.value = value; }
  for (const d of view.querySelectorAll('details[id]')) if (open.has(d.id)) d.open = open.get(d.id);
  if (focus) view.querySelector(focus)?.focus({ preventScroll: true });
  scrollTo(0, same ? y : 0);
  shown = key;
  ctx.ui.popped = null;
  $('#nav').hidden = $('#gear').hidden = !state.onboarded;
  for (const a of document.querySelectorAll('#nav a')) a.toggleAttribute('aria-current', a.getAttribute('href') === `#${page}`);
  showSaved();
}

const selectorFor = (el) =>
  el.id ? `#${CSS.escape(el.id)}` : el.dataset.act ? `[data-act="${el.dataset.act}"]${el.dataset.arg != null ? `[data-arg="${CSS.escape(el.dataset.arg)}"]` : ''}` : null;

// ---------- saving ----------
let saveFailed = false;
function showSaved() {
  const text = saveFailed ? 'save failed' : settings.savedAgo(state.lastSaved);
  const el = $('#savestate');
  el.textContent = state.onboarded ? `Saved ${text}` : '';
  if (saveFailed) el.textContent = 'Save failed';
  el.classList.toggle('bad', saveFailed);
  const inline = $('#saved');
  if (inline) inline.textContent = text;
}

function save() {
  state.lastSaved = new Date().toISOString();
  if (state.onboarded) game.snapshot(state, today);
  return db.set('state', state).then(
    () => { saveFailed = false; showSaved(); },
    (e) => { saveFailed = true; showSaved(); toast(`Could not save: ${e?.message || e}. Export a backup now.`); },
  );
}

// Runs a change, saves it, repaints and announces level-ups and full clears.
async function commit(change) {
  const before = state.onboarded ? game.progress(state, today) : null;
  const result = await change();
  save();
  render();
  if (!before || !state.onboarded) return result;
  const after = game.progress(state, today);
  const stats_ = game.statsFor(state, today);
  const day = state.days[today];
  if (stats_.pct === 1 && !day.celebrated) {
    day.celebrated = true;
    save();
    cleared(stats_, after, before);
  } else if (after.level > before.level)
    overlay('Level up', `Level ${after.level}`, after.rank !== before.rank ? `Rank ${after.rank} unlocked.` : 'Keep stacking days.');
  return result;
}

function cleared(s, now, before) {
  const left = backlog(state.cfa, today).length;
  const line = left ? `Today’s list is done. ${left} backlog module${left > 1 ? 's' : ''} still waiting.`
    : now.streak.current > 1 ? `${now.streak.current} days in a row. Same standard tomorrow.`
      : 'Everything on the list, done. Tomorrow is the part that counts.';
  const up = now.level > before.level ? ` Level ${now.level}.${now.rank !== before.rank ? ` Rank ${now.rank} unlocked.` : ''}` : '';
  overlay('Day cleared', `+${s.xp} XP`, line + up);
}

// ---------- dialogs and toasts ----------
function overlay(title, big, line) {
  const d = $('#modal');
  d.innerHTML = String(html`<div class="celebrate"><p class="eyebrow">${title}</p><p class="huge">${big}</p><p>${line}</p><button class="btn wide" value="close">Continue</button></div>`);
  d.onclick = (e) => { if (e.target.closest('button')) d.close(); };
  if (!d.open) d.showModal();
}

function confirm({ title, list = [], ok, run, word, danger, exportFirst }) {
  const d = $('#modal');
  d.innerHTML = String(html`
    <h2>${title}</h2>
    <ul>${list.map((x) => html`<li>${x}</li>`)}</ul>
    ${exportFirst ? html`<button class="btn wide" value="export">Export backup first</button>` : ''}
    ${word ? html`<label class="field"><span>Type ${word} to confirm</span><input id="confirm-word" autocomplete="off" autocapitalize="characters"></label>` : ''}
    <div class="row"><button class="ghost grow" value="cancel">Cancel</button><button class="btn grow ${danger ? 'danger' : ''}" value="ok" ${word ? html`disabled` : ''}>${ok}</button></div>`);
  d.oninput = (e) => { if (word) d.querySelector('[value=ok]').disabled = e.target.value.trim() !== word; };
  d.onclick = (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.value === 'export') return void exportBackup();
    d.close();
    if (button.value === 'ok') commit(run);
  };
  if (!d.open) d.showModal();
}

let toastTimer;
function toast(message, onTap) {
  const el = $(onTap ? '#update' : '#toast');
  el.textContent = message;
  el.hidden = false;
  if (onTap) el.onclick = () => { el.hidden = true; onTap(); };
  else { clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 4000); }
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Prompt copied.');
  } catch {
    const d = $('#modal');
    d.innerHTML = String(html`<h2>Copy this prompt</h2><textarea id="copy-text" rows="12" readonly>${text}</textarea><button class="btn wide">Close</button>`);
    d.onclick = (e) => { if (e.target.closest('button')) d.close(); };
    d.showModal();
    d.querySelector('textarea').select();
  }
}

// ---------- data ----------
async function exportBackup() {
  const name = `ascend-backup-${today}.json`;
  const file = new File([makeBackup(state, new Date().toISOString())], name, { type: 'application/json' });
  // Installed iOS web apps handle the share sheet far better than a download link.
  if (ios() && navigator.canShare?.({ files: [file] }))
    return navigator.share({ files: [file] }).catch(() => {});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Backup downloaded.');
}

async function deleteAll() {
  await db.wipe();
  // Swap memory at once so no later save can bring the old data back.
  state = defaults(today);
  ctx.ui = {};
  location.hash = '';
  const online = await fetch('./index.html', { cache: 'no-store' }).then((r) => r.ok, () => false);
  // Offline: keep the cached app files so it still opens. They hold no personal data.
  if (!online) return;
  for (const key of await caches.keys()) if (key.startsWith('ascend-')) await caches.delete(key);
  await (await navigator.serviceWorker?.getRegistration())?.unregister();
  location.replace(location.pathname);
  await new Promise(() => {}); // the page is reloading
}

async function requestPersist() {
  persisted = !!(await navigator.storage?.persisted?.()) || !!(await navigator.storage?.persist?.());
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('#view [data-act]');
  if (!el || !actions[el.dataset.act]) return;
  e.preventDefault();
  commit(() => actions[el.dataset.act](ctx, el.dataset.arg, el));
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const data = new FormData(form);
  commit(() => {
    const error = forms[form.dataset.form](ctx, data, form);
    if (error) toast(error);
    else form.reset();
  });
});

document.addEventListener('change', (e) => {
  const el = e.target.closest('#view [data-change]');
  if (el) commit(() => changes[el.dataset.change](ctx, el));
});

addEventListener('hashchange', render);
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; render(); });
addEventListener('appinstalled', () => { installPrompt = null; toast('Installed. Open ASCEND from its icon.'); });

// A new day starts when the date changes, including while the app was in the background.
function rollover() {
  if (!state || iso() === today) return false;
  today = iso();
  ctx.ui = {};
  save();
  render();
  return true;
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !state) return;
  // Another open copy may have saved newer data; adopt it before this one can overwrite it.
  const stored = await db.get('state').catch(() => null);
  if (stored?.lastSaved > (state.lastSaved || '')) { state = migrate(stored, iso()); render(); }
  if (!rollover()) showSaved();
});
setInterval(() => { if (!rollover() && state) showSaved(); }, 30000);

// ---------- start ----------
async function serviceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  let accepted = false;
  const offer = (worker) => toast('Update available, tap to refresh', () => { accepted = true; worker.postMessage('skipWaiting'); });
  if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const worker = reg.installing;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
    });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (accepted) location.reload(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}

async function start() {
  let stored;
  try {
    stored = await db.get('state');
    // Keep an untouched copy before any migration rewrites the data.
    if (stored && stored.schemaVersion < SCHEMA_VERSION) await db.set(`backup-v${stored.schemaVersion}`, stored);
    state = stored ? migrate(structuredClone(stored), today) : defaults(today);
  } catch (e) {
    // Never fall back to a blank state here: saving it would overwrite real data.
    view.innerHTML = String(html`<section class="panel"><h2>Could not open your data</h2><p>${e?.message || e}</p><p>Nothing was changed. Close other tabs and reopen. Private browsing blocks storage.</p>${stored ? html`<button class="btn" id="rescue">Download raw data</button>` : ''}</section>`);
    $('#rescue')?.addEventListener('click', () => { state = stored; exportBackup(); state = undefined; });
    return serviceWorker().catch(console.error);
  }
  if (state.onboarded) save();
  render();
  await requestPersist().catch(() => {});
  if (route().page === 'settings') render();
  await serviceWorker().catch(console.error);
}
start();
