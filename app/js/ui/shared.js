// Shared view pieces: panels, quest rows, meters and charts.
import { html, fmtDate, round } from '../util.js';

export const panel = (title, body, cls = '') =>
  html`<section class="panel ${cls}">${title ? html`<h2>${title}</h2>` : ''}${body}</section>`;

export const tabs = (items, current) =>
  html`<nav class="seg" aria-label="Sections">${items.map(([href, label, key]) =>
    html`<a href="${href}" class="${key === current ? 'on' : ''}">${label}</a>`)}</nav>`;

export const questRow = (q, popped) => html`
  <li class="quest ${q.done ? 'done' : ''} ${popped === q.id ? 'pop' : ''}">
    <button class="tick" role="checkbox" aria-checked="${String(q.done)}" aria-label="${q.title}" data-act="tick" data-arg="${q.id}">✓</button>
    <a class="qbody" href="${q.href || '#today'}">
      <span class="qtitle">${q.title}${q.tag ? html` <em class="tag">${q.tag}</em>` : ''}</span>
      ${q.sub ? html`<span class="sub">${q.sub}</span>` : ''}
    </a>
    <span class="xp">+${q.xp}</span>
  </li>`;

export const meter = (value, max, label, cls = '') => html`
  <div class="meter ${cls} ${value >= max ? 'full' : ''}" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${Math.round(value)}">
    <i style="width:${Math.min(100, max ? (100 * value) / max : 0)}%"></i>
  </div>`;

// Shown only when running in a browser tab; the installed app has no address bar.
export function installSteps({ canInstall, ios, state }) {
  return html`
    <p>Install ASCEND to run it full screen, with no address bar.</p>
    ${canInstall ? html`<button class="btn wide" data-act="install">Install app</button>`
      : ios ? html`<ol><li>Open this page in Safari</li><li>Tap Share → <strong>Add to Home Screen</strong></li><li>Open ASCEND from the new icon</li></ol>`
        : html`<ol><li>Delete any ASCEND shortcut you already made</li><li>In Chrome tap ⋮ → <strong>Add to Home screen</strong></li><li>Choose <strong>Install</strong>, not “Create shortcut”</li></ol>`}
    ${ios && state.onboarded ? html`<p class="warn">On iPhone the installed app can start empty. Export a backup here, then restore it on the app’s first screen.</p><button class="ghost" data-act="export">Export backup</button>` : ''}`;
}

export const stat = (label, value, note) =>
  html`<div class="stat"><span class="num">${value}</span><span class="sub">${label}</span>${note ? html`<span class="sub">${note}</span>` : ''}</div>`;

export const field = (label, name, value, attrs = {}) => {
  const type = attrs.type || 'number';
  return html`
  <label class="field"><span>${label}</span>
    <input id="${attrs.id || `f-${name}`}" name="${name}" value="${value ?? ''}" type="${type}"
      ${type === 'number' ? html`inputmode="decimal" step="any" min="0"` : ''} ${attrs.required ? html`required` : ''}>
  </label>`;
};

