// «Контент»: чисті функції без DOM — їх перевіряє kontent/test.mjs.
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// готові запити до Claude; {who} — для кого контент
export const ASKS = {
  plan: ['Контент-план', 'Склади контент-план на 2 тижні для: {who}. Таблицею: дата, платформа, формат (Reels, пост, сторіз, відео), тема, гачок у перші 3 секунди, заклик до дії. Наприкінці — список задач на кожен день, коротко, щоб я переніс їх у свій планер.'],
  ideas: ['Ідеї для контенту', 'Дай 15 ідей для контенту для: {who}. Для кожної: назва, формат, чому це зачепить аудиторію, гачок для початку. Познач 3 найсильніші.'],
  week: ['План на тиждень', 'Розпиши, що мені робити з контентом цього тижня для: {who}. По днях: що зняти, що змонтувати, що опублікувати. Кожен день — не більше 3 задач.'],
  post: ['Текст до допису', 'Напиши 3 варіанти тексту до допису для: {who}. Короткий, середній і довгий, з закликом до дії та хештегами.'],
};
export function prompt(kind, who, extra = '') {
  const base = ASKS[kind] ? ASKS[kind][1].replace('{who}', who.trim() || 'мого особистого блогу') : '';
  return [base, extra.trim()].filter(Boolean).join('\n\n');
}
// новий чат Claude з уже вписаним запитом
export const claudeUrl = text => 'https://claude.ai/new?q=' + encodeURIComponent(text);

// на сьогодні — сьогоднішні й прострочені незроблені; далі — майбутні; зроблені окремо
export function split(tasks, today) {
  const by = (a, b) => a.day.localeCompare(b.day) || a.at - b.at;
  const open = tasks.filter(t => !t.done).sort(by);
  return { now: open.filter(t => t.day <= today), later: open.filter(t => t.day > today), done: tasks.filter(t => t.done).sort((a, b) => b.at - a.at) };
}
