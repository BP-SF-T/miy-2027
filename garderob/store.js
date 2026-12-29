// Усе лежить в IndexedDB цього браузера: 'state', часи змін 'times' (за ними зливаються пристрої) і по запису на фото.
// Дані й фото пишуться однією операцією, тож або збережеться все, або лишиться як було.
import { cleanState, emptyState, byId, revOf, nextRev, MODEL } from './logic.js';
import { flatten, unflatten, stamp, pack, mergePacks, samePack, values, timesOf } from './merge.js';
export const state = emptyState();
export const photos = new Map(); // id речі -> { blob, url, rev }
export const copied = { at: 0, later: 0 }; // коли збережено резервну копію і коли відкладено нагадування
let flat = flatten(state), times = {};
let locked = false, stale = false; // непрочитане не вдалося відкласти / інша вкладка вже зберегла новіше
let broken = null, swapping = false;

const db = new Promise((res, rej) => {
  const r = indexedDB.open('harderob-db', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
db.catch(() => {}); // помилку покаже load()
async function tx(mode, fn) {
  const t = (await db).transaction('kv', mode);
  return new Promise((res, rej) => {
    let out;
    t.oncomplete = () => res(out?.map(q => q.result)); t.onerror = t.onabort = () => rej(t.error);
    try { out = fn(t.objectStore('kv')); } catch (e) { rej(e); t.abort(); } // інакше записалася б лише частина
  });
}
function show(id, blob, rev) {
  if (photos.has(id)) URL.revokeObjectURL(photos.get(id).url);
  photos.delete(id);
  if (blob) photos.set(id, { blob, rev, url: URL.createObjectURL(blob) });
}
const putPhoto = (s, id, blob, rev) => s.put({ blob, rev }, 'photo/' + id);

// повертає текст проблеми або ''
async function load() {
  let all;
  try { const [k, v] = await tx('readonly', s => [s.getAllKeys(), s.getAll()]); all = new Map(k.map((x, i) => [x, v[i]])); }
  catch { locked = true; return 'Браузер не дає зберігати дані (приватний режим?). Зміни зникнуть після закриття.'; }
  for (const [k, v] of all) if (k.startsWith('photo/')) v instanceof Blob ? show(k.slice(6), v, '0') : show(k.slice(6), v.blob, v.rev); // просто Blob — запис першої версії сайту
  broken = all.get('broken') ?? null;
  Object.assign(copied, all.get('copied'));
  if (!all.has('state')) return '';
  try {
    Object.assign(state, cleanState(all.get('state')));
    if (!state.model && photos.has(MODEL)) state.model = { rev: photos.get(MODEL).rev, marks: null };
    flat = flatten(state); times = all.get('times') ?? {};
    return '';
  } catch {
    // пошкоджене не перезаписуємо мовчки, а відкладаємо
    if (!broken) { broken = all.get('state'); try { await tx('readwrite', s => { s.put(broken, 'broken'); }); } catch { locked = true; } }
    return 'Збережені дані не прочиталися. Гардероб показано порожнім, але старі дані й фото на місці: їх можна завантажити в розділі «Дані».';
  }
}

const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('harderob') : null;
export const onOtherTab = fn => { if (channel) channel.onmessage = () => { stale = true; fn(); }; };
let onSave = () => {};
export const afterSave = fn => { onSave = fn; };

// put: { id: Blob }, drop: [id]. Перевірка перед записом: зіпсований стан не зітре добрий
export async function save(put = {}, drop = []) {
  if (locked || stale) return false;
  let changed;
  try {
    const clean = cleanState(state), now = flatten(clean), t = stamp(times, flat, now, Date.now());
    changed = t !== times; flat = now; times = t; // до очікування: наступна зміна має рахуватися від цієї
    await tx('readwrite', s => {
      s.put(clean, 'state'); s.put(t, 'times');
      for (const [id, b] of Object.entries(put)) putPhoto(s, id, b, revOf(clean, id));
      for (const id of drop) s.delete('photo/' + id);
    });
  } catch { return false; }
  for (const [id, b] of Object.entries(put)) show(id, b, revOf(state, id));
  for (const id of drop) show(id);
  channel?.postMessage(1);
  if (changed) onSave();
  return true;
}
// Замінити все разом; якщо не влізло, операція скасовується і старе лишається.
// forget: забути й часи змін, щоб після підключення гардероб повернувся зі сховища, а не стерся там.
export async function replaceAll(next, blobs = {}, { forget = false, copy = 0 } = {}) {
  if (stale) throw new Error('Гардероб змінено в іншій вкладці. Онови сторінку.');
  // старе фото з копії має перемогти теперішнє й на інших пристроях
  for (const id of Object.keys(blobs)) {
    const now = revOf(state, id), x = id === MODEL ? next.model : byId(next.items, id);
    if (now && parseInt(x.rev, 36) < parseInt(now, 36)) x.rev = nextRev(now);
  }
  swapping = true;
  try {
    const now = flatten(next), t = forget ? {} : stamp(times, flat, now, Date.now()), c = { at: copy, later: 0 };
    await tx('readwrite', s => { s.clear(); s.put(next, 'state'); s.put(t, 'times'); s.put(c, 'copied'); for (const [id, b] of Object.entries(blobs)) putPhoto(s, id, b, revOf(next, id)); });
    locked = false; broken = null; flat = now; times = t;
    Object.assign(state, next); Object.assign(copied, c);
  } finally { swapping = false; }
  for (const id of [...photos.keys()]) show(id);
  for (const [id, b] of Object.entries(blobs)) show(id, b, revOf(state, id));
  channel?.postMessage(1); onSave();
}
export const isLocked = () => locked; // браузер не віддав дані, показаний гардероб несправжній
export const hasBroken = () => !!broken;
export const isSwapping = () => swapping;
export const changedAt = () => Object.values(times).reduce((a, b) => Math.max(a, b), 0);
export async function noteCopy(v) { Object.assign(copied, v); try { await tx('readwrite', s => { s.put({ ...copied }, 'copied'); }); } catch {} } // не записалося — нагадає ще раз

// ---- синхронізація
// зливає чуже зі своїм; got: на цьому пристрої щось змінилося, differs: у сховищі треба оновити
export async function mergeRemote(remote, redraw) {
  if (locked || stale) throw new Error('цей браузер зараз не може зберігати, онови сторінку');
  const mine = pack(flat, times), all = mergePacks(mine, remote);
  if (samePack(all, mine)) return { merged: mine, differs: !samePack(mine, remote), got: false };
  const { fit } = state, was = byId(state.outfits, fit.id), calm = was && JSON.stringify(was.pieces) === JSON.stringify(fit.pieces);
  const next = cleanState({ ...unflatten(values(all)), fit });
  // незмінений образ у примірочній оновлюється разом зі збереженим, незбережені правки лишаються
  if (calm) next.fit = { id: next.fit.id, pieces: (byId(next.outfits, fit.id)?.pieces ?? []).map(p => ({ ...p })) };
  Object.assign(state, next); flat = flatten(next); times = timesOf(all); redraw(); // одразу: екран не має триматися за старі дані
  const merged = pack(flat, times), t = times, gone = [...photos.keys()].filter(id => revOf(state, id) === null && (id === MODEL ? 'model' : 'items/' + id) in t); // лише справді видалені, а не невідомі
  await tx('readwrite', s => { s.put(next, 'state'); s.put(t, 'times'); for (const id of gone) s.delete('photo/' + id); });
  for (const id of gone) show(id);
  channel?.postMessage(1);
  return { merged, differs: !samePack(merged, remote), got: true };
}
export const knownTimes = () => times;
export async function keepPulled(id, rev, blob) {
  if (stale || revOf(state, id) !== rev) return; // поки фото йшло, річ змінили
  await tx('readwrite', s => { putPhoto(s, id, blob, rev); });
  show(id, blob, rev);
}

export const dataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
// збираємо частинами: один рядок на сотні мегабайтів браузер може не потягнути
export async function backup(raw = false) {
  const parts = [`{"app":"harderob","state":${JSON.stringify(raw ? broken : cleanState(state))},"photos":{`];
  for (const [id, { blob, rev }] of photos) if (raw || rev === revOf(state, id)) parts.push(new Blob([(parts.length > 1 ? ',' : '') + JSON.stringify(id) + ':"' + await dataUrl(blob) + '"']));
  return new Blob([...parts, '}}'], { type: 'application/json' });
}
export const ready = load(); // решта сайту на гардероб не чекає
