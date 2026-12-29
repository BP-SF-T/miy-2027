// Додавання фото: зменшити, прибрати рівне тло, підписати річ.
import { CATS, SEASONS, COLORS, MODEL, STAGE, BODY, uid, byId, plural, cutBackground, boxOf, goodMarks, nextRev, usesOf, removeItem } from './logic.js';
import { state, photos } from './store.js';
import { cloud } from './cloud.js';
import { h, btn, row, field, select, sheet, ask, commit, pickFiles, say, warn } from './ui.js';

const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
// повний знімок із телефона важить у десятки разів більше
async function shrink(file) {
  const im = await createImageBitmap(file), k = Math.min(1, 1000 / Math.max(im.width, im.height));
  const c = canvas(Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k)));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close();
  return c;
}
async function encode(c) {
  const to = type => new Promise(res => c.toBlob(res, type, .86));
  let b = await to('image/webp'); // Safari замість webp віддає png, прозорість там теж ціла
  if (b?.type === 'image/png') {
    const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let opaque = true;
    for (let i = 3; i < px.length && opaque; i += 4) opaque = px[i] === 255;
    if (opaque) b = await to('image/jpeg'); // прозорості нема, втрачати нічого, а файл у рази менший
  }
  if (!b) throw new Error('encode');
  return b;
}

// перегляд із повзунком; result() віддає полотно, яке треба зберегти
function cutter(src, on) {
  const px = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, src.width, src.height).data;
  const view = canvas(src.width, src.height), note = h('p', { className: 'mute', role: 'status' });
  view.setAttribute('role', 'img'); view.setAttribute('aria-label', 'Попередній перегляд');
  const tol = h('input', { type: 'range', min: 5, max: 160, value: 45 }), slider = field('Чутливість', tol);
  const mode = (value, text) => h('label', { className: 'radio' }, h('input', { type: 'radio', name: 'mode', value, checked: (value === 'cut') === on, onchange: paint }), text);
  const modes = h('fieldset', { className: 'modes' }, h('legend', {}, 'Тло'), mode('cut', 'Прибрати'), mode('keep', 'Залишити як є'));
  const cutting = () => modes.querySelector('input').checked;
  const g = view.getContext('2d'), whole = g.createPattern(src, 'no-repeat');
  let box, tool = null, strokes = []; // мазки лежать окремо, тому чутливість можна міняти й після них
  function line(s, from = 0) {
    g.save();
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = s.size; g.strokeStyle = whole;
    if (s.tool === 'erase') g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.moveTo(...s.pts[from]);
    for (const [x, y] of s.pts.slice(from)) g.lineTo(x + .01, y); // лінію нульової довжини canvas не малює, а один дотик теж має стирати
    g.stroke(); g.restore();
  }
  function measure() {
    box = boxOf(g.getImageData(0, 0, view.width, view.height).data, view.width, view.height);
    undo.disabled = !strokes.length;
    note.textContent = !box ? 'Прибралося все. Зменш чутливість або поверни мазок.' : cutting() ? 'Найкраще виходить на рівному тлі, що відрізняється від речі кольором. Зникає частина речі — зменш чутливість, лишається тло — збільш або зітри гумкою.' : '';
  }
  function paint() {
    slider.hidden = !cutting(); g.clearRect(0, 0, view.width, view.height);
    if (cutting()) g.putImageData(new ImageData(cutBackground(px, src.width, src.height, +tol.value).data, src.width, src.height), 0, 0); else g.drawImage(src, 0, 0);
    for (const s of strokes) line(s);
    measure();
  }
  const size = h('input', { type: 'range', min: 1, max: 20, value: 6 }), sizes = field('Розмір гумки', size);
  const brush = (name, text) => btn(text, () => { tool = tool === name ? null : name; show(); }, 'small', { value: name });
  const undo = btn('Скасувати мазок', () => { strokes.pop(); paint(); }, 'quiet small'), brushes = [brush('erase', 'Гумка'), brush('back', 'Повернути стерте')];
  function show() {
    for (const b of brushes) b.setAttribute('aria-pressed', String(b.value === tool));
    sizes.hidden = !tool; view.classList.toggle('brush', !!tool);
  }
  view.onpointerdown = e => {
    if (!tool || e.button || !e.isPrimary) return;
    e.preventDefault(); view.setPointerCapture(e.pointerId);
    const at = ev => { const r = view.getBoundingClientRect(); return [(ev.clientX - r.left) * view.width / r.width, (ev.clientY - r.top) * view.height / r.height]; };
    const s = { tool, size: size.value / 100 * Math.max(view.width, view.height), pts: [at(e)] };
    strokes.push(s); line(s);
    view.onpointermove = ev => { if (ev.pointerId === e.pointerId) { s.pts.push(at(ev)); line(s, s.pts.length - 2); } };
    view.onpointerup = view.onpointercancel = ev => { if (ev.pointerId === e.pointerId) { view.onpointermove = view.onpointerup = view.onpointercancel = null; measure(); } };
  };
  tol.oninput = paint; show(); paint();
  return {
    el: h('div', { className: 'cutter' }, h('div', { className: 'checker' }, view), modes, slider, row(brushes, undo), sizes, note),
    changed: () => cutting() || strokes.length > 0,
    result() {
      if (!box) return null;
      const c = canvas(box.w, box.h);
      c.getContext('2d').drawImage(view, -box.x, -box.y);
      return c;
    },
  };
}
const unreadable = names => warn(`Не відкрилося фото: ${names.join(', ')}. Спробуй зберегти його як JPG або PNG.`);
const FULL = 'Не вдалося зберегти: у браузері мало місця або запис заблоковано. Усе збережене раніше на місці.';

