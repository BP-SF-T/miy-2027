import { at, register, draw, go as open, busy, reloadFrom } from '../shell.js';
import { saveCopy } from '../backup.js';
import { CATS, SEASONS, uid, iso, parse, byId, plural, monthGrid, shiftMonth, filterItems, removeOutfit, packList, needCopy } from './logic.js';
import { state, ready, onOtherTab, copied, changedAt, noteCopy } from './store.js';
import { cloud, startCloud } from './cloud.js';
import { h, btn, row, head, sheet, ask, field, select, chips, choose, pic, dot, flat, heart, commit, redraw, onDraw, pickFiles, say, warn } from './ui.js';
import { addItems, editItem } from './photo.js';
import { fitView, openOutfit, copyOutfit } from './fit.js';
import { dayName, outfitEntries, pickDay } from './day.js';

const today = () => iso(new Date());
const fmt = (d, o) => parse(d).toLocaleDateString('uk-UA', o);
const go = tab => open('garderob', tab);

function reminder() {
  if ((cloud.on && !cloud.error) || !needCopy({ items: state.items.length, changed: changedAt(), ...copied, now: Date.now() })) return null;
  return h('section', { className: 'card remind' }, h('p', {}, copied.at ? `Останню копію збережено ${new Date(copied.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}, відтоді гардероб змінився.` : 'Копії гардероба ще немає. Збережи копію, щоб не втратити його.'),
    row(btn('Зберегти копію', async () => { if (await saveCopy()) redraw(); }, 'p small'), btn('Пізніше', async () => { await noteCopy({ later: Date.now() }); redraw(); }, 'quiet small')));
}

// ---- Гардероб
const filter = { cat: '', season: '', fav: false, q: '' };
function itemsView() {
  const add = props => pickFiles(files => addItems(files), props);
  const adders = () => [btn('+ Додати фото', () => add({ multiple: true }), 'p', { 'data-k': 'add' }), btn('Зняти камерою', () => add({ capture: 'environment' }), 'touch')];
  if (!state.items.length) return [
    head('Поки порожньо', 'Гардероб', 'Тут будуть фото твоїх речей.'),
    h('section', { className: 'card first' }, h('h2', {}, 'Почни з однієї речі'),
      h('ol', {}, h('li', {}, 'Розклади її на рівному тлі іншого кольору: темну на світлому, світлу на темному.'), h('li', {}, 'Сфотографуй зверху, щоб річ умістилася повністю.'), h('li', {}, 'Додай фото. Тло можна прибрати одразу.')),
      row(...adders())),
  ];
  const grid = h('div', { className: 'grid' }), found = h('p', { className: 'mute', role: 'status' });
  const fill = () => {
    const list = filterItems(state.items, filter);
    found.textContent = list.length === state.items.length ? '' : list.length ? 'Знайдено: ' + plural(list.length, 'річ', 'речі', 'речей') : 'Нічого не знайшлося. Зміни фільтр або пошук.';
    grid.replaceChildren(...list.map(x => h('article', { className: 'item' },
      h('button', { type: 'button', className: 'open', 'data-k': 'i' + x.id, 'aria-label': 'Змінити: ' + x.name, onclick: () => editItem(x) }, h('span', { className: 'photo' }, pic(x)), h('span', { className: 'name' }, x.name), h('span', { className: 'meta' }, dot(x.color), `${CATS[x.cat]}, ${SEASONS[x.season].toLowerCase()}`)),
      heart(x, 'f' + x.id))));
  };
  fill();
  return [
    head(plural(state.items.length, 'річ', 'речі', 'речей'), 'Гардероб', 'Натисни на річ, щоб змінити або видалити її.', ...adders()),
    h('div', { className: 'filters' }, chips({ '': 'Усе', ...CATS }, filter.cat, v => { filter.cat = v; redraw(); }, 'Категорія'),
      row(h('input', { type: 'search', placeholder: 'Пошук', 'aria-label': 'Пошук за назвою, кольором або приміткою', value: filter.q, 'data-k': 'q', oninput: e => { filter.q = e.target.value; fill(); } }),
        select({ '': 'Будь-який сезон', ...SEASONS }, filter.season, { 'aria-label': 'Сезон', 'data-k': 'season', onchange: e => { filter.season = e.target.value; fill(); } }),
        btn('Улюблені', () => { filter.fav = !filter.fav; redraw(); }, '', { 'aria-pressed': String(filter.fav), 'data-k': 'favs' }))),
    found, grid,
  ];
}

