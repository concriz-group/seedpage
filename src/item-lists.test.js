'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { parseFilter, filterBy, sortBy, inGroup } = require('./item-lists');

const s = (path, fields, extra = {}) => ({ path, item: { model: 'event', folder: '2027', valid: true, fields, ...extra } });
const f = (name, type) => ({ name, type });

test('parseFilter: a field, an operator and a value', () => {
  assert.deepStrictEqual(parseFilter('Start >= today'), { field: 'start', op: '>=', value: 'today' });
  assert.deepStrictEqual(parseFilter('category=jazz'), { field: 'category', op: '=', value: 'jazz' });
  assert.strictEqual(parseFilter('nonsense'), null);
});

test('filterBy: dates against today, numbers as numbers, text without case, yes and no, tags', () => {
  const today = '2026-11-23';
  const start = f('start', 'datetime');
  const keep = (field, written, list) => list.filter(filterBy(field, parseFilter(written), today)).map((x) => x.path);
  const events = [s('a', { start: '2027-01-01T20:00' }), s('b', { start: '2026-11-23T08:00' }), s('c', { start: '2026-01-01T10:00' }), s('d', { start: null })];
  assert.deepStrictEqual(keep(start, 'start >= today', events), ['a', 'b']);
  assert.deepStrictEqual(keep(start, 'start < today', events), ['c']);
  assert.deepStrictEqual(keep(f('day', 'date'), 'day <= today', [s('x', { day: '2026-11-23' }), s('y', { day: '2026-11-24' })]), ['x']);
  const prices = [s('p1', { price: 9 }), s('p2', { price: 25 }), s('p3', { price: null })];
  assert.deepStrictEqual(keep(f('price', 'number'), 'price > 10', prices), ['p2']);
  assert.deepStrictEqual(keep(f('price', 'number'), 'price != 9', prices), ['p2', 'p3']);
  assert.deepStrictEqual(keep(f('category', 'option'), 'category = JAZZ', [s('j', { category: 'jazz' }), s('r', { category: 'rock' })]), ['j']);
  assert.deepStrictEqual(keep(f('free', 'boolean'), 'free = yes', [s('y', { free: true }), s('n', { free: false })]), ['y']);
  const tagged = [s('t1', { tags: ['Music', 'free'] }), s('t2', { tags: ['talk'] }), s('t3', { tags: null })];
  assert.deepStrictEqual(keep(f('tags', 'tags'), 'tags = music', tagged), ['t1']);
  assert.deepStrictEqual(keep(f('tags', 'tags'), 'tags != music', tagged), ['t2', 't3']);
  assert.deepStrictEqual(keep(f('tags', 'tags'), 'tags > music', tagged), []);
});

test('sortBy: by a field, ascending or descending, empty values last', () => {
  const list = [s('b', { price: 25 }), s('n', { price: null }), s('a', { price: 9 }), s('c', { price: 25 }), s('m', { price: null })];
  assert.deepStrictEqual([...list].sort(sortBy(f('price', 'number'), false)).map((x) => x.path), ['a', 'b', 'c', 'm', 'n']);
  assert.deepStrictEqual([...list].sort(sortBy(f('price', 'number'), true)).map((x) => x.path), ['b', 'c', 'a', 'm', 'n']);
  const words = [s('x', { title: 'beta' }), s('y', { title: 'Alpha' })];
  assert.deepStrictEqual(words.sort(sortBy(f('title', 'text'), false)).map((x) => x.path), ['y', 'x']);
});

test('inGroup: complete items of a model, in a folder and the folders under it', () => {
  assert.strictEqual(inGroup(s('a', {}), 'event'), true);
  assert.strictEqual(inGroup(s('a', {}), 'news'), false);
  assert.strictEqual(inGroup(s('a', {}, { valid: false }), 'event'), false);
  assert.strictEqual(inGroup({ path: 'p' }, 'event'), false);
  assert.strictEqual(inGroup(s('a', {}, { folder: 'festival/jazz' }), 'event', '/festival/'), true);
  assert.strictEqual(inGroup(s('a', {}, { folder: 'festivals' }), 'event', 'festival'), false);
});