// вікно речі: нова (file) або наявна (item)
async function itemSheet({ file, item, step = '', more = false }) {
  let src, fresh = !!file;
  try { src = file || photos.has(item.id) ? await shrink(file || photos.get(item.id).blob) : null; } catch { if (item) unreadable([item.name]); return 'bad'; }
  let cut = src && cutter(src, fresh);
  const place = h('div', {}, cut?.el), said = h('p', { className: 'error', role: 'alert' });
  const name = h('input', { value: item?.name ?? '', required: true, maxLength: 80, autocomplete: 'off' }), note = h('textarea', { rows: 2, value: item?.note ?? '', maxLength: 1000 });
  const cat = select({ ...(item ? {} : { '': 'Вибери' }), ...CATS }, item?.cat ?? '', { required: true }), season = select(SEASONS, item?.season ?? 'all');
  const color = select(Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, v[0]])), item?.color ?? '');
  const swap = item && h('button', { type: 'button', onclick: () => pickFiles(async ([f]) => {
    try { src = await shrink(f); } catch { said.textContent = `Фото «${f.name}» не відкрилося.`; return; }
    fresh = true; cut = cutter(src, true); place.replaceChildren(cut.el);
  }) }, 'Замінити фото');
  const onSave = async () => {
    said.textContent = '';
    if (item && !byId(state.items, item.id)) { said.textContent = 'Цю річ щойно видалено на іншому пристрої.'; return false; }
    if (item) item = byId(state.items, item.id); // синхронізація могла підмінити обʼєкт
    const id = item?.id ?? uid(), put = {}, old = item && { ...item };
    let ar = item?.ar;
    if (cut && (fresh || cut.changed())) {
      const c = cut.result();
      if (!c) { said.textContent = 'Після прибирання тла нічого не лишилося. Зменш чутливість або залиш фото як є.'; return false; }
      try { put[id] = await encode(c); } catch { said.textContent = 'Не вдалося обробити фото.'; return false; }
      ar = c.width / c.height;
    }
    const v = { name: name.value.trim(), cat: cat.value, color: color.value, season: season.value, note: note.value.trim(), ar, rev: put[id] ? nextRev(item?.rev) : item.rev };
    if (item) Object.assign(item, v); else state.items.unshift({ id, fav: false, ...v });
    if (await commit(put)) { saved = id; return; }
    // не записалося: повертаємо, як було, вікно з уведеним лишається
    if (item) Object.assign(item, old); else state.items.shift();
    commit(); said.textContent = FULL;
    return false;
  };
  let saved = null;
  const trim = () => { name.value = name.value.trim(); }; // самі пробіли не вважаємо назвою
  name.onchange = trim;
  const r = await sheet((item ? 'Змінити річ' : 'Нова річ') + step, h('div', { className: 'two' }, h('div', {}, place, swap && row(swap)), h('div', {}, field('Назва', name), field('Категорія', cat), field('Колір', color), field('Сезон', season), field('Примітка, якщо треба', note), said)),
    { wide: true, onSave, extra: item ? [['Видалити', 'del']] : more ? [['Пропустити', 'skip']] : [] });
  return r === true ? saved : r;
}
export async function editItem(item) {
  if (await itemSheet({ item }) !== 'del') return;
  const { outfits, trips } = usesOf(state, item.id), names = list => list.map(x => `«${x.name}»`).join(', ');
  const used = [outfits.length && 'в образах: ' + names(outfits), trips.length && 'у поїздках: ' + names(trips)].filter(Boolean).join('; ');
  if (!await ask(`Видалити «${item.name}»?`, (used ? `Ця річ є ${used}. Вона зникне й звідти, решта лишиться. ` : '') + 'Скасувати видалення не можна.', 'Видалити')) return;
  removeItem(state, item.id);
  if (await commit({}, [item.id])) say('Річ видалено');
}
// додає по черзі; повертає номери збережених речей
export async function addItems(files) {
  const added = [], failed = [];
  for (const [i, file] of files.entries()) {
    const r = await itemSheet({ file, step: files.length > 1 ? `, фото ${i + 1} з ${files.length}` : '', more: i < files.length - 1 });
    if (r === null) break;
    if (r === 'bad') failed.push(file.name); else if (r !== 'skip') added.push(r);
  }
  if (failed.length) unreadable(failed); // наприкінці: під вікном попередження не видно
  if (added.length) {
    navigator.storage?.persist?.(); // просимо не чистити гардероб, коли на пристрої мало місця
    say(`Додано ${plural(added.length, 'річ', 'речі', 'речей')}`);
  }
  return added;
}
export async function setModel(file) {
  let src;
  try { src = await shrink(file); } catch { return unreadable([file.name]); }
  const cut = cutter(src, false), said = h('p', { className: 'error', role: 'alert' });
  const done = await sheet('Твоє фото', [h('p', {}, 'Підійде знімок на повний зріст, анфас. ' + (cloud.on ? 'Синхронізація ввімкнена, тому фото в зашифрованому вигляді піде й у твоє приватне сховище.' : 'Фото лишається тільки в цьому браузері.')), cut.el, said], { onSave: async () => {
    const c = cut.result();
    if (!c) { said.textContent = 'Після прибирання тла нічого не лишилося.'; return false; }
    let blob;
    try { blob = await encode(c); } catch { said.textContent = 'Не вдалося обробити фото.'; return false; }
    const old = state.model;
    state.model = { rev: nextRev(old?.rev), marks: null };
    if (await commit({ [MODEL]: blob })) return;
    state.model = old; commit(); said.textContent = FULL; return false;
  } });
  if (done) await markModel();
}

