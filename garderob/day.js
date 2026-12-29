// Образ на день: у календарі гардероба і в «Графіку».
import { go } from '../shell.js';
import { parse, byId } from './logic.js';
import { state, ready, isLocked } from './store.js';
import { h, btn, ask, choose, flat, commit } from './ui.js';

let loaded = false;
ready.then(() => { loaded = true; });
export const dayName = d => parse(d).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
export const outfitEntries = () => state.outfits.map(o => ({ id: o.id, name: o.name, kid: flat(o.pieces) }));
export async function pickDay(d) {
  if (!state.outfits.length) { if (await ask('Ще немає образів', 'Спершу збережи образ у примірочній, тоді його можна поставити на день.', 'До примірочної')) go('garderob', 'fit'); return; }
  const got = await choose(`Образ на ${dayName(d)}`, [{ id: '', name: 'Без образу', kid: null }, ...outfitEntries()], [state.days[d] ?? ''], { many: false });
  if (!got) return;
  if (got[0]) state.days[d] = got[0]; else delete state.days[d];
  commit();
}
export function dayLook(d) {
  if (!loaded || isLocked()) return null;
  const o = byId(state.outfits, state.days[d]);
  return h('section', { className: 'look' }, h('h2', {}, `Образ на ${dayName(d)}`),
    h('div', { className: 'worn' }, o && flat(o.pieces), h('div', {}, h('p', { className: o ? 'name' : 'mute' }, o ? o.name : 'Ще не вибрано.'),
      btn(o ? 'Змінити образ' : 'Вибрати образ', () => pickDay(d), '', { 'data-k': 'look' }))));
}