// Single series line chart. points: [{ x: date, y: number }]
export function lineChart(points, { label, unit = '', ref, refLabel, digits = 1 } = {}) {
  if (!points.length) return html`<p class="sub">No data yet.</p>`;
  const ys = points.map((p) => p.y).concat(ref ?? []);
  let min = Math.min(...ys), max = Math.max(...ys);
  const pad = (max - min) * 0.15 || 1;
  min -= pad; max += pad;
  const X = (i) => (points.length > 1 ? 40 + (i * 264) / (points.length - 1) : 172);
  const Y = (y) => 118 - ((y - min) / (max - min)) * 104;
  const show = (y) => `${round(y, digits)}${unit}`;
  const last = points.length - 1;
  const short = { day: 'numeric', month: 'short' };
  return html`
    <figure class="chart">
      <svg viewBox="0 0 320 140" role="img" aria-label="${label}: latest ${show(points[last].y)}">
        ${[min + pad, max - pad].map((v) => html`<line class="grid" x1="36" x2="312" y1="${Y(v)}" y2="${Y(v)}"/><text x="32" y="${Y(v) + 3}" text-anchor="end">${round(v, digits)}</text>`)}
        ${ref != null ? html`<line class="ref" x1="36" x2="312" y1="${Y(ref)}" y2="${Y(ref)}"/><text x="38" y="${Y(ref) - 4}">${refLabel}</text>` : ''}
        <polyline points="${points.map((p, i) => `${X(i)},${Y(p.y)}`).join(' ')}"/>
        ${points.map((p, i) => html`<g><title>${fmtDate(p.x, short)}: ${show(p.y)}</title><circle class="hit" cx="${X(i)}" cy="${Y(p.y)}" r="11"/><circle class="dot" cx="${X(i)}" cy="${Y(p.y)}" r="4"/></g>`)}
        <text class="value" x="${Math.min(X(last), 306)}" y="${Y(points[last].y) - 8}" text-anchor="end">${show(points[last].y)}</text>
        <text x="40" y="136">${fmtDate(points[0].x, short)}</text>
        ${last ? html`<text x="304" y="136" text-anchor="end">${fmtDate(points[last].x, short)}</text>` : ''}
      </svg>
      <details><summary>Table</summary><table>${points.slice().reverse().map((p) => html`<tr><td>${fmtDate(p.x, short)}</td><td>${show(p.y)}</td></tr>`)}</table></details>
    </figure>`;
}

export function ring(pct) {
  const around = 2 * Math.PI * 49;
  return html`
    <svg class="ring" viewBox="0 0 120 120" role="img" aria-label="${Math.round(pct * 100)}% of today's quests done">
      <circle cx="60" cy="60" r="58.9" class="ticks"/>
      <circle cx="60" cy="60" r="49" class="track"/>
      ${pct > 0 ? html`<circle cx="60" cy="60" r="49" class="fill ${pct >= 0.8 ? 'cleared' : ''}" stroke-dasharray="${around}" stroke-dashoffset="${around * (1 - pct)}" transform="rotate(-90 60 60)"/>` : ''}
      <text x="60" y="66" class="pct">${Math.round(pct * 100)}%</text>
      <text x="60" y="82" class="cap">${pct >= 0.8 ? 'CLEARED' : 'TODAY'}</text>
    </svg>`;
}

// Original night-city artwork: [x, width, height, spire].
const TOWERS = [[-6, 34, 58, 0], [24, 22, 86, 1], [44, 38, 46, 0], [80, 20, 104, 1], [98, 36, 62, 0], [132, 24, 40, 0],
  [154, 44, 54, 0], [196, 22, 92, 1], [216, 38, 66, 0], [252, 26, 112, 1], [276, 36, 50, 0], [310, 22, 88, 1], [330, 36, 60, 0]];
const tower = ([x, w, h, spire]) => {
  const top = 180 - h;
  return spire ? `M${x} 180V${top}L${x + w / 2 - 1} ${top - 8}V${top - 20}h2v12L${x + w} ${top}V180Z` : `M${x} 180V${top}h${w * 0.3}v-6h${w * 0.4}v6h${w * 0.3}V180Z`;
};
const windows = ([x, w, h]) => {
  const out = [];
  for (let row = 0; row * 11 < h - 16; row++)
    for (let col = 0; col * 7 < w - 8; col++)
      if ((x * 7 + row * 13 + col * 31 + 400) % 17 < 3) out.push(`M${x + 4 + col * 7} ${188 - h + row * 11}h2.6v4h-2.6z`);
  return out.join('');
};
export const skyline = () => html`
  <svg class="art" viewBox="0 0 360 180" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f9c80e" stop-opacity=".5"/><stop offset="1" stop-color="#f9c80e" stop-opacity="0"/></linearGradient></defs>
    <path class="beam" d="M118 180L150-10h62Z" fill="url(#beam)"/>
    <path class="far" d="M0 180V118h26v-18h30v28h40V96h22v34h46v-22h34v16h38V92h28v30h34v-14h30v22h32v50Z"/>
    ${TOWERS.map((t) => html`<path class="tower" d="${tower(t)}"/><path class="lit" d="${windows(t)}"/>`)}
  </svg>`;
