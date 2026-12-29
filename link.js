// Підключення пристрою: перше налаштування сховища, QR-код і код вручну. Одне на всі розділи.
import { draw } from './shell.js';
import { connect, connectByCode, disconnect, connected, linkCode, TOKEN_URL } from './sync.js';
import { h, div, btn, input, toggle, toast, val, clear, ui, player } from './forma/app.js';
import { status, syncNow } from './forma/data.js';
import * as plan from './plan/cloud.js';
import * as garderob from './garderob/cloud.js';
import { ask } from './garderob/ui.js';
import qrcode from './forma/qr.js';

let linkNote = '', busy = false;
const render = () => draw('data');
const SITE = new URL('./', location.href).href.split('#')[0]; // адреса в QR-коді: цей самий сайт
const phone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
// пароль видно одразу: так менше помилок і його легко переписати
const passField = (id, label) => h('label', { className: 'f wide' }, label, h('input', { id, type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false }));
const field = id => document.getElementById(id).value.trim();
async function link(fn) {
  if (busy) return; busy = true;
  const say = t => { linkNote = t; const el = document.getElementById('link-note'); if (el) el.textContent = t; };
  say('Підключаю, це кілька секунд…');
  try {
    await fn(); document.activeElement?.blur(); status.on = true; clear('k-code'); linkNote = ''; toast('Підключено, переношу записи…');
    const all = Promise.all([syncNow(), plan.turnOn(), garderob.turnOn()]); render();
    await all; render(); scrollTo(0, 0);
  } catch (e) { say(`Не вийшло: ${e.message}.`); }
  busy = false;
}
const ext = (href, t) => h('a', { href, target: '_blank', rel: 'noopener', className: 'go' }, t);
const copyBtn = (id, text, value, said) => btn(id, text, async () => { try { await navigator.clipboard.writeText(value); toast(said); } catch { toast('Не вдалося скопіювати.'); } });

// ---------- сканер QR просто в застосунку (для сайту, відкритого з іконки) ----------
async function scan() {
  let stream, live = true;
  const note = h('p', { 'aria-live': 'polite' }, 'Наведи камеру на QR-код на екрані ПК.'), cam = h('video', { muted: true, playsInline: true, className: 'cam' });
  cam.setAttribute('playsinline', '');
  const stop = () => { live = false; stream?.getTracks().forEach(t => t.stop()); };
  const { default: jsQR } = await import('./forma/jsqr.js');
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const read = (src, w, h0) => {
    const k = Math.min(1, 900 / Math.max(w, h0)); canvas.width = w * k; canvas.height = h0 * k; ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    const hit = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    if (!hit?.data) return false;
    if (!hit.data.includes('#c=')) { note.textContent = 'Це інший QR-код. Потрібен той, що на ПК у розділі «Дані».'; return false; }
    ui.drafts['k-code'] = hit.data.split('#c=')[1]; player.close(); render(); document.getElementById('k-pass2')?.focus(); return true;
  };
  const shot = h('input', { type: 'file', accept: 'image/*', id: 'qr-shot', onchange: async () => {
    if (!shot.files[0]) return;
    try { const im = await createImageBitmap(shot.files[0]); if (!read(im, im.width, im.height)) note.textContent = 'На фото не видно QR-коду. Зніми його ближче й рівно.'; } catch { note.textContent = 'Не вдалося відкрити фото.'; }
  } });
  player.replaceChildren(div('head', h('h3', {}, 'Сканувати QR-код'), btn('pl-x', 'Закрити', () => player.close())), cam, note, h('label', { className: 'f' }, 'Або сфотографуй QR-код', shot));
  player.addEventListener('close', stop, { once: true }); player.showModal();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    if (!live) return stop();
    cam.srcObject = stream; await cam.play();
    const loop = () => { if (live && !(cam.videoWidth && read(cam, cam.videoWidth, cam.videoHeight))) setTimeout(loop, 150); };
    loop();
  } catch { if (live) { cam.remove(); note.textContent = 'Камера недоступна. Сфотографуй QR-код кнопкою нижче.'; } }
}

