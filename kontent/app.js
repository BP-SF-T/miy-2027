// «Контент»: ідеї й задачі зі статусами, банк ідей з «Розбором», голосовий ввід, інсайти і кнопки, що відкривають новий чат Claude з готовим запитом.
// shortcut: дані лежать лише в localStorage цього браузера, без синхронізації й резервної копії в «Даних»; додати, коли знадобиться на кількох пристроях.
import { register, draw } from '../shell.js';
import { h, btn, del, toast } from '../forma/app.js';
import { iso, STAGES, PUBLISHED, stageOf, ASKS, FORMATS, LINKS, prompt, script, link, topIdeas, claudeUrl, split, stale, sums } from './logic.js';

const KEY = 'kontent-2027';
const list = v => Array.isArray(v) ? v : [];
const load = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); return { tasks: list(x?.tasks), who: x?.who || '', posts: list(x?.posts) }; } catch { return { tasks: [], who: '', posts: [] }; } };
let S = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Не збережено: пам’ять браузера переповнена або заблокована.'); } render(); };
addEventListener('storage', e => { if (e.key === KEY) { S = load(); render(); } }); // змінили в іншій вкладці
const render = () => draw('kontent');
const today = () => iso(new Date());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const draft = { text: '', day: '', url: '', post: { url: '', title: '', day: '', views: '' } };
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

function add(day) {
  const text = draft.text.trim();
  if (!text) return toast('Спершу напиши або скажи, що треба.');
  S.tasks.push({ id: uid(), text, day, stage: 0, at: Date.now(), made: Date.now() });
  draft.text = ''; save();
  if (!day) toast('Додано в банк ідей.');
}
const set = (t, k, v) => { t[k] = v; t.at = Date.now(); delete t.done; save(); };
const drop = t => { S.tasks = S.tasks.filter(x => x !== t); save(); };

const stageSel = t => h('select', { 'data-k': 's' + t.id, 'aria-label': 'Статус: ' + t.text, onchange: e => set(t, 'stage', +e.target.value) },
  STAGES.map((n, i) => h('option', { value: i, selected: stageOf(t) === i }, n)));
const dayIn = t => h('input', { type: 'date', 'data-k': 'v' + t.id, value: t.day || '', 'aria-label': 'Дата: ' + t.text, onchange: e => set(t, 'day', e.target.value) });

const item = t => h('li', { className: 'k-task' + (stageOf(t) === PUBLISHED ? ' k-done' : '') },
  h('div', { className: 'k-top' },
    stageSel(t), h('span', { className: 'k-text' }, t.text),
    t.day && h('small', { className: t.day < today() && stageOf(t) < PUBLISHED ? 'bad' : '' }, t.day === today() ? 'сьогодні' : fmt(t.day))),
  h('div', { className: 'k-acts' },
    h('span', { className: 'soft' }, 'Сценарій у Claude:'),
    Object.entries(FORMATS).map(([k, [name]]) => btn('f' + k + t.id, name, () => ask(script(k, t.text, S.who)), 't')),
    dayIn(t), del('d' + t.id, () => drop(t))));

const ul = ts => h('ul', { className: 'k-list' }, ts.map(item));

function todayView() {
  const { now, later, done } = split(S.tasks, today());
  const old = stale(S.tasks, Date.now());
  const text = h('textarea', { id: 'k-text', rows: 3, placeholder: 'Наприклад: як я прийшов у відеомонтаж, або: зробити контент-план на тиждень', 'aria-label': 'Ідея або задача', value: draft.text, oninput: e => { draft.text = e.target.value; } });
  const who = h('textarea', { id: 'k-who', rows: 3, value: S.who, placeholder: 'Ніша, для кого, тон, приклади. Напр.: відеомонтаж і моушн-дизайн, @okyostudio, пишу просто й з гумором, аудиторія — малий бізнес і блогери', oninput: e => { S.who = e.target.value; }, onchange: save });
  return [
    h('h1', { tabIndex: -1 }, 'Контент на сьогодні'),
    old.length > 0 && h('p', { className: 'k-card k-warn' }, `${old.length} ${old.length === 1 ? 'ідея лежить' : 'ідей лежать'} понад 10 днів без дати. `, h('a', { href: '#kontent/ideas' }, 'Розібрати')),
    h('section', { className: 'k-card' },
      h('h2', {}, 'Що треба?'), text,
      h('div', { className: 'row' },
        Rec && btn('k-mic', rec ? '■ Зупинити' : '🎤 Сказати', listen, rec ? 'p' : '', { 'aria-pressed': String(!!rec) }),
        h('input', { type: 'date', id: 'k-day', 'aria-label': 'На який день', value: draft.day || today(), onchange: e => { draft.day = e.target.value; } }),
        btn('k-add', 'Додати на дату', () => add(draft.day || today()), 'p'),
        btn('k-bank', 'В банк ідей', () => add('')),
        btn('k-ask', 'Спитати Claude', () => draft.text.trim() ? ask(prompt('', S.who, draft.text)) : toast('Спершу напиши або скажи, що треба.'))),
      rec && h('p', { className: 'soft', role: 'status' }, 'Слухаю…')),
    h('section', {},
      h('h2', {}, now.length ? `Сьогодні: ${now.length}` : 'На сьогодні все опубліковано'),
      ul(now),
      later.length > 0 && [h('h2', {}, 'Далі'), ul(later)],
      done.length > 0 && h('details', { 'data-keep': 'done' }, h('summary', {}, `Опубліковано: ${done.length}`), ul(done.slice(0, 30)))),
    h('section', { className: 'k-card' },
      h('h2', {}, 'Запит до Claude'),
      h('p', { className: 'soft' }, 'Кнопка відкриває новий чат Claude з уже написаним запитом. Текст із поля «Що треба?» додасться як уточнення, «Про мене» — до кожного запиту.'),
      h('label', { className: 'f' }, 'Про мене', who),
      h('div', { className: 'row' }, Object.entries(ASKS).map(([k, [name]]) => btn('k-' + k, name, () => ask(prompt(k, S.who, draft.text)))))),
  ];
}

