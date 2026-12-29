// node test.mjs
import assert from 'node:assert/strict';
import { monthGrid, shiftMonth, isDate, plural, filterItems, usesOf, removeItem, removeOutfit, packList, wear, move, fix, cutBackground, boxOf, BODY, onBody, offBody, goodMarks, needCopy, nextRev, emptyState, cleanState, parseBackup } from './logic.js';
import { flatten, unflatten, stamp, pack, mergePacks, samePack, values, timesOf, isOldPhoto } from './merge.js';

// календар
const feb = monthGrid(2027, 1);
assert.deepEqual([feb.length, feb[0], feb.at(-1)], [28, '2027-02-01', '2027-02-28']);
assert.equal(new Set(monthGrid(2027, 2)).size, monthGrid(2027, 2).length); // літній час не дублює днів
assert.equal(shiftMonth('2026-12', 1), '2027-01');
assert.ok(isDate('2028-02-29') && !isDate('2027-02-29') && !isDate('2027-13-01') && !isDate(5));
assert.deepEqual([1, 3, 5, 11, 12, 21, 22, 112].map(n => plural(n, 'річ', 'речі', 'речей').split(' ')[1]), ['річ', 'речі', 'речей', 'речей', 'речей', 'річ', 'речі', 'речей']);

const item = (id, cat, o = {}) => ({ id, name: id, cat, color: '', season: 'all', note: '', fav: false, ar: 1, rev: '0', ...o });
const make = () => ({ ...emptyState(),
  items: [item('shirt1', 'top', { name: 'Сорочка', color: 'white', season: 'summer' }), item('jeans1', 'bottom', { ar: .5, fav: true }), item('boots1', 'shoes', { season: 'winter', note: 'Шкіряні' })],
  outfits: [{ id: 'outfit1', name: 'Будень', fav: false, pieces: [{ item: 'jeans1', x: 50, y: 90, w: 30 }, { item: 'shirt1', x: 50, y: 45, w: 40 }] }, { id: 'outfit2', name: 'Інший', fav: false, pieces: [{ item: 'jeans1', x: 50, y: 90, w: 30 }] }],
  days: { '2027-01-05': 'outfit1' },
  trips: [{ id: 'trip01', name: 'Львів', from: '2027-01-05', to: '2027-01-07', outfits: ['outfit1', 'outfit2'], items: ['jeans1', 'boots1'], packed: ['jeans1'] }],
  fit: { id: 'outfit1', pieces: [{ item: 'shirt1', x: 50, y: 45, w: 40 }] } });

// фільтри
const ids = list => list.map(x => x.id);
assert.deepEqual(ids(filterItems(make().items, { season: 'summer' })), ['shirt1', 'jeans1']); // цілорічне теж
assert.deepEqual(ids(filterItems(make().items, { q: 'БІЛИЙ сороч' })), ['shirt1']);
assert.deepEqual(ids(filterItems(make().items, { q: 'шкір' })), ['boots1']);
assert.deepEqual(ids(filterItems(make().items, { fav: true, cat: 'top' })), []);

// валіза без повторів; видалення нічого не ламає
let s = make();
assert.deepEqual(ids(packList(s, s.trips[0])), ['shirt1', 'jeans1', 'boots1']);
assert.deepEqual([usesOf(s, 'jeans1').outfits.length, usesOf(s, 'jeans1').trips.length, usesOf(s, 'shirt1').trips.length], [2, 1, 0]);
removeItem(s, 'jeans1');
assert.deepEqual(ids(packList(s, s.trips[0])), ['shirt1', 'boots1']);
assert.deepEqual([s.outfits[1].pieces, s.trips[0].packed], [[], []]);
assert.deepEqual(cleanState(s), s);
removeOutfit(s, 'outfit1');
assert.deepEqual([s.days, s.trips[0].outfits, s.fit.id, s.fit.pieces.length], [{}, ['outfit2'], null, 1]);
assert.deepEqual(cleanState(s), s);

