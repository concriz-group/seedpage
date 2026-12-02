'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { mergeJson, valueAt, resolve } = require('./json-merge');

const c = (id, text, extra = {}) => ({ name: 'text', id, rows: [[text]], ...extra });
const page = (...content) => ({ title: 'Home', content });

test('json merge: each side\'s changes to different components are both kept', () => {
  const base = page({ h1: 'Home' }, c('a', 'A'), c('b', 'B'), c('c', 'C'));
  const ours = page({ h1: 'Home' }, c('a', 'A2'), c('b', 'B'), c('c', 'C'), c('n', 'New'));
  const theirs = { ...page({ h1: 'Home' }, c('a', 'A'), c('c', 'C3'), c('t', 'Theirs')), title: 'Start' };
  const { value, conflicts } = mergeJson(base, ours, theirs);
  assert.deepStrictEqual(conflicts, []);
  assert.strictEqual(value.title, 'Start');
  assert.deepStrictEqual(value.content.map((x) => x.id || x.h1), ['Home', 'a', 'c', 'n', 't']);
  assert.deepStrictEqual(value.content.map((x) => x.rows?.[0][0]).slice(1), ['A2', 'C3', 'New', 'Theirs']);
});

test('json merge: one side\'s new order is kept, with the other side\'s new items after their neighbours', () => {
  const base = page(c('a', 'A'), c('b', 'B'), c('c', 'C'));
  const moved = page(c('c', 'C'), c('a', 'A'), c('b', 'B'));
  const added = page(c('a', 'A'), c('x', 'X'), c('b', 'B'), c('c', 'C'));
  assert.deepStrictEqual(mergeJson(base, added, moved).value.content.map((x) => x.id), ['c', 'a', 'x', 'b']);
  assert.deepStrictEqual(mergeJson(base, moved, added).value.content.map((x) => x.id), ['c', 'a', 'x', 'b']);
  assert.deepStrictEqual(mergeJson(base, page(c('x', 'X'), c('a', 'A'), c('b', 'B'), c('c', 'C')), moved).value.content.map((x) => x.id), ['x', 'c', 'a', 'b']);
});

test('json merge: one component changed by both is one conflict, ours kept, put back as chosen', () => {
  const base = page(c('a', 'A', { variants: [] }), c('b', 'B'));
  const ours = page(c('a', 'Mine', { variants: ['dark'] }), c('b', 'B'));
  const theirs = page(c('a', 'Yours', { variants: [] }), c('b', 'B2'));
  const { value, conflicts } = mergeJson(base, ours, theirs);
  assert.deepStrictEqual(conflicts, [{ at: ['content', 'id:a'], ours: ours.content[0], theirs: theirs.content[0] }]);
  assert.deepStrictEqual(value.content, [ours.content[0], c('b', 'B2')]);
  assert.deepStrictEqual(valueAt(value, conflicts[0].at), ours.content[0]);
  const kept = resolve(value, conflicts[0].at, conflicts[0].theirs);
  assert.deepStrictEqual(kept.content, [theirs.content[0], c('b', 'B2')]);
});

test('json merge: removed by one side and changed by the other is a conflict; removed unchanged goes', () => {
  const base = page(c('a', 'A'), c('b', 'B'), c('d', 'D'));
  const ours = page(c('a', 'A2'), c('d', 'D'));
  const theirs = page(c('b', 'B'), c('d', 'D4'));
  const { value, conflicts } = mergeJson(base, ours, theirs);
  assert.deepStrictEqual(value.content.map((x) => x.id), ['a', 'd']);
  assert.deepStrictEqual(conflicts.map((x) => [x.at.join('/'), x.ours?.rows[0][0] ?? null, x.theirs?.rows[0][0] ?? null]), [['content/id:a', 'A2', null]]);
  const other = mergeJson(base, theirs, ours);
  assert.deepStrictEqual(other.value.content.map((x) => x.id), ['d']);
  assert.deepStrictEqual(other.conflicts.map((x) => [x.ours, x.theirs?.id]), [[null, 'a']]);
  assert.deepStrictEqual(resolve(other.value, other.conflicts[0].at, other.conflicts[0].theirs).content.map((x) => x.id), ['d', 'a']);
  assert.deepStrictEqual(resolve(value, ['content', 'id:a'], null).content.map((x) => x.id), ['d']);
});

test('json merge: settings rows by their key, plain values, and texts without an id', () => {
  const base = { site: [['key', 'value'], ['name', 'Folha'], ['lang', 'en']] };
  const ours = { site: [['key', 'value'], ['name', 'Folha'], ['lang', 'pt-BR']] };
  const theirs = { site: [['key', 'value'], ['name', 'Leaf'], ['lang', 'en'], ['domain', 'x.com']] };
  assert.deepStrictEqual(mergeJson(base, ours, theirs).value.site, [['key', 'value'], ['name', 'Leaf'], ['lang', 'pt-BR'], ['domain', 'x.com']]);
  const both = mergeJson(base, ours, { site: [['key', 'value'], ['name', 'Folha'], ['lang', 'es']] });
  assert.deepStrictEqual(both.conflicts.map((x) => x.at), [['site', 'row:lang']]);
  const texts = mergeJson(page({ p: 'a' }, { p: 'a' }), page({ p: 'a' }, { p: 'a' }, { p: 'b' }), page({ p: 'c' }, { p: 'a' }, { p: 'a' }));
  assert.deepStrictEqual(texts.value.content, [{ p: 'c' }, { p: 'a' }, { p: 'a' }, { p: 'b' }]);
  assert.deepStrictEqual(mergeJson(1, 2, 3), { value: 2, conflicts: [{ at: [], ours: 2, theirs: 3 }] });
  assert.deepStrictEqual(mergeJson({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2, c: 3 }).value, { a: 1, c: 3 });
  assert.strictEqual(valueAt({ a: null }, ['a', 'b']), undefined);
  assert.strictEqual(resolve(5, [], 6), 6);
  assert.deepStrictEqual(resolve({ a: [] }, ['a', 'id:x'], null), { a: [] });
});

test('json merge: a collection\'s items by their first field, as a list or under items', () => {
  const dish = (name, price, extra = {}) => ({ Name: name, Price: price, ...extra });
  const base = [dish('Soup', '7'), dish('Tart', '6'), dish('Salad', '8')];
  const ours = [dish('Soup', '7.5'), dish('Tart', '6'), dish('Salad', '8'), dish('Fish', '21')];
  const theirs = [dish('Soup', '7'), dish('Tart', '6.5')];
  assert.deepStrictEqual(mergeJson(base, ours, theirs), { value: [dish('Soup', '7.5'), dish('Tart', '6.5'), dish('Fish', '21')], conflicts: [] });
  const both = mergeJson(base, ours, [dish('Soup', '9'), dish('Tart', '6'), dish('Salad', '8')]);
  assert.deepStrictEqual(both.conflicts, [{ at: ['first:Soup'], ours: dish('Soup', '7.5'), theirs: dish('Soup', '9') }]);
  assert.deepStrictEqual(both.value.map((d) => d.Price), ['7.5', '6', '8', '21']);
  const wrapped = mergeJson({ items: base }, { items: ours }, { items: theirs, title: 'Menu' });
  assert.deepStrictEqual([wrapped.value.title, wrapped.value.items.length, wrapped.conflicts], ['Menu', 3, []]);
  assert.deepStrictEqual(resolve(both.value, ['first:Soup'], dish('Soup', '9'))[0], dish('Soup', '9'));
});
