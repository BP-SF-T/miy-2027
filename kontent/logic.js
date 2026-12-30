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
