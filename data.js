// «Дані»: одна синхронізація, одна копія, одне відновлення на всі розділи.
import { draw, warn } from './shell.js';
import { h, div, btn, clock } from './forma/app.js';
import { status, importFile, syncNow, pending } from './forma/data.js';
import { connected } from './sync.js';
import { syncView } from './link.js';
import { saveCopy, download } from './backup.js';
import { splitCopy } from './copy.js';
import { icsSection } from './plan/app.js';
import * as plan from './plan/store.js';
import * as planCloud from './plan/cloud.js';
import { parseBackup as parsePlan } from './plan/logic.js';
import * as garderob from './garderob/store.js';
import * as garderobCloud from './garderob/cloud.js';
import * as kontentCloud from './kontent/cloud.js';
import { parseBackup as parseGarderob, emptyState, plural } from './garderob/logic.js';
import { ask } from './garderob/ui.js';

const render = () => draw('data');
let said = '';
const tell = text => { said = text; render(); };

// ---- синхронізація
const working = (c, left) => (c.error ? `Зупинилась: ${c.error}` : c.left ? `Передаю фото, лишилося ${c.left}` : c.at && !left ? `Останній раз о ${clock(c.at)}` : 'Оновлюю…');
function parts() {
  const line = (name, text, bad, box) => div('part', h('b', {}, name), h('small', { className: bad ? 'bad' : '' }, text), box);
  const flip = (name, { cloud, turnOn, turnOff }) => line(name, cloud.on ? working(cloud) : 'Лише на цьому пристрої', cloud.on && cloud.error,
    h('label', { className: 'switch' }, h('input', { type: 'checkbox', role: 'switch', checked: cloud.on, 'aria-label': `Синхронізувати: ${name}`, 'data-k': 'on' + name, onchange: e => { if (e.target.checked) turnOn(); else turnOff(); render(); } })));
  return [
    h('p', { className: 'soft' }, 'Записи шифруються на пристрої й лежать у твоєму приватному сховищі на GitHub. Гардероб містить і твоє фото.'),
    flip('План', planCloud), line('Форма', working(status, pending()), status.error, h('small', {}, 'завжди')), flip('Гардероб', garderobCloud), flip('Контент', kontentCloud),
    status.kind === 'auth' && h('p', {}, 'Відключи цей пристрій нижче, створи новий ключ і ввімкни знову з тим самим паролем. Записи нікуди не зникнуть.'),
    btn('sync-now', 'Оновити зараз', () => { syncNow(); planCloud.syncNow(); garderobCloud.syncNow(); kontentCloud.syncNow(); render(); }, 'p'),
  ];
}

// ---- відновлення
const reason = e => (e?.name === 'QuotaExceededError' ? 'у браузері мало місця' : (e?.message || 'невідома помилка').replace(/\.$/, ''));
async function restore(file) {
  const steps = [], lines = []; // спершу перевірити все, потім писати
  try {
    const x = splitCopy(await file.text());
    if (x.plan) {
      const next = parsePlan(x.plan), s = next.state;
      lines.push(`План буде замінено. У файлі записів календаря: ${s.entries.length}, дощок: ${s.boards.length}, дашбордів: ${s.dashes.length}.${planCloud.cloud.on ? ' Це станеться на всіх твоїх пристроях.' : connected() ? ' Якщо потім увімкнути синхронізацію плану, заміна станеться й на інших пристроях.' : ''}`);
      steps.push(['План', async () => { plan.replaceAll(s); for (const [id, url] of Object.entries(next.photos)) await planCloud.putPhoto(id, url); }]);
    }
    if (x.forma) {
      if (!x.forma.state || typeof x.forma.state !== 'object') throw new Error('Файл копії пошкоджений.');
      lines.push('Форма: додасться лише те, чого тут немає, нічого не затреться.');
      steps.push(['Форма', () => importFile(x.forma)]);
    }
    if (x.harderob) {
      await garderob.ready;
      const next = parseGarderob(x.harderob), s = next.state, blobs = {};
      for (const [id, url] of Object.entries(next.photos)) try { blobs[id] = await (await fetch(url)).blob(); (await createImageBitmap(blobs[id])).close(); } catch { throw new Error('Одне з фото гардероба пошкоджене.'); }
      lines.push(`Гардероб буде замінено. У файлі: ${plural(s.items.length, 'річ', 'речі', 'речей')}, ${plural(s.outfits.length, 'образ', 'образи', 'образів')}, ${plural(s.trips.length, 'поїздка', 'поїздки', 'поїздок')}.${next.missing ? ` Без фото: ${next.missing}.` : ''}${garderobCloud.cloud.on ? ' Це станеться на всіх твоїх пристроях.' : connected() ? ' Якщо потім увімкнути синхронізацію гардероба, заміна станеться й на інших пристроях.' : ''}`);
      steps.push(['Гардероб', () => garderob.replaceAll(s, blobs, { copy: Date.now() })]);
    }
  } catch (e) { return tell(`Файл «${file.name}» не підійшов: ${reason(e)}. Твої дані не змінено.`); }
  if (plan.brokenRaw() || garderob.hasBroken()) lines.push('Є непрочитані старі дані. Спершу завантаж їх кнопкою вище, бо після заміни вони можуть зникнути.');
  if (!await ask('Відновити з копії?', lines.map(x => h('p', {}, x)), 'Відновити')) return;
  const ok = [], bad = [];
  for (const [name, run] of steps) try { await run(); ok.push(name); } catch (e) { bad.push(`${name}: не вийшло, ${reason(e)}`); }
  if (ok.includes('План')) warn('plan', '');
  if (ok.includes('Гардероб')) warn('garderob', '');
  tell([ok.length && `Відновлено: ${ok.join(', ')}.`, ...bad.map(x => x + '.')].filter(Boolean).join(' '));
}
async function wipe(title, text, ok, run, done) {
  if (!await ask(title, text, ok)) return;
  try { await run(); tell(done); } catch (e) { tell(`Не вдалося: ${reason(e)}. Дані на місці.`); }
}

