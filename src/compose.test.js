'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { composePage, composeFragment } = require('./compose');
const { templateSheet } = require('./template-sheet');

const TYPES = ['breadcrumb', 'teaser', 'hero', 'text'];
const { template } = templateSheet(
  {
    structure: [
      ['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants'],
      ['header', 'fragment', '', '', '', '', 'header', 'sticky'],
      ['body', 'container', '', '', '', 'div', '', ''],
      ['crumbs', 'breadcrumb', 'body', '', '', '', '', ''],
      ['main', 'container', 'body', 'yes', '', 'main', '', ''],
      ['aside', 'container', 'body', 'yes', 'sidebar', 'aside', '', ''],
    ],
    layout: [['component_id', 'md'], ['main', '8'], ['aside', '4']],
  },
  { name: 'article', breakpoints: ['base', 'md'], componentTypes: TYPES }
);

const block = (type, id = null, extra = {}) => ({ type, variants: [], id, rows: [], ...extra });
const shape = (nodes) => nodes.map((n) => (n.resolved?.blocks ? [n.id || n.type, shape(n.resolved.blocks)] : n.id || n.type));

const STICKY = (type) => (type === 'fragment' ? ['sticky'] : []);

test('composePage: the structure, locked, with the page components in its editable containers', () => {
  const containers = {
    main: [block('text', null, { html: '<p>Hi</p>' }), block('teaser', 'kix.t'), { type: 'container', variants: [], id: 'kix.band', children: [block('hero', 'kix.h')] }],
    aside: [block('teaser', 'kix.s')],
  };
  const pageLayout = { 'kix.t': { spans: { md: 6 }, hidden: [] }, 'kix.band': { spans: {}, hidden: [], background: 'dark' } };
  const { nodes, warnings } = composePage({ template, containers, pageLayout, policies: { sidebar: ['teaser'] }, componentTypes: TYPES, variantsOf: STICKY });
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(shape(nodes), ['header', ['body', ['crumbs', ['main', ['text', 'kix.t', ['kix.band', ['kix.h']]]], ['aside', ['kix.s']]]]]);
  const [header, body] = nodes;
  assert.deepStrictEqual(header, { type: 'fragment', variants: ['sticky'], id: 'header', layout: { spans: {}, hidden: [] }, locked: true, name: 'header', ref: null, resolved: null, rows: [] });
  assert.deepStrictEqual(body.layout, { spans: {}, hidden: [], element: 'div' });
  const main = body.resolved.blocks[1];
  assert.deepStrictEqual(main.layout, { spans: { md: 8 }, hidden: [], element: 'main' });
  assert.strictEqual(main.editable, true);
  assert.deepStrictEqual(main.resolved.blocks[1].layout, { spans: { md: 6 }, hidden: [] });
  assert.strictEqual(main.resolved.blocks[1].locked, false);
  assert.strictEqual(main.resolved.blocks[2].layout.background, 'dark');
  assert.strictEqual(main.resolved.blocks[0].html, '<p>Hi</p>');
});

test('composePage: components a policy does not allow, unknown ones and unknown variations warn', () => {
  const containers = { main: [block('banner'), block('hero', null, { variants: ['dark'] })], aside: [block('hero'), block('teaser')] };
  const { nodes, warnings } = composePage({ template, containers, policies: { sidebar: ['teaser'] }, componentTypes: TYPES, variantsOf: (type) => (type === 'hero' ? ['light'] : type === 'fragment' ? ['sticky'] : []) });
  assert.deepStrictEqual(shape(nodes)[1], ['body', ['crumbs', ['main', ['hero']], ['aside', ['teaser']]]]);
  assert.deepStrictEqual(warnings, [
    { code: 'unknown_component', type: 'banner', container: 'main' },
    { code: 'unknown_variant', type: 'hero', variant: 'dark' },
    { code: 'component_not_allowed', type: 'hero', container: 'aside', policy: 'sidebar' },
  ]);
});

test('composePage: a policy that does not exist warns and takes every component', () => {
  const { nodes, warnings } = composePage({ template, containers: { aside: [block('hero')] }, componentTypes: TYPES, variantsOf: STICKY });
  assert.deepStrictEqual(warnings, [{ code: 'unknown_policy', template: 'article', container: 'aside', policy: 'sidebar' }]);
  assert.deepStrictEqual(shape(nodes)[1][1][2], ['aside', ['hero']]);
});

test('composeFragment: a fragment\'s components with its own layout', () => {
  const { nodes, warnings } = composeFragment({ nodes: [block('teaser', 'kix.f')], layout: { 'kix.f': { spans: { md: 3 }, hidden: [] } }, componentTypes: TYPES, variantsOf: STICKY });
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(nodes[0].layout.spans, { md: 3 });
});
