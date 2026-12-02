'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { detailStructure, templateNameFor } = require('./model-template');

const BASE = [
  { id: 'header', type: 'fragment', parent: null, editable: false, fragment: 'header' },
  { id: 'main', type: 'container', parent: null, editable: true, element: 'main' },
  { id: 'footer', type: 'fragment', parent: null, editable: false, fragment: 'footer' },
];
const TYPES = ['breadcrumb', 'title', 'image', 'facts'];
const PLACE = { name: 'place', roles: { title: 'name', image: 'photo', description: 'about' }, fields: [{ name: 'name', type: 'text' }, { name: 'photo', type: 'image' }, { name: 'about', type: 'richtext' }, { name: 'opens', type: 'datetime' }, { name: 'more', type: 'richtext' }, { name: 'logo', type: 'image' }] };

test('model template: the fields of a type shown first in the page template\'s editable container', () => {
  const nodes = detailStructure(PLACE, BASE, TYPES);
  assert.deepStrictEqual(nodes.map((n) => [n.id, n.type, n.parent, n.fields || '', (n.variants || []).join()]), [
    ['header', 'fragment', null, '', ''],
    ['main', 'container', null, '', ''],
    ['trail', 'breadcrumb', 'main', '', ''],
    ['heading', 'title', 'main', 'title=name', '1'],
    ['photo', 'image', 'main', 'image=photo', ''],
    ['intro', 'text', 'main', 'text=about', ''],
    ['facts', 'facts', 'main', 'items=opens', ''],
    ['about-more', 'text', 'main', 'text=more', ''],
    ['footer', 'fragment', null, '', ''],
  ]);
});

test('model template: no editable container, a breadcrumb already there, components the site lacks, ids taken', () => {
  const base = [{ id: 'trail', type: 'breadcrumb', parent: null, editable: false }, { id: 'heading', type: 'fragment', parent: null }];
  const nodes = detailStructure({ name: 'x', roles: { title: 'name' }, fields: [{ name: 'name', type: 'text' }, { name: 'n', type: 'number' }] }, base, ['title', 'breadcrumb']);
  assert.deepStrictEqual(nodes.map((n) => [n.id, n.type, n.parent]), [['heading-2', 'title', null], ['trail', 'breadcrumb', null], ['heading', 'fragment', null]]);
  assert.deepStrictEqual(detailStructure({ name: 'y', fields: [] }), []);
});

test('model template: a name no template has', () => {
  assert.strictEqual(templateNameFor('event', {}), 'event');
  assert.strictEqual(templateNameFor('event', { event: {} }), 'event-page');
  assert.strictEqual(templateNameFor('event', { event: {}, 'event-page': {} }), 'event-page-2');
});
