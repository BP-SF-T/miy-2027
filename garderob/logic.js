// Чиста логіка (без DOM), щоб перевіряти через node.
export const CATS = { hat: 'Головні убори', top: 'Верх', outer: 'Верхній одяг', bottom: 'Низ', shoes: 'Взуття', acc: 'Аксесуари' };
export const SEASONS = { all: 'Цілий рік', summer: 'Літо', mid: 'Весна й осінь', winter: 'Зима' };
// колір: [назва, фарба для позначки]
export const COLORS = {
  '': ['Не вказано', ''], black: ['Чорний', '#1d1d1f'], white: ['Білий', '#ffffff'], grey: ['Сірий', '#9a9c9b'], beige: ['Бежевий', '#d9c7a6'], brown: ['Коричневий', '#74503a'],
  red: ['Червоний', '#b3272d'], pink: ['Рожевий', '#e3a3b1'], orange: ['Помаранчевий', '#d9772b'], yellow: ['Жовтий', '#e3bd3d'], green: ['Зелений', '#4c7a4f'], cyan: ['Блакитний', '#92bcd6'], blue: ['Синій', '#27457a'], violet: ['Фіолетовий', '#6d4c86'],
  mix: ['Різнокольоровий', 'conic-gradient(#b3272d,#e3bd3d,#4c7a4f,#27457a,#b3272d)'],
};

export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = s => new Date(s + 'T12:00:00');
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(parse(s)) && iso(parse(s)) === s;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// повні тижні від понеділка, що накривають місяць (m: 0–11)
export function monthGrid(y, m) {
  const first = (new Date(y, m, 1).getDay() + 6) % 7;
  const cells = Math.ceil((first + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => iso(new Date(y, m, 1 - first + i, 12)));
}
export const shiftMonth = (ym, n) => iso(new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1, 12)).slice(0, 7);
// 1 річ, 2 речі, 5 речей
export const plural = (n, one, few, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;

// ---- речі
export const MODEL = 'model'; // під цим іменем лежить власне фото; коротше за будь-який номер речі
export const byId = (list, id) => list.find(x => x.id === id);
// версія фото: зростає з кожною заміною, навіть якщо годинники пристроїв розходяться
export const nextRev = old => Math.max(Date.now(), parseInt(old || '0', 36) + 1).toString(36);
export const revOf = (state, id) => (id === MODEL ? state.model : byId(state.items, id))?.rev ?? null;
export function filterItems(items, { cat = '', season = '', fav = false, q = '' }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(x => {
    const text = [x.name, x.note, CATS[x.cat], COLORS[x.color][0], SEASONS[x.season]].join(' ').toLowerCase();
    // річ на цілий рік підходить до будь-якого сезону
    return (!cat || x.cat === cat) && (!season || x.season === season || x.season === 'all') && (!fav || x.fav) && words.every(w => text.includes(w));
  });
}
export const usesOf = (state, id) => ({
  outfits: state.outfits.filter(o => o.pieces.some(p => p.item === id)),
  trips: state.trips.filter(t => t.items.includes(id)),
});
const without = (list, id) => list.filter(x => x !== id);
export function removeItem(state, id) {
  state.items = state.items.filter(x => x.id !== id);
  for (const o of [...state.outfits, state.fit]) o.pieces = o.pieces.filter(p => p.item !== id);
  for (const t of state.trips) { t.items = without(t.items, id); t.packed = without(t.packed, id); }
}
export function removeOutfit(state, id) {
  state.outfits = state.outfits.filter(x => x.id !== id);
  if (state.fit.id === id) state.fit.id = null;
  for (const [d, o] of Object.entries(state.days)) if (o === id) delete state.days[d];
  for (const t of state.trips) t.outfits = without(t.outfits, id);
}
// усе, що їде у валізі: речі з образів і окремі, кожна один раз, за категоріями
export function packList(state, trip) {
  const ids = new Set([...trip.outfits.flatMap(id => byId(state.outfits, id)?.pieces.map(p => p.item) ?? []), ...trip.items]);
  return inOrder([...ids].map(id => byId(state.items, id)).filter(Boolean));
}
const ORDER = Object.keys(CATS);
export const inOrder = items => [...items].sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));

