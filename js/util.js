// Dates are local 'YYYY-MM-DD' strings; arithmetic runs in UTC so DST can't skew it.
const pad = (n) => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utc = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const addDays = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const dow = (s) => new Date(utc(s)).getUTCDay();
export const monday = (s) => addDays(s, -((dow(s) + 6) % 7));
export const range = (a, b) => {
  const out = [];
  for (let d = a; d <= b; d = addDays(d, 1)) out.push(d);
  return out;
};
export const later = (a, b) => (a > b ? a : b);
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && addDays(s, 0) === s;
export const fmtDate = (s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(utc(s)).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });

export const sum = (a, f = (x) => x) => a.reduce((t, x) => t + f(x), 0);
export const avg = (a) => (a.length ? sum(a) / a.length : null);
export const round = (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d;
export const num = (v) => {
  const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v);
  return v != null && Number.isFinite(n) && n >= 0 ? n : null;
};

// Auto-escaping templates: every interpolated value is escaped unless it is itself html``.
class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const val = (v) =>
  v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(val).join('') : esc(v);
export const html = (strings, ...vals) =>
  new Safe(strings.reduce((out, s, i) => out + s + (i < vals.length ? val(vals[i]) : ''), ''));