export function dataView() {
  const file = h('input', { type: 'file', accept: '.json,application/json', id: 'imp', onchange: () => { const f = file.files[0]; file.value = ''; if (f) restore(f); } });
  const all = c => (c.on ? ' Синхронізація ввімкнена, тож це станеться на всіх твоїх пристроях.' : '');
  const lost = b => (b ? ' Непрочитані старі дані теж зникнуть, тому спершу завантаж їх.' : '');
  const section = (title, ...k) => h('section', {}, h('h2', {}, title), ...k);
  return [
    h('h1', { tabIndex: -1 }, 'Дані'), h('p', { id: 'said', role: 'status' }, said),
    div('data-cols',
      section('Телефон і компʼютер', connected() && parts(), syncView()),
      h('div', {},
        section('Резервна копія', h('p', {}, 'Один файл з планом, тренуваннями, гардеробом і всіма фото. Він не зашифрований, нікому його не надсилай.' + (connected() ? '' : ' Без синхронізації все лежить лише в цьому браузері, тому час від часу зберігай копію.')),
          h('div', { className: 'row' }, btn('exp', 'Зберегти копію', async () => { if (await saveCopy()) tell('Копію створено.'); }, 'p'),
            plan.brokenRaw() && btn('raw-plan', 'Непрочитані дані плану', () => download(plan.brokenRaw(), 'plan-2027-broken.json')),
            garderob.hasBroken() && btn('raw-garderob', 'Непрочитані дані гардероба', async () => download(await garderob.backup(true), 'harderob-broken.json')))),
        section('Відновити з копії', h('label', { className: 'field' }, h('span', {}, 'Підійде й файл зі старих окремих сайтів. Перед заміною сайт перепитає.'), file)),
        section('Нагадування з плану', icsSection()),
        section('Почати спочатку', h('p', {}, 'Кожен розділ окремо. Скасувати це не можна, тому спершу збережи копію.'),
          h('div', { className: 'row' },
            btn('wipe-plan', 'Скинути план', () => wipe('Скинути план?', 'Повернеться початковий план, усі твої зміни в ньому зникнуть.' + all(planCloud.cloud), 'Скинути', plan.resetAll, 'Повернуто початковий план.'), 'danger'),
            btn('wipe-garderob', 'Очистити гардероб', () => wipe('Очистити гардероб?', 'Зникнуть усі речі, образи, календар образів, поїздки й фото.' + all(garderobCloud.cloud) + lost(garderob.hasBroken()), 'Очистити', () => garderob.replaceAll(emptyState(), {}, { forget: !garderobCloud.cloud.on }), 'Гардероб очищено.'), 'danger'))))),
  ];
}
