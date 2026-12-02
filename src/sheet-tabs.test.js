'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { keyValues, records, list, isYes } = require('./sheet-tabs');

test('keyValues: pairs under the header, keys lowercased and trimmed, blank keys skipped', () => {
  assert.deepStrictEqual(keyValues([['key', 'value'], [' Name ', ' Senda '], ['', 'x'], ['domain']]), { name: 'Senda', domain: '' });
  assert.deepStrictEqual(keyValues(), {});
});

test('records: one object per row under the header, blank rows skipped', () => {
  assert.deepStrictEqual(records([['A', 'b'], ['1', ' 2 '], ['', ''], ['3']]), [{ a: '1', b: '2' }, { a: '3', b: '' }]);
  assert.deepStrictEqual(records([['a']]), []);
  assert.deepStrictEqual(records(), []);
});

test('list and isYes read cells', () => {
  assert.deepStrictEqual(list(' a, b ,,c '), ['a', 'b', 'c']);
  assert.deepStrictEqual(list(undefined), []);
  assert.ok(isYes(' Yes ') && isYes('x') && isYes('TRUE'));
  assert.ok(!isYes('no') && !isYes(''));
});
