// «Контент»: чисті функції без DOM — їх перевіряє kontent/test.mjs.
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// кроки ідеї; останній — «Опубліковано»
export const STAGES = ['Ідея', 'Сценарій', 'Знято', 'Змонтовано', 'Опубліковано'];
export const PUBLISHED = STAGES.length - 1;
// старі записи мали лише done
export const stageOf = t => Number.isInteger(t.stage) ? t.stage : t.done ? PUBLISHED : 0;

// готові запити до Claude; «Про мене» додається до кожного
export const ASKS = {
  plan: ['Контент-план', 'Склади мені контент-план на 2 тижні. Таблицею: дата, платформа, формат (Reels, пост, сторіз, відео), тема, гачок у перші 3 секунди, заклик до дії. Наприкінці — список задач на кожен день, коротко, щоб я переніс їх у свій планер.'],
  ideas: ['Ідеї для контенту', 'Дай мені 15 ідей для контенту. Для кожної: назва, формат, чому це зачепить аудиторію, гачок для початку. Познач 3 найсильніші.'],
  week: ['План на тиждень', 'Розпиши, що мені робити з контентом цього тижня. По днях: що зняти, що змонтувати, що опублікувати. Кожен день — не більше 3 задач.'],
  post: ['Текст до допису', 'Напиши 3 варіанти тексту до допису: короткий, середній і довгий, з закликом до дії та хештегами.'],
};
export const FORMATS = {
  reel: ['Рілс', 'рілс на 15–40 секунд: гачок у перші 3 секунди, кадр за кадром (що в кадрі, що я кажу, текст на екрані), заклик до дії, підпис і 5 хештегів'],
  carousel: ['Карусель', 'карусель на 7–10 слайдів: текст кожного слайда, перший — гачок, останній — заклик до дії, плюс підпис'],
  stories: ['Сторіс', 'серію з 4–6 сторіс: що на кожній, текст, де поставити опитування чи стікер'],
  threads: ['Threads', 'допис у Threads і 2–3 відповіді-продовження, розмовною мовою'],
};
export const LINKS = {
  reel: ['Розібрати рілс', 'Розбери цей рілс: {url}\nЧому він зайшов (гачок, ритм, монтаж, звук, текст), що з нього варто взяти мені і як зробити свою версію. Якщо не можеш відкрити посилання, скажи, що саме мені описати.'],
  rival: ['Аналіз конкурента', 'Проаналізуй цей акаунт: {url}\nЩо в нього заходить, які формати й теми повторюються, чим я можу відрізнятися і 5 ідей, які варто взяти собі. Якщо не можеш відкрити посилання, скажи, що саме мені описати.'],
};
const me = about => about.trim() ? 'Про мене: ' + about.trim() : '';
const join = (...p) => p.map(s => s.trim()).filter(Boolean).join('\n\n');

export const prompt = (kind, about, extra = '') => join(ASKS[kind]?.[1] || '', extra, me(about));
export const script = (fmt, idea, about) => join(`Напиши сценарій за ідеєю «${idea.trim()}» у форматі: ${FORMATS[fmt][1]}.`, me(about));
export const link = (kind, url, about) => join(LINKS[kind][1].replace('{url}', url.trim()), me(about));
export function topIdeas(posts, about) {
  const top = [...posts].sort((a, b) => b.views - a.views).slice(0, 5);
  return join('Ось мої пости з найбільшими переглядами:\n' + top.map(p => `- ${p.title || p.url} — ${p.views} переглядів`).join('\n'),
    'Що в них спільного і чому вони зайшли? Дай 10 нових ідей у тому ж дусі, з форматом і гачком для кожної.', me(about));
}
// новий чат Claude з уже вписаним запитом
export const claudeUrl = text => 'https://claude.ai/new?q=' + encodeURIComponent(text);

// now — на сьогодні й прострочене; later — майбутнє; ideas — без дати; done — опубліковане
export function split(tasks, today) {
  const by = (a, b) => (a.day || '').localeCompare(b.day || '') || a.at - b.at;
  const open = tasks.filter(t => stageOf(t) < PUBLISHED).sort(by);
  return {
    now: open.filter(t => t.day && t.day <= today), later: open.filter(t => t.day > today), ideas: open.filter(t => !t.day),
    done: tasks.filter(t => stageOf(t) === PUBLISHED).sort((a, b) => b.at - a.at),
  };
}
// «Розбір»: ідеї без дати, що лежать понад 10 днів
export const DAY = 864e5;
export const stale = (tasks, now) => tasks.filter(t => !t.day && stageOf(t) < PUBLISHED && now - (t.made || t.at) > 10 * DAY);

