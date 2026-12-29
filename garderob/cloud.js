// Коли й що синхронізувати: спершу дані, потім фото окремими файлами.
import { state, photos, afterSave, mergeRemote, keepPulled, knownTimes, isSwapping, dataUrl } from './store.js';
import { MODEL, isPhoto } from './logic.js';
import { isOldPhoto } from './merge.js';
import { store, connected, restore } from '../sync.js';
const sync = store('wardrobe.enc', 'wardrobe-photos');
const ON = 'harderob-sync-on';
export const cloud = { on: false, busy: false, at: 0, left: 0, error: '' };

let timer, dirty = false, notify = () => {}, busyUi = () => false;
const busy = () => isSwapping() || busyUi();
const schedule = (ms = 0) => { clearTimeout(timer); timer = setTimeout(syncNow, ms); };
const redraw = () => (busy() ? setTimeout(redraw, 1000) : notify(true)); // не збити перетягування чи набір тексту
class Wait extends Error {}
export async function syncNow() {
  if (!cloud.on || cloud.busy) return;
  if (busy()) return schedule(4000);
  cloud.busy = true; clearTimeout(timer);
  let again = 0;
  try {
    await sync.syncState(async remote => {
      if (busy()) throw new Wait(); // відкрите вікно тримається за старі дані
      return mergeRemote(remote, () => notify(true));
    });
    await syncPhotos();
    Object.assign(cloud, { at: Date.now(), error: '' });
  } catch (e) {
    if (e instanceof Wait) again = 4000;
    else { cloud.error = (e.message || 'невідома помилка').replace(/\.$/, ''); again = e.kind === 'limit' ? 120e3 : e.kind === 'offline' ? 20e3 : 0; }
  }
  cloud.busy = false; cloud.left = 0; notify(false);
  if (dirty) { dirty = false; again = 500; }
  if (again) schedule(again);
}
async function syncPhotos() {
  const live = state.items.map(x => [x.id, x.rev]);
  if (state.model) live.push([MODEL, state.model.rev]);
  const there = await sync.listPhotos(), has = ([id, rev]) => photos.get(id)?.rev === rev;
  const todo = live.filter(x => there.has(x.join('-')) !== has(x)); // є лише з одного боку
  cloud.left = todo.length;
  for (const [id, rev] of todo) {
    if (!cloud.on) return;
    notify(false);
    const name = `${id}-${rev}`;
    if (has([id, rev])) await sync.pushPhoto(name, await dataUrl(photos.get(id).blob));
    else if (there.has(name)) {
      const url = await sync.pullPhoto(name);
      if (isPhoto(url)) { await keepPulled(id, rev, await (await fetch(url)).blob()); redraw(); }
    }
    cloud.left--;
  }
  for (const [name, sha] of there) if (isOldPhoto(name, state, knownTimes())) await sync.dropPhoto(name, sha);
}
const flag = v => { try { v ? localStorage.setItem(ON, '1') : localStorage.removeItem(ON); } catch {} };
export async function turnOn() { cloud.on = true; flag(true); await syncNow(); }
export function turnOff() { cloud.on = false; cloud.error = ''; flag(false); clearTimeout(timer); }

export async function startCloud({ changed, uiBusy }) {
  notify = changed; busyUi = uiBusy;
  afterSave(() => { if (cloud.busy) dirty = true; else if (cloud.on) schedule(2500); });
  try { await restore(); } catch {}
  try { cloud.on = connected() && localStorage.getItem(ON) === '1'; } catch {}
  changed(cloud.on); syncNow();
  addEventListener('online', () => schedule());
  document.addEventListener('visibilitychange', () => schedule());
  setInterval(() => { if (!document.hidden) syncNow(); }, 60e3);
}