// ---- Образи
async function dropOutfit(o) {
  const days = Object.values(state.days).filter(x => x === o.id).length, trips = state.trips.filter(t => t.outfits.includes(o.id)).length;
  const used = [days && `у календарі (${plural(days, 'день', 'дні', 'днів')})`, trips && `у валізі (${plural(trips, 'поїздка', 'поїздки', 'поїздок')})`].filter(Boolean).join(' і ');
  if (!await ask(`Видалити «${o.name}»?`, (used ? `Цей образ є ${used}. Він зникне й звідти. ` : '') + 'Самі речі лишаться в гардеробі.', 'Видалити')) return;
  removeOutfit(state, o.id);
  if (await commit()) say('Образ видалено');
}
const toFit = async id => { if (await openOutfit(id)) go('fit'); };
let favOutfits = false;
function outfitsView() {
  if (!state.outfits.length) return [head('Поки порожньо', 'Образи', 'Тут будуть збережені поєднання речей.'), h('section', { className: 'card first' }, h('p', {}, 'Склади перший образ у примірочній: одягни модель і натисни «Зберегти образ».'), row(btn('Відкрити примірочну', () => go('fit'), 'p')))];
  const list = state.outfits.filter(o => !favOutfits || o.fav);
  return [
    head(plural(state.outfits.length, 'образ', 'образи', 'образів'), 'Образи', 'Збережені поєднання речей.', btn('+ Новий образ', () => toFit(null), 'p')),
    h('div', { className: 'filters' }, row(btn('Улюблені', () => { favOutfits = !favOutfits; redraw(); }, '', { 'aria-pressed': String(favOutfits), 'data-k': 'favs' }))),
    !list.length && h('p', { className: 'mute' }, 'Улюблених образів ще немає. Познач образ сердечком.'),
    h('div', { className: 'grid big' }, list.map(o => h('article', { className: 'item' },
      h('button', { type: 'button', className: 'open', 'aria-label': 'Відкрити в примірочній: ' + o.name, 'data-k': 'o' + o.id, onclick: () => toFit(o.id) }, flat(o.pieces), h('span', { className: 'name' }, o.name), h('span', { className: 'meta' }, plural(o.pieces.length, 'річ', 'речі', 'речей'))),
      heart(o, 'f' + o.id), h('div', { className: 'acts' }, btn('Копіювати', async () => { if (await copyOutfit(o.id)) go('fit'); }, 'quiet small', { 'aria-label': 'Копіювати: ' + o.name }), btn('Видалити', () => dropOutfit(o), 'quiet small', { 'aria-label': 'Видалити: ' + o.name }))))),
  ];
}

// ---- Календар
let month = today().slice(0, 7);
function calendarView() {
  const now = today(), y = +month.slice(0, 4), m = +month.slice(5) - 1, turn = n => { month = shiftMonth(month, n); redraw(); };
  const name = fmt(month + '-01', { month: 'long' }), planned = byId(state.outfits, state.days[now]);
  return [
    head(`Сьогодні ${dayName(now)}`, 'Календар', planned ? `На сьогодні: ${planned.name}` : 'Натисни на день, щоб поставити образ.'),
    h('section', { className: 'card' },
      h('div', { className: 'sec' }, h('h2', { 'aria-live': 'polite' }, `${name[0].toUpperCase()}${name.slice(1)} ${y}`), row(btn('‹', () => turn(-1), 'small', { 'aria-label': 'Попередній місяць', 'data-k': 'prev' }), btn('Сьогодні', () => { month = today().slice(0, 7); redraw(); }, 'small', { 'data-k': 'now' }), btn('›', () => turn(1), 'small', { 'aria-label': 'Наступний місяць', 'data-k': 'next' }))),
      h('div', { className: 'month' }, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(x => h('span', { className: 'wd', 'aria-hidden': 'true' }, x)),
        monthGrid(y, m).map(d => {
          const o = byId(state.outfits, state.days[d]);
          return h('button', { type: 'button', className: 'day' + (d === now ? ' today' : '') + (d.startsWith(month) ? '' : ' out'), 'data-k': d, 'aria-current': d === now ? 'date' : null, 'aria-label': `${dayName(d)}, ${o ? 'образ: ' + o.name : 'без образу'}`, onclick: () => pickDay(d) }, h('span', { className: 'num' }, +d.slice(8)), o && flat(o.pieces), o && h('span', { className: 'name' }, o.name));
        }))),
  ];
}