// примірочна: низ під верхом, хоч би в якому порядку вдягали
s = make(); const p = [];
for (const i of [0, 2, 1]) wear(p, s.items, s.items[i]);
assert.deepEqual(p.map(x => x.item), ['jeans1', 'boots1', 'shirt1']);
assert.ok(p.every(x => { const h = x.w / s.items.find(i => i.id === x.item).ar; return x.y - h / 2 >= 0 && x.y + h / 2 <= 140; }));
move(p, p[0], 1); move(p, p[2], 1); // за край не виходить
assert.deepEqual(p.map(x => x.item), ['boots1', 'jeans1', 'shirt1']);
assert.deepEqual(fix({ x: -5, y: 999, w: 1 }), { x: 0, y: 140, w: 5 });

// тло: 7×7, світле поле, темна річ 3×3 зі світлою плямою всередині
const px = new Uint8ClampedArray(7 * 7 * 4).fill(255), at = (x, y) => (y * 7 + x) * 4;
for (let y = 2; y < 5; y++) for (let x = 2; x < 5; x++) if (x !== 3 || y !== 3) px.set([20, 30, 40, 255], at(x, y));
px.set([240, 240, 240, 255], at(0, 3)); // тінь на тлі
let r = cutBackground(px, 7, 7, 40);
assert.deepEqual(r.box, { x: 2, y: 2, w: 3, h: 3 });
assert.deepEqual([r.data[at(0, 0) + 3], r.data[at(0, 3) + 3], r.data[at(2, 2) + 3], r.data[at(3, 3) + 3]], [0, 0, 255, 255]); // пляма всередині лишається
assert.equal(cutBackground(px, 7, 7, 450).box, null);
assert.deepEqual(cutBackground(r.data, 7, 7, 40).box, r.box); // уже вирізане не псується
assert.equal(px[3], 255); // вихідне фото не змінюється

// перевірка даних
s = make();
assert.deepEqual(cleanState(s), s);
assert.deepEqual(cleanState({ ...make(), days: { '2027-01-05': 'nemaie' } }).days, {});
for (const spoil of [x => { x.v = 2; }, x => { x.items = null; }, x => { x.items[0].cat = 'constructor'; }, x => { x.items[0].ar = 0; }, x => { x.items[1].id = 'shirt1'; }, x => { x.items[0].id = 'model'; }, x => { x.items[0].id = '__proto__'; }, x => { x.days['2027-02-30'] = 'outfit1'; }, x => { x.trips[0].to = '2026-01-01'; }, x => { x.outfits[0].pieces[0].x = 'a'; }]) {
  const x = make(); spoil(x); assert.throws(() => cleanState(x), /Дані пошкоджені/, String(spoil));
}
const file = photos => JSON.stringify({ app: 'harderob', state: make(), photos });
const png = 'data:image/png;base64,iVBORw0KGgo=';
assert.deepEqual(parseBackup(file({ shirt1: png, model: png, stranger: 'x' })), { state: { ...make(), model: { rev: '0', marks: null } }, photos: { shirt1: png, model: png }, missing: 2 });
assert.throws(() => parseBackup(file({ shirt1: 'data:image/svg+xml;base64,PHN2Zz4=' })), /фото/);
assert.throws(() => parseBackup('{"app":"harde'), /обрізано/);
assert.throws(() => parseBackup('null'), /не копія/);
// друга версія читає дані першої
s = make(); s.items.forEach(x => delete x.rev); delete s.model;
assert.deepEqual(cleanState(s), make());
assert.throws(() => cleanState({ ...make(), model: { rev: '1', marks: { ...BODY, feet: { x: 50, y: 1 } } } }), /точки/);

// підгонка: на манекені без змін, туди й назад без втрат, штани від талії до стоп
const mine = { head: { x: 40, y: 20 }, left: { x: 34, y: 38 }, right: { x: 50, y: 40 }, waist: { x: 43, y: 60 }, feet: { x: 42, y: 118 } };
const near = (a, b) => Object.keys(b).forEach(k => assert.ok(Math.abs(a[k] - b[k]) < 1e-6, `${k}: ${a[k]} ${b[k]}`));
for (const [cat, ar] of [['top', 1.1], ['bottom', .5], ['shoes', 2], ['hat', 1.5]]) {
  const it = { cat, ar }, at = { x: 47, y: 70, w: 33 };
  near(onBody(BODY, at, it), at); near(onBody(null, at, it), at);
  near(offBody(mine, onBody(mine, at, it), it), at);
}
const legs = onBody(mine, { x: 50, y: 93.5, w: 36.5 }, { cat: 'bottom', ar: .5 });
near({ top: legs.y - legs.w, end: legs.y + legs.w }, { top: 60, end: 118 });
assert.ok(goodMarks(mine) && !goodMarks({ ...mine, right: mine.left }));

