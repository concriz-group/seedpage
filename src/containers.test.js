'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { splitContainers, fragmentNodes } = require('./containers');

const TYPES = ['text', 'hero', 'teaser', 'separator'];
const marker = (label, id = null) => {
  const type = label.startsWith('/') ? label : label.split(' ')[0];
  return { type, variants: [], id, rows: [], single: true, label };
};
const block = (type, id = null) => ({ type, variants: [], id, rows: [] });
const types = (nodes) => nodes.map((n) => (n.children ? [n.type, types(n.children)] : n.type));

test('simple mode: each marker opens its container until the next one', () => {
  const blocks = [marker('main'), block('text'), block('hero'), marker('separator'), marker('aside'), block('teaser')];
  const { containers, warnings } = splitContainers(blocks, { editable: ['main', 'aside'], componentTypes: TYPES });
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(types(containers.main), ['text', 'hero', 'separator']);
  assert.deepStrictEqual(types(containers.aside), ['teaser']);
});

test('simple mode: nothing is automatic; misplaced content warns and is not shown', () => {
  const blocks = [block('text'), marker('main'), block('hero'), marker('sidbar'), block('teaser'), marker('/main'), marker('container'), marker('main'), block('text')];
  const { containers, warnings } = splitContainers(blocks, { editable: ['main', 'aside'], componentTypes: TYPES });
  assert.deepStrictEqual(types(containers.main), ['hero', 'text']);
  assert.deepStrictEqual(warnings, [
    { code: 'content_outside_container', at: 0 },
    { code: 'unknown_container', container: 'sidbar', at: 3 },
    { code: 'closing_marker_in_simple_mode', container: 'main', at: 5 },
    { code: 'nested_container_in_simple_mode', at: 6 },
    { code: 'duplicate_container_marker', container: 'main', at: 7 },
    { code: 'missing_container_marker', container: 'aside' },
  ]);
});

test('nested mode: containers close with /name and page containers nest', () => {
  const blocks = [
    marker('main'),
    block('text'),
    marker('container', 'kix.band'),
    block('teaser', 'kix.a'),
    marker('container', 'kix.inner'),
    block('hero'),
    marker('/container'),
    marker('/container'),
    marker('/main'),
    marker('aside'),
    block('teaser'),
    marker('/aside'),
  ];
  const { containers, warnings } = splitContainers(blocks, { editable: ['main', 'aside'], mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(types(containers.main), ['text', ['container', ['teaser', ['container', ['hero']]]]]);
  assert.strictEqual(containers.main[1].id, 'kix.band');
  assert.deepStrictEqual(types(containers.aside), ['teaser']);
});

test('nested mode: wrong, missing and extra closing markers warn and are not repaired', () => {
  const blocks = [
    block('text'),
    marker('container'),
    block('hero'),
    marker('/container'),
    marker('main'),
    marker('aside'),
    marker('oops'),
    block('teaser'),
    marker('container'),
    block('hero'),
    marker('/oops'),
    marker('/aside'),
    marker('container'),
    block('separator'),
  ];
  const { containers, warnings } = splitContainers(blocks, { editable: ['main', 'aside'], mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(types(containers.main), []);
  assert.deepStrictEqual(warnings, [
    { code: 'content_outside_container', at: 0 },
    { code: 'content_outside_container', at: 1 },
    { code: 'misplaced_container_marker', container: 'aside', at: 5 },
    { code: 'unknown_container', container: 'oops', at: 6 },
    { code: 'unexpected_closing_marker', container: 'oops', expected: 'container', at: 10 },
    { code: 'unexpected_closing_marker', container: 'aside', expected: 'container', at: 11 },
    { code: 'unclosed_container', container: 'container' },
    { code: 'unclosed_container', container: 'container' },
    { code: 'unclosed_container', container: 'oops' },
    { code: 'unclosed_container', container: 'main' },
    { code: 'missing_container_marker', container: 'aside' },
  ]);
});

test('nested mode: a closing marker with nothing open warns', () => {
  const { warnings } = splitContainers([marker('/main'), marker('main'), marker('/main')], { editable: ['main'], mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(warnings, [{ code: 'unexpected_closing_marker', container: 'main', expected: null, at: 0 }]);
});

test('fragmentNodes: a fragment is its components; in nested mode its page containers nest', () => {
  const blocks = [block('text'), marker('container'), block('hero'), marker('/container')];
  assert.deepStrictEqual(fragmentNodes(blocks, { componentTypes: TYPES }).nodes, blocks);
  const nested = fragmentNodes(blocks, { mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(types(nested.nodes), ['text', ['container', ['hero']]]);
  assert.deepStrictEqual(nested.warnings, []);
  const broken = fragmentNodes([marker('container'), block('hero')], { mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(broken.warnings, [{ code: 'unclosed_container', container: 'container' }]);
  assert.deepStrictEqual(fragmentNodes([marker('/container')], { mode: 'nested', componentTypes: TYPES }).warnings, [{ code: 'unexpected_closing_marker', container: 'container', expected: null, at: 0 }]);
});

test('splitContainers with a root: a fragment\'s components are all of one container, without a marker; nested mode nests its page containers', () => {
  const simple = splitContainers([block('text'), block('hero'), marker('separator')], { root: 'fragment', componentTypes: TYPES });
  assert.deepStrictEqual(simple.warnings, []);
  assert.deepStrictEqual(types(simple.containers.fragment), ['text', 'hero', 'separator']);
  assert.deepStrictEqual(simple.markers, {}, 'no marker: its content starts at the Doc\'s start');
  const nested = splitContainers([block('hero'), marker('container', 'c1'), block('teaser'), marker('/container'), block('text')], { root: 'fragment', mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(nested.warnings, []);
  assert.deepStrictEqual(types(nested.containers.fragment), ['hero', ['container', ['teaser']], 'text']);
  assert.deepStrictEqual(splitContainers([], { root: 'fragment' }).containers, { fragment: [] });
});
