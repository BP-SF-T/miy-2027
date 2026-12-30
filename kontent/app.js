// «Контент»: ідеї й задачі зі статусами, банк ідей з «Розбором», голосовий ввід, інсайти і кнопки, що відкривають новий чат Claude з готовим запитом.
// Дані лежать у localStorage; синхронізація між пристроями вмикається в «Дані» (kontent/cloud.js).
// shortcut: розділу немає в резервній копії «Даних»; додати, якщо знадобиться копія без синхронізації.
import { register, draw } from '../shell.js';
import { h, btn, del, toast } from '../forma/app.js';
import { startCloud, changed } from './cloud.js';
import { iso, month, STAGES, PUBLISHED, stageOf, ASKS, FORMATS, LINKS, prompt, script, link, topIdeas, fromCsv, addPosts, claudeUrl, split, stale, sums } from './logic.js';

const KEY = 'kontent-2027';
const list = v => Array.isArray(v) ? v : [];
const shape = x => ({ tasks: list(x?.tasks), posts: list(x?.posts), who: x?.who || '', whoAt: x?.whoAt || 0, gone: x?.gone && typeof x.gone === 'object' ? x.gone : {} });
const load = () => { try { return shape(JSON.parse(localStorage.getItem(KEY))); } catch { return shape(); } };
let S = load();
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Не збережено: пам’ять браузера переповнена або заблокована.'); } };
const save = () => { store(); changed(); render(); };
const forget = (k, x) => { S[k] = S[k].filter(y => y !== x); S.gone[x.id] = Date.now(); save(); };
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
const drop = t => forget('tasks', t);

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
  const who = h('textarea', { id: 'k-who', rows: 3, value: S.who, placeholder: 'Ніша, для кого, тон, приклади. Напр.: відеомонтаж і моушн-дизайн, @okyostudio, пишу просто й з гумором, аудиторія — малий бізнес і блогери', oninput: e => { S.who = e.target.value; }, onchange: () => { S.whoAt = Date.now(); save(); } });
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

async function importCsv(file) {
  let text; try { text = await file.text(); } catch { return toast('Не вдалося прочитати файл.'); }
  const { posts, skipped, missing } = fromCsv(text);
  if (missing.length) return toast(`У файлі немає колонки: ${missing.join(', ')}. Вивантаж «Контент» з Meta Business Suite.`);
  const { added, updated } = addPosts(S.posts, posts, today(), Date.now(), uid);
  save(); toast(`Нових постів: ${added}, оновлено: ${updated}${skipped ? `, пропущено рядків: ${skipped}` : ''}.`);
}
function addPost() {
  const p = draft.post, views = Math.max(0, Math.round(+p.views || 0));
  if (!p.url.trim()) return toast('Встав посилання на пост.');
  S.posts.push({ id: uid(), url: p.url.trim(), title: p.title.trim(), day: p.day || today(), views, at: Date.now() });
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
      h('p', { className: 'soft' }, 'Сайт не має прямого доступу до Instagram. Завантаж файл з Meta Business Suite («Статистика» → «Контент» → «Експортувати дані», формат CSV) або впиши пост вручну нижче. Той самий пост не задвоюється, лише оновлюються перегляди.'),
      h('label', { className: 'k-file' }, '⬆ Завантажити CSV з Instagram',
        h('input', { type: 'file', id: 'k-csv', accept: '.csv,text/csv', onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) importCsv(f); } })),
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
              onchange: e => { p.views = Math.max(0, Math.round(+e.target.value || 0)); p.at = Date.now(); save(); } }),
            del('x' + p.id, () => forget('posts', p))))))]),
  ];
}

// ---- календар: задачі й ідеї на дату разом; ідею з банку можна поставити на вибраний день
const cal = { y: 0, m: 0, pick: '' };
const MONTH = new Intl.DateTimeFormat('uk-UA', { month: 'long', year: 'numeric' });
function calView() {
  if (!cal.pick) { const d = new Date(); Object.assign(cal, { y: d.getFullYear(), m: d.getMonth(), pick: today() }); }
  const shift = k => { const d = new Date(cal.y, cal.m + k, 1); cal.y = d.getFullYear(); cal.m = d.getMonth(); render(); };
  const on = d => S.tasks.filter(t => t.day === d);
  const { ideas } = split(S.tasks, today());
  const day = on(cal.pick);
  return [
    h('h1', { tabIndex: -1 }, 'Календар контенту'),
    h('div', { className: 'row k-month' },
      btn('k-prev', '‹', () => shift(-1), 'quiet', { 'aria-label': 'Попередній місяць' }),
      h('h2', { 'aria-live': 'polite' }, MONTH.format(new Date(cal.y, cal.m, 1))),
      btn('k-next', '›', () => shift(1), 'quiet', { 'aria-label': 'Наступний місяць' })),
    h('div', { className: 'k-cal', role: 'grid' },
      ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => h('small', { className: 'k-wd' }, d)),
      month(cal.y, cal.m).map(d => {
        if (!d) return h('span', {});
        const ts = on(d), open = ts.filter(t => stageOf(t) < PUBLISHED);
        return h('button', { type: 'button', 'data-k': 'c' + d, className: 'k-day' + (d === cal.pick ? ' p' : '') + (d === today() ? ' k-now' : ''),
          'aria-label': fmt(d) + (ts.length ? `, записів: ${ts.length}` : ''), 'aria-pressed': String(d === cal.pick), onclick: () => { cal.pick = d; render(); } },
          h('b', {}, String(+d.slice(8))),
          ts.slice(0, 2).map(t => h('span', { className: stageOf(t) === PUBLISHED ? 'k-pub' : d < today() ? 'bad' : '' }, t.text)),
          ts.length > 2 && h('small', {}, '+' + (ts.length - 2)),
          open.length === 0 && ts.length > 0 && h('small', {}, '✓'));
      })),
    h('section', {},
      h('h2', {}, cal.pick === today() ? 'Сьогодні' : fmt(cal.pick)),
      day.length ? ul(day) : h('p', { className: 'soft' }, 'На цей день нічого немає.'),
      h('div', { className: 'k-card' },
        h('label', { className: 'f' }, 'Нова задача на цей день',
          h('input', { id: 'k-ctext', value: draft.text, oninput: e => { draft.text = e.target.value; } })),
        h('div', { className: 'row' }, btn('k-cadd', 'Додати', () => add(cal.pick), 'p')),
        ideas.length > 0 && h('label', { className: 'f' }, 'Або взяти ідею з банку',
          h('select', { id: 'k-cpick', onchange: e => { const t = ideas.find(x => x.id === e.target.value); if (t) set(t, 'day', cal.pick); } },
            h('option', { value: '' }, `Вибрати (${ideas.length})…`), ideas.map(t => h('option', { value: t.id }, t.text)))))),
  ];
}

startCloud({ get: () => S, put: m => { S = shape(m); store(); }, notify: () => draw('kontent') }); // «Дані» перемалюються самі

register('kontent', { name: 'Контент', tabs: { today: ['Сьогодні', todayView], cal: ['Календар', calView], ideas: ['Ідеї', ideasView], insights: ['Інсайти', insightsView] } });
