'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { templateSheet, editableContainers } = require('./template-sheet');

const OPTIONS = { name: 'article', breakpoints: ['base', 'md', 'lg'], componentTypes: ['breadcrumb', 'teaser', 'search'] };

const TABS = {
  template: [['key', 'value'], ['label', 'Article']],
  structure: [
    ['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants'],
    ['header', 'fragment', '', '', '', '', 'header', 'sticky'],
    ['breadcrumb', 'breadcrumb', '', '', '', '', '', ''],
    ['body', 'container', '', '', '', 'div', '', ''],
    ['main', 'container', 'body', 'yes', 'main', 'Main', '', ''],
    ['aside', 'container', 'body', 'yes', 'sidebar', 'aside', '', ''],
    ['footer', 'fragment', '', '', '', '', 'footer', ''],
  ],
  layout: [
    ['component_id', 'md', 'lg'],
    ['main', '8', ''],
    ['aside', '4', ''],
  ],
};

test('templateSheet: label, structure in order with parents, and the structure layout', () => {
  const { template, warnings } = templateSheet(TABS, OPTIONS);
  assert.deepStrictEqual(warnings, []);
  assert.strictEqual(template.label, 'Article');
  assert.deepStrictEqual(template.structure.map((n) => [n.id, n.type, n.parent, n.editable]), [
    ['header', 'fragment', null, false],
    ['breadcrumb', 'breadcrumb', null, false],
    ['body', 'container', null, false],
    ['main', 'container', 'body', true],
    ['aside', 'container', 'body', true],
    ['footer', 'fragment', null, false],
  ]);
  assert.deepStrictEqual(template.structure[0], { id: 'header', type: 'fragment', parent: null, editable: false, policy: null, element: null, fragment: 'header', variants: ['sticky'] });
  assert.strictEqual(template.structure[3].element, 'main');
  assert.strictEqual(template.structure[3].policy, 'main');
  assert.deepStrictEqual(template.layout.main, { spans: { md: 8 }, hidden: [] });
  assert.deepStrictEqual(editableContainers(template), ['main', 'aside']);
});

test('templateSheet: an empty Sheet is named after its file and warns that pages have nowhere to write', () => {
  assert.deepStrictEqual(templateSheet({}, { name: 'blank' }), {
    template: { name: 'blank', label: 'blank', structure: [], layout: {}, allowedModels: [] },
    warnings: [{ code: 'template_without_editable_container', template: 'blank' }],
  });
});

test('templateSheet: bad rows warn; the rest of the structure is kept', () => {
  const structure = [
    ['component_id', 'component_type', 'parent', 'editable', 'element', 'fragment'],
    ['Main Area', 'container', '', 'yes', '', ''],
    ['main', 'container', '', 'yes', 'span', ''],
    ['main', 'teaser', '', '', '', ''],
    ['promo', 'banner', '', '', '', ''],
    ['crumbs', 'breadcrumb', 'nowhere', 'yes', '', ''],
    ['inner', 'teaser', 'crumbs', '', '', ''],
    ['search', 'container', '', 'yes', '', ''],
    ['self', 'container', 'self', '', '', ''],
    ['side', 'fragment', '', '', '', ''],
  ];
  const layout = [['component_id', 'md', 'xl'], ['ghost', '6', '']];
  const { template, warnings } = templateSheet({ structure, layout }, OPTIONS);
  assert.deepStrictEqual(template.structure.map((n) => [n.id, n.parent]), [
    ['main', null],
    ['crumbs', null],
    ['inner', null],
    ['search', null],
    ['self', null],
    ['side', null],
  ]);
  assert.deepStrictEqual(warnings, [
    { code: 'invalid_component_id', template: 'article', value: 'Main Area' },
    { code: 'invalid_element', component: 'main', value: 'span' },
    { code: 'duplicate_component_id', template: 'article', component: 'main' },
    { code: 'unknown_component', template: 'article', component: 'promo', type: 'banner' },
    { code: 'editable_not_container', template: 'article', component: 'crumbs' },
    { code: 'container_named_like_component', template: 'article', component: 'search' },
    { code: 'fragment_without_name', template: 'article', component: 'side' },
    { code: 'invalid_parent', template: 'article', component: 'crumbs', parent: 'nowhere' },
    { code: 'invalid_parent', template: 'article', component: 'inner', parent: 'crumbs' },
    { code: 'invalid_parent', template: 'article', component: 'self', parent: 'self' },
    { code: 'unknown_layout_column', column: 'xl', template: 'article' },
    { code: 'unknown_layout_component', template: 'article', component: 'ghost' },
  ]);
});

test('templateSheet: the models a template takes as children, and item fields of locked components', () => {
  const { template } = templateSheet(
    {
      template: [['key', 'value'], ['allowed_models', 'Event, news']],
      structure: [['component_id', 'component_type', 'editable', 'fields'], ['top', 'breadcrumb', '', 'items=title'], ['main', 'container', 'yes', '']],
    },
    OPTIONS
  );
  assert.deepStrictEqual(template.allowedModels, ['event', 'news']);
  assert.strictEqual(template.structure[0].fields, 'items=title');
  assert.ok(!('fields' in template.structure[1]));
});