function joinView() {
  const code = ui.drafts['k-code'];
  if (code) return h('div', { className: 'more' }, h('h3', {}, 'Лишилось ввести пароль'), h('p', {}, 'Той самий, що ти придумав на ПК.'),
    passField('k-pass2', 'Пароль'), btn('k-go2', 'Підключити', () => link(() => connectByCode(code, field('k-pass2'))), 'p'),
    h('p', { id: 'link-note', 'aria-live': 'polite', className: 'bad' }, linkNote), btn('k-back', 'Сканувати інший код', () => { clear('k-code'); linkNote = ''; render(); }, 't'));
  return h('div', { className: 'more' }, h('h3', {}, 'Підключити цей пристрій до ПК'),
    h('ol', { className: 'steps' }, h('li', {}, 'На ПК відкрий цей сайт, розділ «Дані». Там буде великий QR-код.'), h('li', {}, 'Тут натисни «Сканувати» й наведи камеру на нього.'), h('li', {}, 'Введи пароль. Усе.')),
    btn('scan', 'Сканувати QR-код', () => scan().catch(() => toast('Сканер не відкрився. Онови сторінку.')), 'p'),
    h('p', { className: 'soft' }, 'Замість QR-коду на ПК кроки налаштування? Тоді спершу пройди їх там.'),
    toggle('paste', 'Вставити код вручну'), ui.open.paste && h('div', { className: 'row' }, input('k-paste', 'Код із ПК', { inputMode: 'text', style: 'width:220px' }), btn('k-use', 'Далі', () => { const c = val('k-paste'); if (c.length < 60) return toast('Код неповний, скопіюй його ще раз.'); ui.drafts['k-code'] = c; clear('k-paste'); render(); })),
    btn('mode-new', 'Налаштувати з нуля на цьому пристрої', () => { ui.join = false; render(); }, 't'));
}
function setupView() {
  const n = ui.step || 1, next = k => { ui.step = k; linkNote = ''; render(); };
  const nav2 = (...k) => h('div', { className: 'row' }, ...k, n > 1 && btn('st-back', 'Назад', () => next(n - 1), 't'));
  const steps = {
    1: () => [h('h3', {}, 'Створи сховище для записів'), h('p', {}, 'Це твоя закрита папка на GitHub. Її бачиш лише ти.'),
      h('ol', { className: 'steps' }, h('li', {}, 'Відкрий GitHub кнопкою нижче. Назва forma-data і «Private» уже вписані.'), h('li', {}, 'Увімкни «Add README».'), h('li', {}, 'Натисни зелену кнопку «Create repository».'), h('li', {}, 'Повернись на цю вкладку.')),
      ext('https://github.com/new?owner=BP-SF-T&name=forma-data&visibility=private', '1. Відкрити GitHub'), nav2(btn('st-next', '2. Створив, далі', () => next(2)))],
    2: () => [h('h3', {}, 'Створи ключ до цього сховища'), h('p', {}, 'Ключ дозволяє сайту зберігати записи саме в цю папку й нікуди більше.'),
      h('ol', { className: 'steps' }, h('li', {}, 'Відкрий сторінку ключа кнопкою нижче.'), h('li', {}, '«Expiration»: вибери Custom і дату в травні 2027.'), h('li', {}, '«Repository access»: вибери «Only select repositories», а в списку forma-data.'), h('li', {}, 'Перевір, що в «Permissions» є Contents: Read and write.'), h('li', {}, 'Натисни «Generate token» і скопіюй довгий рядок, що починається з github_pat_.')),
      ext(TOKEN_URL, '1. Відкрити сторінку ключа'), nav2(btn('st-next', '2. Скопіював, далі', () => next(3)))],
    3: () => [h('h3', {}, 'Встав ключ і придумай пароль'), h('label', { className: 'f wide' }, 'Ключ GitHub', h('input', { id: 'k-token', type: 'password', autocomplete: 'off' })),
      passField('k-pass', 'Пароль, від 10 символів'), h('p', {}, h('b', {}, 'Запиши пароль.'), ' Його ти введеш на телефоні. Відновити його не можна.'),
      nav2(btn('k-go', 'Увімкнути', () => {
        const t = field('k-token'), p = field('k-pass');
        if (!/^(github_pat_|ghp_)\w+$/.test(t)) return toast('Ключ має починатися з github_pat_. Скопіюй його ще раз.');
        if (p.length < 10) return toast('Пароль має бути від 10 символів.');
        link(() => connect(t, p, true));
      }, 'p'))],
  };
  return h('div', { className: 'more' }, h('small', {}, `Крок ${n} з 3`), ...steps[n](), h('p', { id: 'link-note', 'aria-live': 'polite', className: 'bad' }, linkNote),
    btn('mode-2', 'Уже налаштував на іншому пристрої', () => { ui.join = true; render(); }, 't'));
}
function qrSvg(text) {
  const q = qrcode(0, 'L'); q.addData(text); q.make(); const n = q.getModuleCount(), NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  svg.setAttribute('viewBox', `0 0 ${n + 8} ${n + 8}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR-код підключення'); svg.style.cssText = 'background:#fff;max-width:340px;border-radius:12px'; path.setAttribute('d', d); path.setAttribute('fill', '#000'); svg.append(path); return svg;
}
export function syncView() {
  if (!connected()) return [h('p', {}, 'Зараз усе лежить лише в цьому браузері. Після підключення план, тренування й гардероб з усіма фото, разом із твоїм, шифруються на пристрої й лягають у твоє приватне сховище на GitHub. Окремий розділ потім можна вимкнути.'), (ui.join ?? (phone() || !!ui.drafts['k-code'])) ? joinView() : setupView()];
  const url = `${SITE}#c=${linkCode()}`, show = !phone() || ui.open.qr;
  return [h('div', { className: 'more' }, h('h3', {}, phone() ? 'Підключити ще один пристрій' : 'Підключити телефон'),
    phone() && toggle('qr', 'Показати QR-код'),
    show && [div('qr', qrSvg(url), h('div', {}, h('ol', { className: 'steps' }, h('li', {}, 'Наведи камеру телефона на цей код і відкрий посилання.'), h('li', {}, 'Введи пароль.')),
      h('p', { style: 'margin-top:14px' }, 'Користуєшся іконкою сайту на екрані телефона? Відкрий її, далі «Дані», «Сканувати QR-код».'))),
      h('p', { className: 'soft' }, 'Без пароля цей код нічого не відкриває.'), toggle('nocam', 'Камера не працює'), ui.open.nocam && h('div', {}, copyBtn('copy', 'Скопіювати код', url, 'Скопійовано. На телефоні: «Дані», «Вставити код вручну».'))]),
    h('div', {}, btn('off', 'Відключити цей пристрій', async () => {
      if (!await ask('Відключити цей пристрій?', 'Записи лишаться і тут, і в сховищі, але зміни більше не переходитимуть між пристроями. Щоб підключити знову, потрібен код або ключ і пароль.', 'Відключити')) return;
      await disconnect(); status.on = false; plan.turnOff(); garderob.turnOff(); Object.assign(status, { error: '', kind: '', at: 0 }); render();
    }, 't'))];
}

// посилання з QR-коду: одразу відкрити підключення й прибрати код з адреси
if (location.hash.startsWith('#c=')) {
  ui.join = true; ui.drafts['k-code'] = location.hash.slice(3);
  history.replaceState(null, '', location.pathname + '#data');
}
