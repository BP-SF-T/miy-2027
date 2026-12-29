// Спільні деталі інтерфейсу: елементи, вікна, картинки речей.
import { byId, inOrder, COLORS } from './logic.js';
import { state, photos, save } from './store.js';
import { warn as shellWarn } from '../shell.js';

// h() вставляє тексти лише як текст, тому введене користувачем не стає HTML
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v != null) k in el ? (el[k] = v) : el.setAttribute(k, v);
  el.append(...kids.flat().filter(x => x !== null && x !== false && x !== undefined));
  return el;
}
export const btn = (text, onclick, className = '', props = {}) => h('button', { type: 'button', onclick, className, ...props }, text);
export const row = (...k) => h('div', { className: 'row' }, ...k);
const ICONS = {
  heart: 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z',
};
export function icon(name) {
  const el = h('span', { className: 'icon', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><path d="${ICONS[name]}"/></svg>`;
  return el;
}

const sayEl = document.getElementById('say');
export const warn = text => shellWarn('garderob', text);
let timer;
export function say(text) { sayEl.textContent = text; clearTimeout(timer); timer = setTimeout(() => { sayEl.textContent = ''; }, 5000); }

let draw;
export const onDraw = fn => { draw = fn; };
export const redraw = () => draw();
// показати зміну й записати її; нове фото можна показати лише після запису
export async function commit(put, drop) {
  if (!put) draw();
  const ok = await save(put, drop);
  if (put) draw();
  warn(ok ? '' : 'Останні зміни не збереглися: памʼять браузера переповнена, заблокована або гардероб відкрито в іншій вкладці. Збережи копію в розділі «Дані» й онови сторінку.');
  return ok;
}
export function focusKey(k) {
  const el = k && document.querySelector(`#app [data-k="${CSS.escape(k)}"]`);
  (el || document.querySelector('#app h1'))?.focus({ preventScroll: !!el });
}

// Одне вікно на все. onSave може повернути false, щоб лишити вікно відкритим.
// Повертає true після збереження, значення додаткової кнопки або null, якщо закрили.
export function sheet(title, body, { ok = 'Зберегти', onSave = () => {}, extra = [], cancel = 'Скасувати', wide = false } = {}) {
  const back = document.activeElement?.closest('#app') && document.activeElement.dataset.k;
  return new Promise(done => {
    let result = null, busy = false; // поки пишеться, вікно не закрити: помилку має бути видно
    const dlg = h('dialog', { 'aria-label': title, className: wide ? 'wide' : '' });
    const close = v => { if (busy) return; result = v; dlg.close(); };
    const go = ok && h('button', { className: 'p' }, ok);
    const form = h('form', { noValidate: true, onsubmit: async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      go.disabled = busy = true;
      const r = await onSave();
      go.disabled = busy = false;
      if (r !== false) close(true);
    } }, h('h2', {}, title), body, h('div', { className: 'row end' }, extra.map(([text, value]) => btn(text, () => close(value), 'quiet')), btn(cancel, () => close(null), 'quiet'), go));
    dlg.append(form);
    dlg.oncancel = e => { if (busy) e.preventDefault(); };
    dlg.onclose = () => { dlg.remove(); if (!document.querySelector('dialog[open]')) focusKey(back); done(result); };
    document.body.append(dlg);
    dlg.showModal();
  });
}
export const ask = (title, text, ok) => sheet(title, h('p', {}, text), { ok });
export const field = (label, el) => h('label', { className: 'field' }, h('span', {}, label), el);
export const select = (options, value, props = {}) => h('select', props, Object.entries(options).map(([v, name]) => h('option', { value: v, selected: v === value }, name)));
export const chips = (options, value, pick, label) => h('div', { className: 'chips', role: 'group', 'aria-label': label, 'data-scroll': label }, Object.entries(options).map(([v, name]) => btn(name, () => pick(v), '', { 'aria-pressed': String(v === value), 'data-k': label + v })));

export function pickFiles(onpick, props = {}) {
  const el = h('input', { type: 'file', accept: 'image/*', hidden: true, ...props, onchange: () => { el.remove(); if (el.files.length) onpick([...el.files]); }, oncancel: () => el.remove() });
  document.body.append(el); el.click();
}
export const pic = (item, alt = '') => (photos.has(item.id) ? h('img', { src: photos.get(item.id).url, alt, decoding: 'sync', draggable: false }) : h('span', { className: 'nopic', role: alt ? 'img' : null, 'aria-label': alt || null }, 'немає фото'));
export const dot = color => { const el = h('span', { className: 'dot', 'aria-hidden': 'true', title: COLORS[color][0] }); el.style.background = COLORS[color][1]; return color && el; };
export const itemsOf = pieces => inOrder(pieces.map(p => byId(state.items, p.item)));
// речі, розкладені поруч
export function flat(pieces) {
  const list = itemsOf(pieces);
  return h('div', { className: `flat n${list.length < 2 ? 1 : list.length < 5 ? 2 : 3}` }, list.length ? list.map(x => h('span', { className: 'c-' + x.cat }, pic(x))) : h('p', { className: 'mute' }, 'Поки без речей'));
}
export const heart = (x, k) => btn(icon('heart'), () => { x.fav = !x.fav; commit(); }, 'heart', { 'aria-pressed': String(x.fav), 'aria-label': 'Улюблене: ' + x.name, 'data-k': k });
export const head = (over, title, sub, ...actions) => h('div', { className: 'head' }, h('div', {}, h('p', { className: 'over' }, over), h('h1', { tabIndex: -1 }, title), h('p', { className: 'sub' }, sub)), row(...actions));

// вибір зі списку образів або речей. entries: [{ id, name, kid }]
export async function choose(title, entries, chosen, { many = true, ok } = {}) {
  const inputs = entries.map(e => h('input', { type: many ? 'checkbox' : 'radio', name: 'pick', value: e.id, checked: chosen.includes(e.id) }));
  const yes = await sheet(title, h('div', { className: 'pick' }, entries.map((e, i) => h('label', {}, inputs[i], e.kid, h('span', {}, e.name)))), { wide: true, ok });
  return yes ? inputs.filter(i => i.checked).map(i => i.value) : null;
}
