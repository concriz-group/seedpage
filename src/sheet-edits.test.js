'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { withLayoutRow, withKeys, structureRows } = require('./sheet-edits');
const { layoutRows } = require('./layout-rows');
const { templateSheet } = require('./template-sheet');

const BPS = ['base', 'md', 'lg'];

test('withLayoutRow: a component\'s spans and settings written, read back the same; other rows kept', () => {
  const old = [['component_id', 'md'], ['a', '6'], ['b', '4']];
  const rows = withLayoutRow(old, { id: 'b', type: 'teaser', spans: { md: 8, lg: 4 }, hidden: ['base'], elementId: 'team' }, BPS);
  assert.deepStrictEqual(rows[0], ['component_type', 'component_id', 'base', 'md', 'lg', 'offset', 'hidden', 'element_id', 'custom_class', 'element', 'background', 'width']);
  const { layout, warnings } = layoutRows(rows, BPS);
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(layout, { a: { spans: { md: 6 }, hidden: [] }, b: { spans: { md: 8, lg: 4 }, hidden: ['base'], elementId: 'team' } });
});

test('withLayoutRow: a component back to the defaults loses its row', () => {
  const rows = withLayoutRow([['component_id', 'md'], ['a', '6']], { id: 'a', spans: {} }, BPS);
  assert.deepStrictEqual(rows.slice(1), []);
  assert.deepStrictEqual(withLayoutRow(undefined, { id: 'x', spans: { lg: 3 }, background: 'dark', element: 'section', customClass: 'wide' }, BPS)[1], ['', 'x', '', '', '3', '', '', '', 'wide', 'section', 'dark', '']);
  const wrapped = withLayoutRow(undefined, { id: 'w', type: 'container', spans: { lg: 10 }, offsets: { lg: 1, md: 0 } }, BPS);
  assert.deepStrictEqual(layoutRows(wrapped, BPS).layout, { w: { spans: { lg: 10 }, offsets: { lg: 1 }, hidden: [] } });
});

test('withKeys: keys set, changed and removed', () => {
  assert.deepStrictEqual(withKeys([['key', 'value'], ['description', 'Old'], ['tags', 'a']], { description: 'New', tags: '', template: 'article' }), [['key', 'value'], ['description', 'New'], ['template', 'article']]);
  assert.deepStrictEqual(withKeys(undefined, { name: 'Senda' }), [['key', 'value'], ['name', 'Senda']]);
});

test('structureRows: a template\'s structure, read back the same', () => {
  const nodes = [
    { id: 'header', type: 'fragment', fragment: 'header', variants: ['sticky'], element: 'header' },
    { id: 'main', type: 'container', editable: true, policy: 'main', element: 'main' },
    { id: 'aside', type: 'container', parent: 'main', editable: false },
  ];
  const { template } = templateSheet({ structure: structureRows(nodes) }, { name: 't', componentTypes: [] });
  assert.deepStrictEqual(template.structure.map((n) => [n.id, n.type, n.parent, n.editable, n.policy, n.element, n.fragment, n.variants]), [
    ['header', 'fragment', null, false, null, 'header', 'header', ['sticky']],
    ['main', 'container', null, true, 'main', 'main', null, []],
    ['aside', 'container', 'main', false, null, null, null, []],
  ]);
});

test('structureRows: the item fields a locked component shows stay with it', () => {
  const nodes = [{ id: 'top', type: 'hero', fields: 'image=cover; text=title' }, { id: 'info', type: 'facts' }];
  const rows = structureRows(nodes);
  assert.strictEqual(rows[0][rows[0].length - 1], 'fields');
  const { template } = templateSheet({ structure: rows }, { name: 't', componentTypes: ['hero', 'facts'] });
  assert.deepStrictEqual(template.structure.map((n) => n.fields || null), ['image=cover; text=title', null]);
  assert.deepStrictEqual(structureRows([{ id: 'main', type: 'container' }])[0].includes('fields'), false, 'no column when nothing is bound');
});