// ---- примірочна: сцена 100 × 140, x та y — центр речі, w — ширина
export const STAGE = { w: 100, h: 140 };
const SPOTS = { hat: [50, 1, 20, 12], top: [50, 24, 48, 46], outer: [50, 24, 54, 60], bottom: [50, 57, 36, 74], shoes: [50, 122, 28, 14], acc: [80, 62, 22, 26] }; // центр x, верхній край, межі ширини й висоти
const LAYER = ['bottom', 'shoes', 'top', 'outer', 'acc', 'hat'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const fix = p => ({ ...p, x: clamp(p.x, 0, STAGE.w), y: clamp(p.y, 0, STAGE.h), w: clamp(p.w, 5, 150) });
export function wear(pieces, items, item) {
  const [x, top, mw, mh0] = SPOTS[item.cat], mh = item.cat === 'top' && item.ar < .6 ? 80 : mh0; // вузьке й довге в «верху» — сукня
  const w = Math.min(mw, mh * item.ar), rank = id => LAYER.indexOf(byId(items, id).cat);
  const at = pieces.findIndex(p => rank(p.item) > LAYER.indexOf(item.cat));
  pieces.splice(at < 0 ? pieces.length : at, 0, { item: item.id, x, y: top + w / item.ar / 2, w });
}
// Власне фото: речі зберігаються в координатах манекена, а на фото переносяться за пʼятьма точками тіла.
// Тому той самий образ сидить і на манекені, і на будь-якому фото.
export const BODY = { head: { x: 50, y: 3.6 }, left: { x: 35, y: 30 }, right: { x: 65, y: 30 }, waist: { x: 50, y: 57 }, feet: { x: 50, y: 130 } };
const levels = m => [m.head.y, (m.left.y + m.right.y) / 2, m.waist.y, m.feet.y];
export const goodMarks = m => m.right.x - m.left.x >= 5 && levels(m).every((y, i, a) => !i || y - a[i - 1] >= 3);
const bend = (v, from, to) => {
  let i = 0;
  while (i < from.length - 2 && v > from[i + 1]) i++;
  return to[i] + (v - from[i]) * (to[i + 1] - to[i]) / (from[i + 1] - from[i]);
};
function body(m, cat) {
  const sx = (m.right.x - m.left.x) / (BODY.right.x - BODY.left.x), low = cat === 'bottom' || cat === 'shoes';
  // верх міряємо шириною плечей, низ — довжиною ніг
  return { sx, cx: low ? m.waist.x : (m.left.x + m.right.x) / 2, k: low ? (m.feet.y - m.waist.y) / (BODY.feet.y - BODY.waist.y) : sx };
}
export function onBody(m, p, { cat, ar }) {
  if (!m) return { x: p.x, y: p.y, w: p.w };
  const { sx, cx, k } = body(m, cat), half = p.w / ar / 2;
  return { x: cx + (p.x - 50) * sx, y: bend(p.y - half, levels(BODY), levels(m)) + half * k, w: p.w * k };
}
export function offBody(m, d, { cat, ar }) {
  if (!m) return d;
  const { sx, cx, k } = body(m, cat), half = d.w / ar / 2;
  return { x: 50 + (d.x - cx) / sx, y: bend(d.y - half, levels(m), levels(BODY)) + half / k, w: d.w / k };
}
export function move(list, x, by) {
  const i = list.indexOf(x), j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return;
  list.splice(i, 1); list.splice(j, 0, x);
}

// ---- тло: заливка від країв за схожістю з типовим кольором краю
export function cutBackground(px, w, h, tol) {
  const out = new Uint8ClampedArray(px), n = w * h, gone = new Uint8Array(n), edge = [];
  for (let x = 0; x < w; x++) edge.push(x, n - w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  const solid = edge.filter(i => px[i * 4 + 3] > 16);
  // якщо край уже здебільшого прозорий, непрозоре там — сама річ, а не тло
  const mid = solid.length * 2 > edge.length ? [0, 1, 2].map(c => solid.map(i => px[i * 4 + c]).sort((a, b) => a - b)[solid.length >> 1]) : null;
  const far = i => (px[i * 4 + 3] <= 16 ? 0 : mid ? Math.hypot(px[i * 4] - mid[0], px[i * 4 + 1] - mid[1], px[i * 4 + 2] - mid[2]) : Infinity);
  const stack = [];
  const visit = i => {
    if (gone[i]) return;
    const d = far(i);
    if (d <= tol) { gone[i] = 1; out[i * 4 + 3] = 0; stack.push(i); }
    else if (d < tol * 1.5) out[i * 4 + 3] = Math.min(out[i * 4 + 3], 255 * (d - tol) / (tol * .5)); // мʼякий край
  };
  edge.forEach(visit);
  while (stack.length) {
    const i = stack.pop(), x = i % w;
    if (x) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < n - w) visit(i + w);
  }
  return { data: out, box: boxOf(out, w, h) };
}
// що лишилося після обрізання порожніх країв
export function boxOf(out, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < w * h; i++) if (out[i * 4 + 3] > 16) { const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// ---- нагадування: перше після пʼяти речей, далі раз на два тижні, якщо щось змінилося; «пізніше» відкладає на тиждень
const DAY = 864e5;
export const needCopy = ({ items, changed, at, later, now }) => (at ? items > 0 && changed > at && now - at >= 14 * DAY : items >= 5) && now - later >= 7 * DAY;

// ---- перевірка даних перед записом і відновленням
export const emptyState = () => ({ v: 1, items: [], outfits: [], days: {}, trips: [], model: null, fit: { id: null, pieces: [] } });
const bad = what => { throw new Error(`Дані пошкоджені: ${what}.`); };
const str = (v, what) => (typeof v === 'string' ? v : bad(what));
const name = (v, what) => (str(v, what).trim() ? v : bad(what));
const arr = (v, what) => (Array.isArray(v) ? v : bad(what));
const obj = (v, what) => (v && typeof v === 'object' && !Array.isArray(v) ? v : bad(what));
const num = (v, what) => (Number.isFinite(v) ? v : bad(what));
const one = (v, dict, what) => (typeof v === 'string' && Object.hasOwn(dict, v) ? v : bad(what));
const id = v => (typeof v === 'string' && /^[a-z0-9]{6,40}$/.test(v) ? v : bad('номер запису'));
// у копіях першої версії сайту версій фото не було
const rev = v => (v === undefined ? '0' : typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) ? v : bad('версія фото'));
const marks = m => {
  if (m == null) return null;
  const out = Object.fromEntries(Object.keys(BODY).map(k => [k, { x: num(obj(obj(m, 'точки фото')[k], 'точки фото').x, 'точки фото'), y: num(m[k].y, 'точки фото') }]));
  return goodMarks(out) ? out : bad('точки фото');
};
const uniq = list => (new Set(list.map(x => x.id)).size === list.length ? list : bad('однакові номери записів'));
// посилання на те, чого вже нема, прибираємо; решта має бути справною
export function cleanState(s) {
  if (obj(s, 'немає гардероба').v !== 1) bad('невідома версія');
  const items = uniq(arr(s.items, 'речі').map(x => ({ id: id(obj(x, 'річ').id), name: name(x.name, 'назва речі'), cat: one(x.cat, CATS, 'категорія'), color: one(x.color, COLORS, 'колір'), season: one(x.season, SEASONS, 'сезон'), note: str(x.note, 'примітка'), fav: !!x.fav, rev: rev(x.rev), ar: num(x.ar, 'розмір фото') > 0 ? x.ar : bad('розмір фото') })));
  const has = new Set(items.map(x => x.id)), live = list => [...new Set(arr(list, 'список речей'))].filter(x => has.has(x));
  const pieces = list => {
    const seen = new Set();
    return arr(list, 'речі образу').filter(p => has.has(obj(p, 'річ образу').item) && !seen.has(p.item) && seen.add(p.item)).map(p => fix({ item: p.item, x: num(p.x, 'місце речі'), y: num(p.y, 'місце речі'), w: num(p.w, 'місце речі') }));
  };
  const outfits = uniq(arr(s.outfits, 'образи').map(o => ({ id: id(obj(o, 'образ').id), name: name(o.name, 'назва образу'), fav: !!o.fav, pieces: pieces(o.pieces) })));
  const worn = new Set(outfits.map(o => o.id));
  const days = Object.fromEntries(Object.entries(obj(s.days, 'календар')).filter(([d, o]) => (isDate(d) || bad('дата')) && worn.has(o)));
  const trips = uniq(arr(s.trips, 'поїздки').map(t => {
    if (!isDate(obj(t, 'поїздка').from) || !isDate(t.to) || t.to < t.from) bad('дати поїздки');
    return { id: id(t.id), name: name(t.name, 'назва поїздки'), from: t.from, to: t.to, outfits: [...new Set(arr(t.outfits, 'образи поїздки'))].filter(o => worn.has(o)), items: live(t.items), packed: live(t.packed) };
  }));
  const f = obj(s.fit, 'примірочна');
  return { v: 1, items, outfits, days, trips, model: s.model == null ? null : { rev: rev(obj(s.model, 'твоє фото').rev), marks: marks(s.model.marks) }, fit: { id: worn.has(f.id) ? f.id : null, pieces: pieces(f.pieces) } };
}
export const isPhoto = v => typeof v === 'string' && /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(v);
export function parseBackup(text) {
  let x;
  try { x = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('Файл не прочитався: це не копія гардероба або її обрізано.'); }
  if (x?.app !== 'harderob') throw new Error('Це не копія гардероба.');
  const state = cleanState(x.state), photos = {}, all = obj(x.photos, 'фото');
  for (const k of [...state.items.map(i => i.id), MODEL]) if (Object.hasOwn(all, k)) photos[k] = isPhoto(all[k]) ? all[k] : bad('фото');
  state.model = photos[MODEL] ? state.model ?? { rev: '0', marks: null } : null;
  return { state, photos, missing: state.items.filter(i => !photos[i.id]).length };
}
