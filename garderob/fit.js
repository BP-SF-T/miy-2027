// Примірочна: сцена з моделлю, полиця з речами і картка образу.
import { CATS, STAGE, MODEL, uid, byId, wear, move, fix, onBody, offBody, filterItems } from './logic.js';
import { state, photos } from './store.js';
import { h, btn, row, head, sheet, ask, field, select, chips, pic, flat, heart, commit, redraw, pickFiles, say } from './ui.js';
import { addItems, setModel, markModel } from './photo.js';

let editing = false, picked = null, shelf = '', named = ''; // named: назва для копії
const fit = () => state.fit;
const current = () => byId(state.outfits, fit().id);
const copy = pieces => pieces.map(p => ({ ...p }));
const dirty = () => JSON.stringify(fit().pieces) !== JSON.stringify(current()?.pieces ?? []);
export async function openOutfit(id) {
  if (dirty() && !await ask('Є незбережені зміни', 'Образ у примірочній не збережено. Відкрити інший і втратити ці зміни?', 'Відкрити інший')) { redraw(); return false; }
  state.fit = { id, pieces: copy(byId(state.outfits, id)?.pieces ?? []) };
  editing = false; picked = null; named = '';
  commit(); return true;
}
// копія відкривається як новий образ: міняєш річ і зберігаєш, оригінал не зачеплено
export async function copyOutfit(id) {
  if (!await openOutfit(id)) return false;
  named = current().name.slice(0, 72) + ' (копія)';
  state.fit.id = null; editing = true;
  commit(); return true;
}

// намальована модель, поки нема власного фото
const mannequin = () => {
  const el = h('div', { className: 'model', role: 'img', 'aria-label': 'Намальований манекен' });
  el.innerHTML = `<svg viewBox="0 0 100 140"><g transform="translate(5) scale(.9 1)" fill="#d3cfc6" stroke="#b7b2a7" stroke-width=".5" stroke-linejoin="round">
<path d="M46.5 18h7v6.2c1.5 2.3 7 2.6 11.3 4.4 3 1.3 4 3.7 4.5 7l3.2 20.6 2.6 17.8c.4 3 .5 5.4-.6 6.4-1.3 1-2.8-.6-3.2-3.4L66.6 58l-3.4-15.600c-.6 6-2.200 9.800-1.700 14 .5 4.500 2.300 8 2.500 13.600.300 9-1.700 17.500-2.500 25.500-.700 8-.700 16-1.600 25.500l2.600 7c.5 1.600-.5 2.500-2.200 2.500h-4.600c-1.500 0-2-.900-2-2.300l.4-7.200-1.700-24L50.300 78h-.6L47.600 97l-1.700 24 .4 7.200c0 1.400-.5 2.300-2 2.300h-4.600c-1.700 0-2.700-.900-2.200-2.500l2.600-7c-.900-9.500-.900-17.500-1.600-25.500-.800-8-2.800-16.500-2.500-25.500.200-5.600 2-9.100 2.500-13.600.5-4.200-1.100-8-1.700-14L33.400 58l-4.700 19c-.4 2.800-1.900 4.400-3.200 3.400-1.100-1-1-3.400-.6-6.400l2.600-17.800 3.200-20.600c.5-3.300 1.500-5.700 4.500-7 4.300-1.800 9.800-2.100 11.300-4.400z"/>
<ellipse cx="50" cy="12" rx="6.300" ry="8.400"/></g><path d="M40.500 42.500q4.500 3 9.500 0 5 3 9.500 0M41 57q9 2.500 18 0" fill="none" stroke="#b7b2a7" stroke-width=".4"/></svg>`;
  return el;
};

const marks = () => (photos.has(MODEL) ? state.model?.marks ?? null : null);
const place = (el, piece) => { const p = onBody(marks(), piece, byId(state.items, piece.item)); el.style.left = p.x / STAGE.w * 100 + '%'; el.style.top = p.y / STAGE.h * 100 + '%'; el.style.width = p.w / STAGE.w * 100 + '%'; };
const change = (p, to) => { Object.assign(p, fix({ ...p, ...to })); commit(); };
function off(id) { fit().pieces = fit().pieces.filter(p => p.item !== id); if (picked === id) picked = null; commit(); }