// перегляди за останні 7 і 30 днів, включно з сьогодні
export function sums(posts, today) {
  const back = n => iso(new Date(new Date(today + 'T12:00') - n * DAY));
  const sum = from => posts.filter(p => p.day > from && p.day <= today).reduce((s, p) => s + p.views, 0);
  return { week: sum(back(7)), month: sum(back(30)) };
}

// ---- синхронізація: кожен запис має at; видалене лишається в gone {id: час}, щоб інший пристрій його не повернув
const newer = (x, y) => !y || x.at > y.at || (x.at === y.at && JSON.stringify(x) > JSON.stringify(y));
export function merge(a, b) {
  const gone = { ...a.gone };
  for (const [id, at] of Object.entries(b.gone || {})) if (!(gone[id] >= at)) gone[id] = at;
  const list = k => {
    const m = new Map();
    for (const x of [...(a[k] || []), ...(b[k] || [])]) if (x?.id && newer(x, m.get(x.id))) m.set(x.id, x);
    return [...m.values()].filter(x => !(gone[x.id] >= x.at));
  };
  const who = (b.whoAt || 0) > (a.whoAt || 0) ? b : a;
  return { tasks: list('tasks'), posts: list('posts'), who: who.who || '', whoAt: who.whoAt || 0, gone };
}

// ---- календар: тижні місяця з понеділка, дні сусідніх місяців — null
export function month(y, m) {
  const pad = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(pad).fill(null), ...Array.from({ length: n }, (_, i) => iso(new Date(y, m, i + 1)))];
  while (cells.length % 7) cells.push(null);
  return cells;
}

// ---- імпорт CSV з Meta Business Suite («Статистика» → «Контент» → «Експорт»); назви колонок англійські або українські
export function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0], sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell);
  return rows.filter(r => r.some(x => x.trim()));
}
const COLS = {
  url: ['permalink', 'постійне посилання', 'посилання', 'link', 'url'],
  day: ['publish time', 'час публікації', 'дата публікації', 'published', 'date', 'дата'],
  views: ['views', 'перегляди', 'plays', 'відтворення', 'impressions', 'покази', 'reach', 'охоплення'],
  title: ['description', 'опис', 'title', 'назва', 'caption', 'підпис'],
};
// 12/28/2026 у Meta — місяць/день; 28.12.2026 і 2026-12-28 теж приймаються
export function csvDay(s) {
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(new Date(+m[1], m[2] - 1, +m[3]));
  if ((m = s.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/))) return iso(new Date(+m[3], m[2] - 1, +m[1]));
  if ((m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/))) { const [a, b] = +m[1] > 12 ? [m[2], m[1]] : [m[1], m[2]]; return iso(new Date(+m[3], a - 1, +b)); }
  return '';
}
export function fromCsv(text) {
  const [head = [], ...rows] = parseCsv(text), names = head.map(x => x.trim().toLowerCase());
  const col = k => { for (const w of COLS[k]) { const i = names.findIndex(n => n === w); if (i >= 0) return i; } for (const w of COLS[k]) { const i = names.findIndex(n => n.includes(w)); if (i >= 0) return i; } return -1; };
  const c = Object.fromEntries(Object.keys(COLS).map(k => [k, col(k)]));
  if (c.url < 0 || c.views < 0) return { posts: [], skipped: rows.length, missing: [c.url < 0 && 'посилання', c.views < 0 && 'перегляди'].filter(Boolean) };
  const posts = []; let skipped = 0;
  for (const r of rows) {
    const url = (r[c.url] || '').trim(), views = Math.round(+String(r[c.views] || '').replace(/[\s ,]/g, ''));
    if (!/^https?:\/\//.test(url) || !Number.isFinite(views)) { skipped++; continue; }
    posts.push({ url, views: Math.max(0, views), day: c.day >= 0 ? csvDay(r[c.day] || '') : '', title: c.title >= 0 ? (r[c.title] || '').trim().slice(0, 80) : '' });
  }
  return { posts, skipped, missing: [] };
}
// той самий пост (за посиланням без хвоста ?…) оновлюється, новий додається
const key = u => u.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
export function addPosts(have, got, today, now, uid) {
  const by = new Map(have.map(p => [key(p.url), p])); let added = 0, updated = 0;
  for (const g of got) {
    const p = by.get(key(g.url));
    if (p) { if (p.views !== g.views || (g.title && !p.title)) { Object.assign(p, { views: g.views, title: p.title || g.title, at: now }); updated++; } }
    else { const n = { id: uid(), url: g.url, title: g.title, day: g.day || today, views: g.views, at: now }; have.push(n); by.set(key(g.url), n); added++; }
  }
  return { added, updated };
}
