// Оболонка: розділи, сторінки, меню. Розділи реєструються самі й не знають один про одного.
const app = document.getElementById('app'), nav = document.getElementById('nav'), top = document.getElementById('sections');
const sections = {}; // id -> { name, tabs: { id: [назва, екран, sky] }, before }
const last = {}; // остання відкрита сторінка кожного розділу
export const at = { sec: '', tab: '' };
export const register = (id, def) => { sections[id] = def; };

const button = (text, on, onclick) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick }); if (on) b.setAttribute('aria-current', 'page'); return b; };
function read() {
  const [s, t] = location.hash.slice(1).split('/'), sec = Object.hasOwn(sections, s) ? s : 'plan', { tabs } = sections[sec];
  Object.assign(at, { sec, tab: Object.hasOwn(tabs, t) ? t : Object.keys(tabs)[0] });
  last[sec] = at.tab;
}
let shown = '';
function render() {
  const { name, tabs, before } = sections[at.sec], [title, view, sky] = tabs[at.tab], here = `${at.sec}/${at.tab}`, same = shown === here;
  const f = document.activeElement, mine = same && app.contains(f), k = mine && f.dataset.k, id = mine && f.id, y = scrollY;
  let sel = null; try { sel = mine ? f.selectionStart : null; } catch {}
  const opened = Object.fromEntries([...app.querySelectorAll('details[data-keep]')].map(d => [d.dataset.keep, d.open]));
  const boxes = Object.fromEntries([...app.querySelectorAll('[data-scroll]')].map(e => [e.dataset.scroll, [e.scrollLeft, e.scrollTop]]));
  before?.(!same);
  document.body.className = `s-${at.sec} v-${at.tab}${sky ? ' sky' : ''}`;
  document.title = `${title} · Мій 2027`;
  top.replaceChildren(...Object.entries(sections).map(([s, d]) => button(d.name, s === at.sec, () => go(s))));
  const list = Object.entries(tabs);
  nav.hidden = list.length < 2; nav.setAttribute('aria-label', `Сторінки: ${name}`);
  nav.replaceChildren(...list.map(([t, [text]]) => button(text, t === at.tab, () => go(at.sec, t))));
  app.replaceChildren(...[view()].flat(3).filter(Boolean));
  shown = here;
  if (!same) return;
  for (const e of app.querySelectorAll('[data-scroll]')) if (boxes[e.dataset.scroll]) [e.scrollLeft, e.scrollTop] = boxes[e.dataset.scroll];
  for (const d of app.querySelectorAll('details[data-keep]')) if (d.dataset.keep in opened) d.open = opened[d.dataset.keep];
  scrollTo(0, y);
  const el = (k && app.querySelector(`[data-k="${CSS.escape(k)}"]`)) || (id && document.getElementById(id));
  if (el) { el.focus({ preventScroll: true }); if (sel != null) try { el.setSelectionRange(sel, sel); } catch {} }
  else if (k) app.querySelector('h1')?.focus({ preventScroll: true });
}
function open() { render(); scrollTo(0, 0); if (!document.querySelector('dialog[open]')) app.querySelector('h1')?.focus({ preventScroll: true }); }
export function go(sec, tab = last[sec] || Object.keys(sections[sec].tabs)[0]) {
  const hash = `#${sec}/${tab}`;
  if (location.hash !== hash) history.pushState(null, '', hash);
  read(); open();
}
// розділ змінився: перемалювати, лише якщо його видно («Дані» показують стан усіх)
let later;
export function draw(sec) {
  if (!at.sec) return; // розділи ще реєструються
  if (at.sec === sec) return render();
  if (at.sec !== 'data') return;
  clearTimeout(later);
  if (busy()) later = setTimeout(draw, 1000, sec); else render(); // у «Даних» саме вводять код чи пароль
}
// «Назад» спершу прибирає вікно: без свого розділу воно втрачає вигляд
export function boot() { read(); render(); addEventListener('popstate', () => { if (location.hash.startsWith('#c=')) location.reload(); else { for (const d of document.querySelectorAll('dialog[open]')) d.close(); read(); open(); } }); }

// попередження від різних розділів не затирають одне одного
const notes = {};
export function warn(sec, text) {
  notes[sec] = text;
  const el = document.getElementById('warn'), all = Object.values(notes).filter(Boolean);
  el.hidden = !all.length; el.textContent = all.join(' ');
}

let down = false; // палець або кнопка миші натиснуті: щось саме тягнуть
addEventListener('pointerdown', () => { down = true; }, true);
for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => { down = false; }, true);
addEventListener('blur', e => { if (e.target === window) down = false; }); // лише вікно, не кнопка, що втратила фокус
const typing = () => !document.hidden && document.activeElement?.matches('textarea,input:not([type=checkbox],[type=radio],[type=file],[type=range])');
export const busy = () => !!document.querySelector('dialog[open], .dragging') || down || typing();
// інша вкладка зберегла новіше: оновитися, але не посеред тренування чи набору в іншому розділі
export function reloadFrom(sec) { if (at.sec !== sec && busy()) setTimeout(reloadFrom, 1000, sec); else location.reload(); }