// нагадування про копію
const now = 100 * 864e5, need = o => needCopy({ items: 9, changed: now, at: 0, later: 0, now, ...o });
assert.deepEqual([need(), need({ items: 4 }), need({ later: now - 864e5 }), need({ at: now - 864e5 }), need({ at: now - 20 * 864e5 }), need({ at: now - 20 * 864e5, changed: now - 21 * 864e5 })], [true, false, false, false, true, false]);

// злиття двох пристроїв
const same = x => { const { fit, ...rest } = cleanState(x); return rest; };
assert.deepEqual(same({ ...unflatten(flatten(make())), fit: make().fit }), same(make()));
const base = flatten(cleanState(make())), edit = (fn, at) => { const x = make(); fn(x); const f = flatten(cleanState(x)); return pack(f, stamp({}, base, f, at)); };
const merged = (...packs) => { const all = packs.reduce(mergePacks); return cleanState({ ...unflatten(values(all)), fit: { id: null, pieces: [] } }); };
const A = edit(x => { x.items[0].name = 'Біла сорочка'; x.items.unshift(item('scarf1', 'acc')); }, 10), B = edit(x => { removeItem(x, 'jeans1'); x.days['2027-01-06'] = 'outfit2'; }, 20);
const ab = merged(A, B);
assert.deepEqual(ab, merged(B, A)); // порядок не важить
assert.deepEqual([ids(ab.items).sort(), ab.items.find(x => x.id === 'shirt1').name, ab.days['2027-01-06']], [['boots1', 'scarf1', 'shirt1'], 'Біла сорочка', 'outfit2']);
assert.ok(ab.outfits.every(o => o.pieces.every(p => p.item !== 'jeans1'))); // видалене не повертається
assert.deepEqual(ids(merged(pack(flatten(emptyState()), {}), A).items), ids(merged(A).items)); // порожній новий пристрій нічого не стирає
assert.ok(samePack(A, mergePacks(A, A)) && !samePack(A, B));
const still = { a: 1 }; assert.equal(stamp(still, base, base, 5), still);
// новіше фото з одного пристрою і новіша назва з іншого лишаються обидва
const ph = (o, t) => ({ 'items/shirt1': [item('shirt1', 'top', o), t] });
const mix = [ph({ rev: 'b', ar: 2 }, 10), ph({ rev: 'a', name: 'Нова' }, 20)];
for (const m of [mergePacks(...mix), mergePacks(mix[1], mix[0]), mergePacks(mergePacks(...mix), mix[1])]) { const [v, t] = m['items/shirt1']; assert.deepEqual([v.rev, v.ar, v.name, t], ['b', 2, 'Нова', 20]); }
const mm = mergePacks({ model: [{ rev: 'a', marks: BODY }, 20] }, { model: [{ rev: 'b', marks: null }, 10] });
assert.deepEqual(mm.model, [{ rev: 'b', marks: null }, 20]);
assert.equal(mergePacks({ model: [null, 20] }, { model: [{ rev: 'b', marks: null }, 10] }).model[0], null);
// фото у сховищі
const has = { ...make(), items: [item('shirt1', 'top', { rev: 'b' })] }, known = { 'items/jeans1': 5 };
assert.deepEqual(['shirt1-a', 'shirt1-b', 'shirt1-c', 'jeans1-0', 'nova01-0'].map(n => isOldPhoto(n, has, known)), [true, false, false, true, false]);
assert.ok(parseInt(nextRev('zzzzzzzzzz'), 36) > parseInt('zzzzzzzzzz', 36));
assert.equal(boxOf(new Uint8ClampedArray(16), 2, 2), null);
console.log('ok');
