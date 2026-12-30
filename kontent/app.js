// «Контент»: задачі на день, голосовий ввід і кнопки, що відкривають новий чат Claude з готовим запитом.
// shortcut: задачі лежать лише в localStorage цього браузера, без синхронізації й резервної копії в «Даних»; додати, коли знадобиться на кількох пристроях.
import { register, draw } from '../shell.js';
import { h, btn, del, toast } from '../forma/app.js';
import { iso, ASKS, prompt, claudeUrl, split } from './logic.js';

const KEY = 'kontent-2027';
const load = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return { tasks: Array.isArray(x?.tasks) ? x.tasks : [], who: x?.who || '' }; } catch { return { tasks: [], who: '' }; } };
let S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Не збережено: пам’ять браузера переповнена або заблокована.'); } render(); };
addEventListener('storage', e => { if (e.key === KEY) { S = load(); render(); } }); // змінили в іншій вкладці
const render = () => draw('kontent');
const today = () => iso(new Date());

const draft = { text: '', day: '' };
const fmt = d => new Date(d + 'T12:00').toLocaleDateString('uk-UA', { weekday: 'short', day: 'numeric', month: 'short' });
const ask = text => { if (text.trim()) window.open(claudeUrl(text), '_blank', 'noopener'); else toast('Спершу напиши або скажи, що треба.'); };

// ---- голос: розпізнає сам браузер (Chrome, Edge, Safari), у Firefox кнопки не буде
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function listen() {
  if (rec) return rec.stop();
  rec = new Rec(); rec.lang = 'uk-UA'; rec.interimResults = false;
  rec.onresult = e => { draft.text = [draft.text.trim(), ...[...e.results].map(r => r[0].transcript)].filter(Boolean).join(' '); };
  rec.onerror = e => toast(e.error === 'not-allowed' ? 'Дозволь сайту мікрофон у налаштуваннях браузера.' : 'Не почув. Спробуй ще раз.');
  rec.onend = () => { rec = null; render(); };
  rec.start(); render();
}

function add() {
  const text = draft.text.trim();
  if (!text) return toast('Спершу напиши або скажи, що треба.');
  S.tasks.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, day: draft.day || today(), done: false, at: Date.now() });
  draft.text = ''; save();
}
const flip = t => { t.done = !t.done; t.at = Date.now(); save(); };
const drop = t => { S.tasks = S.tasks.filter(x => x !== t); save(); };

const item = t => h('li', { className: 'k-task' + (t.done ? ' k-done' : '') },
  h('label', {}, h('input', { type: 'checkbox', checked: t.done, 'data-k': 'c' + t.id, onchange: () => flip(t) }), h('span', {}, t.text)),
  h('small', { className: t.day < today() && !t.done ? 'bad' : '' }, t.day === today() ? 'сьогодні' : fmt(t.day)),
  del('d' + t.id, () => drop(t)));

function view() {
  const { now, later, done } = split(S.tasks, today());
  const text = h('textarea', { id: 'k-text', rows: 3, placeholder: 'Наприклад: зробити контент-план для кав’ярні на тиждень', 'aria-label': 'Що треба зробити', value: draft.text, oninput: e => { draft.text = e.target.value; } });
  const who = h('input', { id: 'k-who', type: 'text', value: S.who, placeholder: 'відеомонтажер, кав’ярня, особистий блог…', oninput: e => { S.who = e.target.value; }, onchange: save });
  return [
    h('h1', { tabIndex: -1 }, 'Контент на сьогодні'),
    h('section', { className: 'k-card' },
      h('h2', {}, 'Що треба?'), text,
      h('div', { className: 'row' },
        Rec && btn('k-mic', rec ? '■ Зупинити' : '🎤 Сказати', listen, rec ? 'p' : '', { 'aria-pressed': String(!!rec) }),
        h('input', { type: 'date', id: 'k-day', 'aria-label': 'На який день', value: draft.day || today(), onchange: e => { draft.day = e.target.value; } }),
        btn('k-add', 'Додати в задачі', add, 'p'),
        btn('k-ask', 'Спитати Claude', () => ask(draft.text))),
      rec && h('p', { className: 'soft', role: 'status' }, 'Слухаю…')),
    h('section', { className: 'k-card' },
      h('h2', {}, 'Запит до Claude'),
      h('p', { className: 'soft' }, 'Кнопка відкриває новий чат Claude з уже написаним запитом. Текст із поля вище додасться як уточнення.'),
      h('label', { className: 'f' }, 'Для кого контент', who),
      h('div', { className: 'row' }, Object.entries(ASKS).map(([k, [name]]) => btn('k-' + k, name, () => ask(prompt(k, S.who, draft.text)))))),
    h('section', {},
      h('h2', {}, now.length ? `Сьогодні: ${now.length}` : 'На сьогодні все зроблено'),
      h('ul', { className: 'k-list' }, now.map(item)),
      later.length > 0 && [h('h2', {}, 'Далі'), h('ul', { className: 'k-list' }, later.map(item))],
      done.length > 0 && h('details', { 'data-keep': 'done' }, h('summary', {}, `Зроблено: ${done.length}`), h('ul', { className: 'k-list' }, done.slice(0, 30).map(item)))),
  ];
}

register('kontent', { name: 'Контент', tabs: { today: ['Сьогодні', view] } });