function drag(e, p, el, sizing) {
  if (e.button || !e.isPrimary) return;
  e.preventDefault(); e.stopPropagation();
  el.focus({ preventScroll: true }); picked = p.item;
  const box = el.parentElement.getBoundingClientRect(), k = STAGE.w / box.width, item = byId(state.items, p.item), from = { ...p }, was = onBody(marks(), p, item); // was: де річ на екрані
  el.classList.add('dragging'); // поки тягнемо, синхронізація чекає
  const reach = ev => Math.hypot(ev.clientX - box.left - was.x / k, ev.clientY - box.top - was.y / k);
  const start = reach(e);
  const go = ev => {
    if (ev.pointerId !== e.pointerId) return;
    Object.assign(p, fix({ ...from, ...offBody(marks(), sizing ? { ...was, w: was.w * reach(ev) / start } : { ...was, x: was.x + (ev.clientX - e.clientX) * k, y: was.y + (ev.clientY - e.clientY) * k }, item) }));
    place(el, p);
  };
  const stop = ev => {
    if (ev.pointerId !== e.pointerId) return;
    el.onpointermove = el.onpointerup = el.onpointercancel = null; el.classList.remove('dragging');
    if (ev.type === 'pointercancel') Object.assign(p, from);
    commit();
  };
  el.setPointerCapture(e.pointerId);
  el.onpointermove = go; el.onpointerup = el.onpointercancel = stop;
}
function keys(e, p) {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // масштаб сторінки, «назад» тощо
  const d = e.shiftKey ? 5 : 1;
  const act = { ArrowLeft: { x: p.x - d }, ArrowRight: { x: p.x + d }, ArrowUp: { y: p.y - d }, ArrowDown: { y: p.y + d }, '+': { w: p.w * 1.05 }, '=': { w: p.w * 1.05 }, '-': { w: p.w / 1.05 } }[e.key];
  const layer = { PageUp: 1, PageDown: -1 }[e.key];
  if (!act && !layer && e.key !== 'Delete' && e.key !== 'Backspace') return;
  e.preventDefault(); picked = p.item;
  if (act) change(p, act);
  else if (layer) { move(fit().pieces, p, layer); commit(); }
  else off(p.item);
}

function stage(edit) {
  const kids = fit().pieces.map(p => {
    const item = byId(state.items, p.item), on = edit && picked === p.item;
    const el = edit
      ? h('button', { type: 'button', className: 'piece' + (on ? ' on' : ''), 'data-k': 'p' + p.item, 'aria-label': item.name, 'aria-pressed': String(on), 'aria-describedby': 'keys', onclick: () => { picked = p.item; redraw(); }, onkeydown: e => keys(e, p), onpointerdown: e => drag(e, p, el) }, pic(item))
      : h('div', { className: 'piece' }, pic(item, item.name));
    if (on) el.append(h('span', { className: 'grip', 'aria-hidden': 'true', onpointerdown: e => drag(e, p, el, true) }));
    place(el, p);
    return el;
  });
  const model = photos.has(MODEL) ? h('img', { className: 'model', src: photos.get(MODEL).url, alt: 'Твоє фото', decoding: 'sync', draggable: false }) : mannequin();
  return h('div', { className: 'stage' }, h('div', { className: 'board' }, model, kids));
}
function tools() {
  const p = fit().pieces.find(x => x.item === picked);
  const hint = h('p', { className: 'mute', id: 'keys' }, p ? ['Тягни річ, щоб пересунути, кутик — щоб змінити розмір.', h('span', { className: 'keys' }, ' З клавіатури: стрілки, + і −, Page Up і Page Down для шару, Delete, щоб зняти.')] : fit().pieces.length ? 'Вибери річ на моделі, щоб пересунути її чи змінити розмір.' : 'Вибери річ із гардероба, щоб одягнути її.');
  if (!p) return h('div', { className: 'tools' }, hint);
  const b = (text, label, fn) => btn(text, fn, 'small', { 'aria-label': `${label}: ${byId(state.items, picked).name}`, 'data-k': label });
  return h('div', { className: 'tools' }, h('strong', {}, byId(state.items, picked).name), row(
    b('−', 'Зменшити', () => change(p, { w: p.w / 1.08 })), b('+', 'Збільшити', () => change(p, { w: p.w * 1.08 })),
    b('Шар нижче', 'Шар нижче', () => { move(fit().pieces, p, -1); commit(); }), b('Шар вище', 'Шар вище', () => { move(fit().pieces, p, 1); commit(); }),
    b('Зняти', 'Зняти', () => off(p.item))), hint);
}
function shelfView() {
  const worn = new Set(fit().pieces.map(p => p.item));
  return h('div', { className: 'shelf' }, chips({ '': 'Усе', ...CATS }, shelf, v => { shelf = v; redraw(); }, 'Категорія на полиці'),
    h('div', { className: 'rack', 'data-scroll': 'rack' }, filterItems(state.items, { cat: shelf }).map(x => btn(pic(x), () => {
      if (worn.has(x.id)) return off(x.id);
      wear(fit().pieces, state.items, x); picked = x.id; commit();
    }, '', { title: x.name, 'aria-label': x.name, 'aria-pressed': String(worn.has(x.id)), 'data-k': 's' + x.id }))));
}

