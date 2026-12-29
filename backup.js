// Одна копія на все: усередині лежать звичайні копії трьох розділів, тому підходять і старі файли з окремих сайтів.
import { warn } from './shell.js';
import { exportAll } from './plan/store.js';
import { photos, ready as planReady } from './plan/cloud.js';
import { state as plan } from './plan/store.js';
import { exportText, ready as formaReady } from './forma/data.js';
import { backup, noteCopy, ready, isLocked } from './garderob/store.js';

const today = () => new Date().toLocaleDateString('sv');
export function download(data, name, type = 'application/json') {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([data], { type })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
}
export async function collect() {
  const [planPhotos, formaPhotos] = await Promise.all([planReady, formaReady, ready]), garderob = !isLocked();
  const missing = [!planPhotos && 'фото дошок', !formaPhotos && 'фото з «Форми»', !garderob && 'гардероба'].filter(Boolean);
  const ids = new Set(plan.boards.flatMap(b => b.notes).filter(n => n.photo).map(n => n.id));
  const file = new Blob(['{"app":"miy-2027","plan":', exportAll(Object.fromEntries([...photos].filter(([id]) => ids.has(id)))), ',"forma":', exportText(), ...(garderob ? [',"harderob":', await backup()] : []), '}'], { type: 'application/json' });
  return { file, missing };
}
export async function saveCopy() {
  let copy;
  try { copy = await collect(); download(copy.file, `miy-2027-${today()}.json`); }
  catch { warn('copy', 'Не вдалося зібрати копію: браузер не віддав частину записів або фото. Онови сторінку і спробуй ще раз.'); return false; }
  warn('copy', copy.missing.length ? `Копію збережено, але в ній немає: ${copy.missing.join(', ')}. Браузер не віддав ці дані. Онови сторінку і збережи копію ще раз.` : '');
  if (!copy.missing.includes('гардероба')) await noteCopy({ at: Date.now() });
  return !copy.missing.length;
}
