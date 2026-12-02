'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { tableOf, fileOf, checkTable } = require('./collections');
const { collectionFromJson, collectionFromRows } = require('./data-sources');

const MENU = [{ Name: 'Soup', Price: 7.5, Vegan: true }, { Name: 'Burrata', Price: 11, Extra: { a: 1 } }];

test('collections: a JSON list or a Sheet as a table of strings', () => {
  assert.deepStrictEqual(tableOf({ kind: 'json', text: JSON.stringify(MENU) }), { labels: ['Name', 'Price', 'Vegan', 'Extra'], rows: [['Soup', '7.5', 'true', ''], ['Burrata', '11', '', '{"a":1}']] });
  assert.deepStrictEqual(tableOf({ kind: 'json', text: JSON.stringify({ title: 'Menu', items: [{ a: null }, 'x'] }) }), { labels: ['a'], rows: [['']] });
  assert.deepStrictEqual(tableOf({ kind: 'json', text: '{' }), { labels: [], rows: [] });
  assert.deepStrictEqual(tableOf({ kind: 'json', text: '{"other":1}' }), { labels: [], rows: [] });
  assert.deepStrictEqual(tableOf({ kind: 'json' }), { labels: [], rows: [] });
  assert.deepStrictEqual(tableOf({ kind: 'sheet', tabs: { menu: [['Name', 'Price'], ['Soup'], ['Tart', 6]] } }), { labels: ['Name', 'Price'], rows: [['Soup', ''], ['Tart', '6']] });
  assert.deepStrictEqual(tableOf({ kind: 'sheet' }), { labels: [], rows: [] });
});

test('collections: the table back into its file, types and wrapper kept, read by the build as written', () => {
  const table = { labels: ['Name', 'Price', 'Vegan'], rows: [['Tart', '6', 'false'], ['Soup', 'n/a'], ['Burrata', '11', 'maybe']] };
  const { text } = fileOf({ kind: 'json', text: JSON.stringify(MENU) }, table);
  assert.deepStrictEqual(JSON.parse(text), [{ Name: 'Tart', Price: 6, Vegan: false }, { Name: 'Soup', Price: 'n/a', Vegan: '' }, { Name: 'Burrata', Price: 11, Vegan: 'maybe' }]);
  assert.deepStrictEqual(collectionFromJson(text).items.map((i) => i.name), ['Tart', 'Soup', 'Burrata']);
  const wrapped = JSON.parse(fileOf({ kind: 'json', text: JSON.stringify({ title: 'Menu', items: [] }) }, { labels: ['Name'], rows: [['A']] }).text);
  assert.deepStrictEqual(wrapped, { title: 'Menu', items: [{ Name: 'A' }] });
  assert.deepStrictEqual(JSON.parse(fileOf({ kind: 'json' }, { labels: ['A'], rows: [[' 1 ']] }).text), [{ A: ' 1 ' }]);
  const { tabs } = fileOf({ kind: 'sheet', tabs: { menu: [['Name']], other: [] } }, { labels: ['Name', 'Price'], rows: [['Soup', '7']] });
  assert.deepStrictEqual(tabs, { menu: [['Name', 'Price'], ['Soup', '7']] });
  assert.deepStrictEqual(collectionFromRows(tabs.menu).items, [{ name: 'Soup', price: '7' }]);
  assert.deepStrictEqual(fileOf({ kind: 'sheet' }, { labels: ['A'], rows: [] }).tabs, { items: [['A']] });
});

test('collections: a table that cannot be written is refused', () => {
  const bad = (table) => assert.throws(() => checkTable(table), { code: 'invalid_collection' });
  bad(null);
  bad({ labels: [], rows: [] });
  bad({ labels: ['A', ' '], rows: [] });
  bad({ labels: ['A', 'a'], rows: [] });
  bad({ labels: ['A'], rows: [['1', '2']] });
  bad({ labels: ['A'], rows: [[1]] });
  bad({ labels: ['A'], rows: 'x' });
  bad({ labels: ['A'], rows: Array.from({ length: 5001 }, () => []) });
  assert.deepStrictEqual(checkTable({ labels: [' A '], rows: [[]] }), { labels: ['A'], rows: [[]] });
});

test('collections: a JSON file names its columns before it has rows, and keeps them when written', () => {
  const empty = { kind: 'json', text: JSON.stringify({ columns: ['Service', 'Price'], items: [] }) };
  assert.deepStrictEqual(tableOf(empty), { labels: ['Service', 'Price'], rows: [] });
  assert.deepStrictEqual(collectionFromJson(empty.text).labels, ['Service', 'Price']);
  const written = JSON.parse(fileOf(empty, { labels: ['Service', 'Price'], rows: [['Cut', '30']] }).text);
  assert.deepStrictEqual(written, { columns: ['Service', 'Price'], items: [{ Service: 'Cut', Price: '30' }] });
  // a column the items have and the list does not name comes after the named ones
  assert.deepStrictEqual(tableOf({ kind: 'json', text: JSON.stringify({ columns: ['B'], items: [{ A: '1', B: '2' }] }) }).labels, ['B', 'A']);
});