// ---- Валіза
async function editTrip(t) {
  const input = props => h('input', { required: true, ...props });
  const name = input({ value: t?.name ?? '', maxLength: 80, autocomplete: 'off', onchange: () => { name.value = name.value.trim(); } });
  const from = input({ type: 'date', min: '2000-01-01', max: '2099-12-31', value: t?.from ?? today() }), to = input({ type: 'date', min: '2000-01-01', max: '2099-12-31', value: t?.to ?? today() });
  const check = () => to.setCustomValidity(to.value && to.value < from.value ? 'Кінець не може бути раніше за початок.' : '');
  from.oninput = to.oninput = check;
  const r = await sheet(t ? 'Змінити поїздку' : 'Нова поїздка', [field('Куди', name), row(field('Від', from), field('До', to))], { extra: t ? [['Видалити', 'del']] : [], onSave: () => {
    const v = { name: name.value.trim(), from: from.value, to: to.value };
    if (t) Object.assign(t, v); else state.trips.push({ id: uid(), ...v, outfits: [], items: [], packed: [] });
    commit();
  } });
  if (r === 'del' && await ask(`Видалити «${t.name}»?`, 'Зникне поїздка і її список. Речі й образи лишаться.', 'Видалити')) { state.trips = state.trips.filter(x => x !== t); commit(); }
}
function tripCard(t) {
  const list = packList(state, t), done = list.filter(x => t.packed.includes(x.id)).length;
  const add = (key, title, entries) => async () => { const got = await choose(title, entries, t[key]); if (got) { t[key] = got; commit(); } };
  const outfits = t.outfits.map(id => byId(state.outfits, id).name);
  return h('section', { className: 'card' },
    h('div', { className: 'sec' }, h('div', {}, h('h2', {}, t.name), h('p', { className: 'mute' }, t.from === t.to ? dayName(t.from) : `${dayName(t.from)} – ${dayName(t.to)}`)), btn('Змінити', () => editTrip(t), 'small', { 'aria-label': 'Змінити: ' + t.name, 'data-k': 'e' + t.id })),
    outfits.length > 0 && h('p', {}, 'Образи: ' + outfits.join(', ')),
    row(state.outfits.length > 0 && btn('Вибрати образи', add('outfits', 'Образи у валізу', outfitEntries()), '', { 'data-k': 'o' + t.id }), state.items.length > 0 && btn('Вибрати окремі речі', add('items', 'Окремі речі у валізу', state.items.map(x => ({ id: x.id, name: x.name, kid: pic(x) }))), '', { 'data-k': 'i' + t.id })),
    !state.items.length && h('p', { className: 'mute' }, 'Спершу додай речі в гардероб, тоді їх можна буде покласти сюди.'),
    list.length > 0 && [h('p', { className: 'count' }, done === list.length ? 'Усе спаковано' : `Спаковано ${done} з ${list.length}`),
      h('ul', { className: 'list' }, list.map(x => h('li', {}, h('label', { className: 'tick' }, h('input', { type: 'checkbox', checked: t.packed.includes(x.id), 'data-k': t.id + x.id, onchange: e => { t.packed = e.target.checked ? [...t.packed, x.id] : t.packed.filter(id => id !== x.id); commit(); } }), h('span', { className: 'thumb' }, pic(x)), h('span', { className: 'name' }, x.name)))))]);
}
function tripsView() {
  const now = today(), by = (a, b) => a.from.localeCompare(b.from), past = state.trips.filter(t => t.to < now).sort(by).reverse(), next = state.trips.filter(t => t.to >= now).sort(by);
  return [
    head(state.trips.length ? plural(state.trips.length, 'поїздка', 'поїздки', 'поїздок') : 'Поки порожньо', 'Валіза', 'Список речей у дорогу з образів і окремих речей, без повторів.', btn('+ Нова поїздка', () => editTrip(), 'p', { 'data-k': 'new' })),
    h('div', { className: 'trips' }, next.map(tripCard)),
    past.length > 0 && h('details', { className: 'past', 'data-keep': 'past' }, h('summary', {}, `Минулі (${past.length})`), h('div', { className: 'trips' }, past.map(tripCard))),
  ];
}

let loaded = false;
const page = view => () => (loaded ? view() : [head('Завантаження…', 'Гардероб', '')]);
register('garderob', { name: 'Гардероб', tabs: {
  items: ['Речі', page(() => [reminder(), itemsView()]), true], fit: ['Примірочна', page(fitView)], outfits: ['Образи', page(outfitsView), true], calendar: ['Календар', page(calendarView)], trips: ['Валіза', page(tripsView), true],
} });
const show = () => { draw('garderob'); if (at.sec === 'plan' && at.tab === 'today') draw('plan'); }; // у «Графіку» видно образ дня
onDraw(show);
onOtherTab(() => { if (at.sec === 'garderob' && document.querySelector('dialog[open]')) warn('Гардероб змінено в іншій вкладці. Онови сторінку, інакше нове тут не збережеться.'); else reloadFrom('garderob'); });
ready.then(problem => {
  loaded = true; show(); warn(problem);
  startCloud({ uiBusy: busy, changed: got => { if (got || at.sec === 'data') show(); } });
});
