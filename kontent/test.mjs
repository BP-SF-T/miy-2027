// node kontent/test.mjs
import assert from 'node:assert/strict';
import { prompt, claudeUrl, split, iso } from './logic.js';

assert.equal(iso(new Date(2027, 0, 5)), '2027-01-05');
assert.match(prompt('ideas', ' кав’ярня '), /для: кав’ярня\./);
assert.match(prompt('ideas', ''), /мого особистого блогу/);
assert.match(prompt('plan', 'блог', 'для Instagram'), /\n\nдля Instagram$/);
assert.equal(prompt('nope', 'x', 'лише це'), 'лише це');
assert.equal(decodeURIComponent(claudeUrl('a & b?').split('q=')[1]), 'a & b?');

const t = (id, day, done = false, at = 0) => ({ id, day, done, at });
const s = split([t('late', '2027-01-01'), t('now', '2027-01-02'), t('next', '2027-01-03'), t('ok', '2027-01-01', true)], '2027-01-02');
assert.deepEqual(s.now.map(x => x.id), ['late', 'now']);
assert.deepEqual(s.later.map(x => x.id), ['next']);
assert.deepEqual(s.done.map(x => x.id), ['ok']);
console.log('OK');
