// Синхронізація «Контенту» через те саме зашифроване сховище, що й План та Гардероб. Фото тут немає, лише записи.
import { store, connected, restore } from '../sync.js';
import { merge } from './logic.js';
const sync = store('kontent.enc', 'kontent-photos');
const ON = 'kontent-sync-on';
export const cloud = { on: false, busy: false, at: 0, error: '' };

let timer, dirty = false, get, put, notify = () => {};
const schedule = (ms = 0) => { clearTimeout(timer); timer = setTimeout(syncNow, ms); };
// поки людина пише в поле, не підміняти дані під нею
const typing = () => document.body.classList.contains('s-kontent') && document.activeElement?.matches?.('main input, main textarea');
export async function syncNow() {
  if (!cloud.on || cloud.busy) return;
  if (typing()) return schedule(4000);
  cloud.busy = true; clearTimeout(timer);
  let again = 0;
  try {
    await sync.syncState(remote => {
      const local = get(), merged = merge(local, remote), same = (a, b) => JSON.stringify(merge(a, {})) === JSON.stringify(b);
      if (!same(local, merged)) put(merged);
      return { merged, differs: !same(remote, merged) };
    });
    Object.assign(cloud, { at: Date.now(), error: '' });
  } catch (e) {
    cloud.error = (e.message || 'невідома помилка').replace(/\.$/, '');
    again = e.kind === 'limit' ? 120e3 : e.kind === 'offline' ? 20e3 : 0;
  }
  cloud.busy = false; notify();
  if (dirty) { dirty = false; again = 500; }
  if (again) schedule(again);
}
export const changed = () => { if (cloud.busy) dirty = true; else if (cloud.on) schedule(2500); };
const flag = v => { try { v ? localStorage.setItem(ON, '1') : localStorage.removeItem(ON); } catch {} };
export async function turnOn() { cloud.on = true; flag(true); await syncNow(); }
export function turnOff() { cloud.on = false; cloud.error = ''; flag(false); clearTimeout(timer); }

export async function startCloud(o) {
  ({ get, put, notify } = o);
  try { await restore(); } catch {}
  try { cloud.on = connected() && localStorage.getItem(ON) === '1'; } catch {}
  syncNow();
  addEventListener('online', () => schedule());
  document.addEventListener('visibilitychange', () => schedule());
  setInterval(() => { if (!document.hidden) syncNow(); }, 60e3);
}
