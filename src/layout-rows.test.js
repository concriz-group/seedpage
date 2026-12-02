'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { layoutRows } = require('./layout-rows');

const BPS = ['base', 'sm', 'md', 'lg'];

test('layoutRows: spans per breakpoint, hidden breakpoints and settings by component', () => {
  const rows = [
    ['component_type', 'component_id', 'md', 'lg', 'hidden', 'element_id', 'custom_class', 'element', 'background'],
    ['teaser', 'kix.1', '6', '4', 'base, SM', 'team', 'wide  dark', '', ''],
    ['container', 'kix.2', '', '', '', '', '', 'Section', 'dark'],
    ['', '', '3', '', '', '', '', '', ''],
  ];
  assert.deepStrictEqual(layoutRows(rows, BPS), {
    layout: {
      'kix.1': { spans: { md: 6, lg: 4 }, hidden: ['base', 'sm'], elementId: 'team', customClass: 'wide dark' },
      'kix.2': { spans: {}, hidden: [], element: 'section', background: 'dark' },
    },
    warnings: [],
  });
});

test('layoutRows: offsets per breakpoint; bad ones warn', () => {
  const rows = [['component_id', 'offset'], ['w', 'md:1, LG:2'], ['x', 'xl:1, md:12, md']];
  assert.deepStrictEqual(layoutRows(rows, BPS), {
    layout: { w: { spans: {}, offsets: { md: 1, lg: 2 }, hidden: [] }, x: { spans: {}, hidden: [] } },
    warnings: [
      { code: 'invalid_offset', component: 'x', value: 'xl:1' },
      { code: 'invalid_offset', component: 'x', value: 'md:12' },
      { code: 'invalid_offset', component: 'x', value: 'md' },
    ],
  });
});

test('layoutRows: bad values warn and are left out', () => {
  const rows = [
    ['component_id', 'md', 'xl', 'hidden', 'element_id', 'custom_class', 'element', 'colour'],
    ['a', '13', '2', 'huge', '1st', 'ok 9bad', 'span', ''],
    ['a', 'x', '', '', '', '', '', ''],
  ];
  const { layout, warnings } = layoutRows(rows, BPS);
  assert.deepStrictEqual(layout.a, { spans: {}, hidden: [] });
  assert.deepStrictEqual(warnings, [
    { code: 'unknown_layout_column', column: 'xl' },
    { code: 'unknown_layout_column', column: 'colour' },
    { code: 'invalid_span', component: 'a', breakpoint: 'md', value: '13' },
    { code: 'invalid_hidden_breakpoint', component: 'a', breakpoint: 'huge' },
    { code: 'invalid_element_id', component: 'a', value: '1st' },
    { code: 'invalid_custom_class', component: 'a', value: '9bad' },
    { code: 'invalid_element', component: 'a', value: 'span' },
    { code: 'duplicate_layout_row', component: 'a' },
    { code: 'invalid_span', component: 'a', breakpoint: 'md', value: 'x' },
  ]);
  assert.deepStrictEqual(layoutRows(), { layout: {}, warnings: [] });
});

test('layoutRows: a container\'s width, at the reading width, a band or edge to edge; another warns', () => {
  const { layoutRows } = require('./layout-rows');
  const out = layoutRows([['component_id', 'width'], ['top', 'Full'], ['main', 'content'], ['bar', 'band'], ['x', 'wide']], ['base', 'md']);
  assert.deepStrictEqual([out.layout.top.width, out.layout.main.width, out.layout.bar.width, out.layout.x.width], ['full', 'content', 'band', undefined]);
  assert.deepStrictEqual(out.warnings, [{ code: 'invalid_width', component: 'x', value: 'wide' }]);
});
