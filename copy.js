// Розбір файлу копії: спільного або зі старого окремого сайту. Без DOM, щоб перевіряти через node.
const KINDS = { 'plan-2027': 'plan', forma: 'forma', harderob: 'harderob' };
// текст файлу -> { plan?, forma?, harderob? }
export function splitCopy(text) {
  let x; try { x = JSON.parse(text); } catch { throw new Error('Файл не прочитався: це не копія або її обрізано.'); }
  if (x && Object.hasOwn(KINDS, x.app)) return { [KINDS[x.app]]: x };
  if (x?.app !== 'miy-2027') throw new Error('Це не файл копії цього сайту.');
  const out = {};
  for (const [app, key] of Object.entries(KINDS)) if (x[key] !== undefined) { if (x[key]?.app !== app) throw new Error('Файл копії пошкоджений.'); out[key] = x[key]; }
  if (!Object.keys(out).length) throw new Error('У файлі копії нічого немає.');
  return out;
}