function ideasView() {
  const { ideas } = split(S.tasks, today());
  const old = new Set(stale(S.tasks, Date.now())), fresh = ideas.filter(t => !old.has(t));
  return [
    h('h1', { tabIndex: -1 }, 'Банк ідей'),
    h('p', { className: 'soft' }, 'Ідеї без дати. Додати нову — на вкладці «Сьогодні», кнопкою «В банк ідей». Постав дату, і ідея перейде в задачі.'),
    old.size > 0 && h('section', { className: 'k-card k-warn' },
      h('h2', {}, `Розбір: ${old.size}`),
      h('p', {}, 'Ці ідеї лежать понад 10 днів. Постав дату, доведи до сценарію або відпусти.'),
      ul([...old])),
    fresh.length > 0 && h('section', {}, h('h2', {}, `Свіжі ідеї: ${fresh.length}`), ul(fresh)),
    ideas.length === 0 && h('p', {}, 'Поки порожньо.'),
  ];
}

function addPost() {
  const p = draft.post, views = Math.max(0, Math.round(+p.views || 0));
  if (!p.url.trim()) return toast('Встав посилання на пост.');
  S.posts.push({ id: uid(), url: p.url.trim(), title: p.title.trim(), day: p.day || today(), views });
  draft.post = { url: '', title: '', day: '', views: '' }; save();
}
const field = (k, label, more = {}) => h('label', { className: 'f' }, label,
  h('input', { id: 'k-p' + k, value: draft.post[k], oninput: e => { draft.post[k] = e.target.value; }, ...more }));

function insightsView() {
  const { week, month } = sums(S.posts, today());
  const n = v => v.toLocaleString('uk-UA');
  const posts = [...S.posts].sort((a, b) => b.day.localeCompare(a.day));
  return [
    h('h1', { tabIndex: -1 }, 'Інсайти'),
    h('section', { className: 'k-card' },
      h('h2', {}, 'Вчитися на чужих рілсах'),
      h('label', { className: 'f' }, 'Посилання на рілс або акаунт',
        h('input', { id: 'k-url', type: 'url', value: draft.url, placeholder: 'https://instagram.com/…', oninput: e => { draft.url = e.target.value; } })),
      h('div', { className: 'row' }, Object.entries(LINKS).map(([k, [name]]) =>
        btn('k-l' + k, name, () => draft.url.trim() ? ask(link(k, draft.url, S.who)) : toast('Спершу встав посилання.'))))),
    h('section', { className: 'k-card' },
      h('h2', {}, 'Мої пости'),
      h('div', { className: 'k-sums' },
        h('div', {}, h('small', {}, '7 днів'), h('b', {}, n(week)), h('small', {}, 'переглядів')),
        h('div', {}, h('small', {}, '30 днів'), h('b', {}, n(month)), h('small', {}, 'переглядів'))),
      h('p', { className: 'soft' }, 'Перегляди вписуєш сам: сайт не має доступу до Instagram.'),
      field('url', 'Посилання', { type: 'url', placeholder: 'https://instagram.com/reel/…' }),
      field('title', 'Про що (необов’язково)'),
      h('div', { className: 'row' },
        field('day', 'Дата', { type: 'date', value: draft.post.day || today() }),
        field('views', 'Перегляди', { type: 'number', min: 0, inputMode: 'numeric' }),
        btn('k-padd', 'Додати пост', addPost, 'p')),
      posts.length > 0 && [
        btn('k-best', 'Ідеї на основі топ-контенту', () => ask(topIdeas(S.posts, S.who))),
        h('ul', { className: 'k-list' }, posts.map(p => h('li', { className: 'k-task' },
          h('div', { className: 'k-top' },
            h('a', { className: 'k-text', href: p.url, target: '_blank', rel: 'noopener' }, p.title || p.url),
            h('small', {}, fmt(p.day)),
            h('input', { type: 'number', min: 0, 'data-k': 'w' + p.id, value: p.views, 'aria-label': 'Перегляди', className: 'k-views',
              onchange: e => { p.views = Math.max(0, Math.round(+e.target.value || 0)); save(); } }),
            del('x' + p.id, () => { S.posts = S.posts.filter(x => x !== p); save(); })))))]),
  ];
}

register('kontent', { name: 'Контент', tabs: { today: ['Сьогодні', todayView], ideas: ['Ідеї', ideasView], insights: ['Інсайти', insightsView] } });