// пʼять точок тіла: за ними речі стають на місце на власному фото
const DOTS = { head: 'Маківка', left: 'Плече', right: 'Плече', waist: 'Талія', feet: 'Стопи' };
export async function markModel() {
  const m = structuredClone(state.model.marks ?? BODY), said = h('p', { className: 'error', role: 'alert' });
  const board = h('div', { className: 'marks' }, h('img', { src: photos.get(MODEL).url, alt: 'Твоє фото', draggable: false }));
  for (const [k, text] of Object.entries(DOTS)) {
    const put = (x, y) => {
      m[k] = { x: Math.min(STAGE.w, Math.max(0, x)), y: Math.min(STAGE.h, Math.max(0, y)) };
      dot.style.left = m[k].x / STAGE.w * 100 + '%'; dot.style.top = m[k].y / STAGE.h * 100 + '%'; said.textContent = '';
    };
    const dot = h('button', { type: 'button', className: 'spot ' + k, 'aria-label': `${text}${{ left: ' ліворуч', right: ' праворуч' }[k] ?? ''}: пересунь стрілками`, onkeydown: e => {
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (by) { e.preventDefault(); put(m[k].x + by[0], m[k].y + by[1]); }
    }, onpointerdown: e => {
      if (e.button || !e.isPrimary) return;
      e.preventDefault(); dot.focus({ preventScroll: true }); dot.setPointerCapture(e.pointerId);
      const r = board.getBoundingClientRect(), from = { ...m[k] };
      dot.onpointermove = ev => { if (ev.pointerId === e.pointerId) put(from.x + (ev.clientX - e.clientX) / r.width * STAGE.w, from.y + (ev.clientY - e.clientY) / r.height * STAGE.h); };
      dot.onpointerup = dot.onpointercancel = ev => { if (ev.pointerId === e.pointerId) dot.onpointermove = dot.onpointerup = dot.onpointercancel = null; };
    } }, h('span', {}, text));
    put(m[k].x, m[k].y); board.append(dot);
  }
  await sheet('Підігнати під тіло', [h('p', { className: 'mute' }, 'Перетягни кружечки на своє тіло. Тоді речі й збережені образи одразу ставатимуть на місце.'), board, said], { cancel: 'Пропустити', onSave: () => {
    if (!goodMarks(m)) { said.textContent = 'Точки мають іти згори вниз: маківка, плечі, талія, стопи, а плечі — ліворуч і праворуч.'; return false; }
    state.model.marks = m; commit();
  } });
}
