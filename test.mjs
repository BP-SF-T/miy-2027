// node test.mjs — спільна копія й список офлайн-файлів; розділи мають свої plan/test.mjs і garderob/test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { splitCopy } from './copy.js';

const plan = { app: 'plan-2027', state: {} }, forma = { app: 'forma', state: {} }, harderob = { app: 'harderob', state: {} };
assert.deepEqual(splitCopy(JSON.stringify({ app: 'miy-2027', plan, forma, harderob })), { plan, forma, harderob });
assert.deepEqual(splitCopy(JSON.stringify(plan)), { plan }); // файли зі старих сайтів
assert.deepEqual(splitCopy(JSON.stringify(harderob)), { harderob });
for (const x of ['', 'null', '[]', '{"app":"constructor"}', '{"app":"miy-2027"}', JSON.stringify({ app: 'miy-2027', plan: forma })]) assert.throws(() => splitCopy(x));

// забутий у sw.js файл ламає сайт без мережі, а зайвий не дає йому встановитися
const root = new URL('.', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8');
const listed = new Function(sw.slice(0, sw.indexOf('self.addEventListener')) + 'return FILES')().filter(f => f !== './').sort();
const real = ['.', 'plan', 'forma', 'garderob', 'kontent'].flatMap(d => readdirSync(new URL(d + '/', root)).filter(f => /\.(js|css|html|svg|webmanifest)$/.test(f) && f !== 'sw.js').map(f => (d === '.' ? f : `${d}/${f}`))).sort();
assert.deepEqual(listed, real);
console.log('OK');
