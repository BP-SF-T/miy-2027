// node kontent/test.mjs
import assert from 'node:assert/strict';
import { prompt, script, link, topIdeas, claudeUrl, split, stale, sums, stageOf, iso, DAY, PUBLISHED } from './logic.js';

assert.equal(iso(new Date(2027, 0, 5)), '2027-01-05');
assert.match(prompt('ideas', ' монтаж і моушн '), /\n\nПро мене: монтаж і моушн$/);
assert.doesNotMatch(prompt('ideas', ''), /Про мене/);
assert.match(prompt('plan', '', 'для Instagram'), /\n\nдля Instagram$/);
assert.equal(prompt('nope', '', 'лише це'), 'лише це');
assert.match(script('reel', ' Мій шлях у монтаж ', 'я'), /^Напиши сценарій за ідеєю «Мій шлях у монтаж» у форматі: рілс.*\n\nПро мене: я$/s);
assert.match(link('reel', ' https://x.y/r ', ''), /^Розбери цей рілс: https:\/\/x\.y\/r\n/);
assert.match(topIdeas([{ url: 'a', views: 5 }, { url: 'b', title: 'Б', views: 50 }], ''), /:\n- Б — 50 переглядів\n- a — 5/);
assert.equal(decodeURIComponent(claudeUrl('a & b?').split('q=')[1]), 'a & b?');

assert.equal(stageOf({ done: true }), PUBLISHED);
assert.equal(stageOf({ done: false }), 0);
assert.equal(stageOf({ stage: 2, done: false }), 2);

const t = (id, day, stage = 0, at = 0) => ({ id, day, stage, at });
const s = split([t('late', '2027-01-01'), t('now', '2027-01-02', 2), t('next', '2027-01-03'), t('bank', ''), t('ok', '2027-01-01', PUBLISHED)], '2027-01-02');
assert.deepEqual(s.now.map(x => x.id), ['late', 'now']);
assert.deepEqual(s.later.map(x => x.id), ['next']);
assert.deepEqual(s.ideas.map(x => x.id), ['bank']);
assert.deepEqual(s.done.map(x => x.id), ['ok']);

const now = 100 * DAY;
assert.deepEqual(stale([{ id: 'old', day: '', made: now - 11 * DAY }, { id: 'new', day: '', made: now - 9 * DAY }, { id: 'dated', day: '2027-01-01', made: 0 }, { id: 'pub', day: '', stage: PUBLISHED, made: 0 }], now).map(x => x.id), ['old']);

const p = (day, views) => ({ day, views });
assert.deepEqual(sums([p('2027-01-10', 5), p('2027-01-04', 7), p('2027-01-03', 100), p('2026-12-01', 1000), p('2027-01-11', 9)], '2027-01-10'), { week: 12, month: 112 });
console.log('OK');

import { merge, month } from './logic.js';
const A = { tasks: [{ id: 'x', text: 'старе', at: 1 }, { id: 'y', text: 'видалю', at: 1 }], posts: [], who: 'я', whoAt: 5, gone: {} };
const B = { tasks: [{ id: 'x', text: 'нове', at: 2 }, { id: 'z', text: 'з телефона', at: 3 }], posts: [{ id: 'p', at: 1, views: 1 }], who: 'інше', whoAt: 4, gone: { y: 2 } };
const M = merge(A, B);
assert.deepEqual(M.tasks.map(t => t.text), ['нове', 'з телефона']);
assert.equal(M.who, 'я'); assert.equal(M.posts.length, 1); assert.deepEqual(M.gone, { y: 2 });
assert.deepEqual(merge(M, A), M); // повторне злиття нічого не повертає
assert.deepEqual(merge({}, {}), { tasks: [], posts: [], who: '', whoAt: 0, gone: {} });
const c = month(2027, 0); // 1 січня 2027 — пʼятниця
assert.equal(c.length % 7, 0); assert.equal(c[4], '2027-01-01'); assert.equal(c[3], null); assert.equal(c.filter(Boolean).length, 31);
console.log('OK merge');
