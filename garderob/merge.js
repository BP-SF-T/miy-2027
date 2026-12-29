// Злиття пристроїв. Гардероб розкладається на дрібні ключі, у кожного свій час зміни, перемагає новіше.
// Видалене лишається міткою null, щоб інший пристрій його не повернув. Примірочна (fit) у кожного пристрою своя.
import { MODEL, revOf } from './logic.js';
const LISTS = ['items', 'outfits', 'trips'];

export function flatten(s) {
  const out = {};
  for (const k of LISTS) {
    out[k + '#'] = s[k].map(x => x.id);
    for (const { id, ...self } of s[k]) out[`${k}/${id}`] = self;
  }
  for (const [d, o] of Object.entries(s.days)) out['days/' + d] = o;
  if (s.model) out.model = s.model;
  return out;
}
export function unflatten(f) {
  const s = { v: 1, days: {}, model: f.model ?? null };
  for (const k of LISTS) {
    const order = new Map((f[k + '#'] || []).map((id, i) => [id, i])), at = id => order.get(id) ?? 1e9;
    s[k] = Object.keys(f).filter(x => x.startsWith(k + '/') && f[x] !== null).map(x => ({ ...f[x], id: x.slice(k.length + 1) }))
      .sort((a, b) => at(a.id) - at(b.id) || (a.id < b.id ? -1 : 1));
  }
  for (const x in f) if (x.startsWith('days/') && f[x] !== null) s.days[x.slice(5)] = f[x];
  return s;
}

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// нові часи зміни: що відрізняється від попереднього стану, те змінено зараз; без змін віддає той самий обʼєкт
export function stamp(times, was, now, at) {
  const diff = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(k => !eq(was[k], now[k]));
  return diff.length ? { ...times, ...Object.fromEntries(diff.map(k => [k, Math.max(at, (times[k] || 0) + 1)])) } : times;
}
export const pack = (flat, times) => Object.fromEntries([...new Set([...Object.keys(flat), ...Object.keys(times)])].map(k => [k, [flat[k] ?? null, times[k] || 1]]));
const good = x => Array.isArray(x) && x.length === 2 && Number.isFinite(x[1]);
// Фото має власну версію: правка назви на одному пристрої не повертає старе фото, замінене на іншому.
// Разом із фото йдуть його пропорції (ar) або точки тіла (marks).
function newerPhoto(win, lose) {
  if (!win?.rev || !lose?.rev || parseInt(lose.rev, 36) <= parseInt(win.rev, 36)) return win;
  return { ...win, rev: lose.rev, ...('ar' in win ? { ar: lose.ar } : { marks: lose.marks }) };
}
export function mergePacks(a, b) {
  const out = { ...a };
  for (const k in b) if (good(b[k])) { const x = out[k], y = b[k]; if (!x || y[1] > x[1] || (y[1] === x[1] && JSON.stringify(y[0]) > JSON.stringify(x[0]))) out[k] = x ? [newerPhoto(y[0], x[0]), y[1]] : y; else out[k] = [newerPhoto(x[0], y[0]), x[1]]; }
  return out;
}
export const samePack = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => b[x] && a[x][1] === b[x][1] && eq(a[x][0], b[x][0])); };
export const values = p => Object.fromEntries(Object.entries(p).map(([k, x]) => [k, x[0]]));
export const timesOf = p => Object.fromEntries(Object.entries(p).map(([k, x]) => [k, x[1]]));

// Файл фото у сховищі зветься «річ-версія». Зайвий, якщо річ видалено або є новіша версія.
// Незнайому річ не чіпаємо: її міг щойно додати інший пристрій.
export function isOldPhoto(name, state, times) {
  const [id, rev] = name.split('-'), now = revOf(state, id);
  return now === null ? (id === MODEL ? 'model' : 'items/' + id) in times : parseInt(rev, 36) < parseInt(now, 36);
}