async function saveOutfit(asNew) {
  const o = asNew === true ? null : current(), name = h('input', { value: o?.name ?? named, required: true, maxLength: 80, autocomplete: 'off', onchange: () => { name.value = name.value.trim(); } });
  await sheet(o ? 'Зберегти зміни в образі' : 'Новий образ', field('Назва', name), { onSave: async () => {
    const v = { name: name.value.trim(), pieces: copy(fit().pieces) };
    if (o) Object.assign(o, v); else { fit().id = uid(); state.outfits.unshift({ id: fit().id, fav: false, ...v }); }
    editing = false; picked = null; named = '';
    if (await commit()) say('Образ збережено');
  } });
}
function addAndWear() {
  pickFiles(async files => {
    const ids = await addItems(files);
    for (const id of ids) wear(fit().pieces, state.items, byId(state.items, id));
    if (ids.length) { editing = true; picked = ids.at(-1); commit(); }
  }, { multiple: true });
}

export function fitView() {
  const o = current(), edit = editing || !o || dirty(), pieces = fit().pieces;
  const outfits = Object.fromEntries([['', 'Новий образ'], ...state.outfits.map(x => [x.id, x.name])]);
  return [
    head(o ? 'Збережений образ' : 'Новий образ', 'Примірочна', 'Одягни модель у свої речі та збережи образ.'),
    h('div', { className: 'fit' },
      h('section', { className: 'card' },
        h('div', { className: 'sec' }, h('h2', {}, 'Твоя модель'), row(
          btn(photos.has(MODEL) ? 'Змінити фото' : 'Поставити своє фото', () => pickFiles(([f]) => setModel(f)), 'small', { 'data-k': 'model' }),
          photos.has(MODEL) && state.model && btn('Підігнати', markModel, 'small', { 'data-k': 'marks' }),
          photos.has(MODEL) && btn('Прибрати фото', async () => { if (await ask('Прибрати своє фото?', 'Замість нього буде намальований манекен. Образи не зміняться.', 'Прибрати')) { const old = state.model; state.model = null; if (!await commit({}, [MODEL])) { state.model = old; commit(); } } }, 'small'))),
        h('div', { className: edit ? 'work' : '' }, h('div', {}, stage(edit), edit && tools()), edit && (state.items.length ? shelfView() : h('div', { className: 'shelf empty' }, h('p', {}, 'У гардеробі ще немає речей. Додай фото першої, і вона зʼявиться тут.'), btn('+ Додати фото', () => addAndWear(), 'p'))))),
      h('section', { className: 'card' },
        h('div', { className: 'sec' }, h('h2', {}, 'Образ'), o && heart(o, 'fav')),
        field('Вибери образ', select(outfits, o?.id ?? '', { 'data-k': 'pick', onchange: e => openOutfit(e.target.value || null) })),
        flat(pieces),
        h('details', { open: true, 'data-keep': 'worn' }, h('summary', {}, `Речі (${pieces.length})`), pieces.length ? h('ul', { className: 'list' }, [...pieces].reverse().map(p => { // зверху той, хто на верхньому шарі
          const x = byId(state.items, p.item);
          return h('li', {}, h('span', { className: 'thumb' }, pic(x)), edit ? btn(x.name, () => { picked = x.id; redraw(); }, 'name', { 'aria-pressed': String(picked === x.id), 'data-k': 'n' + x.id }) : h('span', { className: 'name' }, x.name), edit && btn('×', () => off(x.id), 'x', { 'aria-label': 'Зняти: ' + x.name }));
        })) : h('p', { className: 'mute' }, 'Нічого не одягнено.')),
        h('div', { className: 'stack' },
          edit ? btn('Зберегти образ', saveOutfit, 'p', { disabled: !pieces.length, 'data-k': 'save' }) : btn('Редагувати образ', () => { editing = true; redraw(); }, 'p', { 'data-k': 'save' }),
          o && (edit ? dirty() && pieces.length > 0 && btn('Зберегти як новий образ', () => { named = o.name.slice(0, 72) + ' (копія)'; saveOutfit(true); }, '', { 'data-k': 'saveas' }) : btn('Зробити копію', () => copyOutfit(o.id), '', { 'data-k': 'copy' })),
          btn('+ Додати фото', () => addAndWear(), '', { 'data-k': 'add' }),
          edit && (o || pieces.length > 0) && btn(o ? 'Скасувати зміни' : 'Зняти все', async () => {
            if (dirty() && !await ask(o ? 'Скасувати зміни?' : 'Зняти все?', o ? 'Образ повернеться до збереженого.' : 'Незбережений образ зникне. Речі лишаться в гардеробі.', o ? 'Скасувати зміни' : 'Зняти все')) return;
            fit().pieces = copy(o?.pieces ?? []); editing = false; picked = null; commit();
          }, 'quiet')))),
  ];
}
