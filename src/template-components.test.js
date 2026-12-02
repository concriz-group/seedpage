'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { parseFields, templateSpec, renderTemplateComponent, catalogEntry } = require('./template-components');
const { checkComponent } = require('./theme-manifest');
const { createTemplates } = require('./component-templates');

const text = (t, html = `<p>${t}</p>`) => ({ kind: 'richtext', text: t, html });

test('parseFields: name or name:kind, text by default; an unknown kind or a bad name is an error', () => {
  assert.deepStrictEqual(parseFields('Title, price , text:RichText, Photo:image, link:link'), {
    fields: [
      { name: 'title', kind: 'text' },
      { name: 'price', kind: 'text' },
      { name: 'text', kind: 'richtext' },
      { name: 'photo', kind: 'image' },
      { name: 'link', kind: 'link' },
    ],
  });
  assert.deepStrictEqual(parseFields(['title', 'when:text']).fields.map((f) => f.name), ['title', 'when']);
  assert.deepStrictEqual(parseFields('title:video'), { error: 'title:video' });
  assert.deepStrictEqual(parseFields('title, :text'), { error: ':text' });
  assert.deepStrictEqual(parseFields(''), { error: '' });
  assert.deepStrictEqual(parseFields('title, title'), { error: 'title' });
});

test('templateSpec: fields, variants and description; core names and bad fields are refused', () => {
  assert.deepStrictEqual(templateSpec({ fields: 'title, price', variants: ['highlight'], description: ' A price ' }), {
    spec: { fields: [{ name: 'title', kind: 'text' }, { name: 'price', kind: 'text' }], items: [], variants: ['highlight'], description: 'A price' },
  });
  assert.deepStrictEqual(templateSpec({ fields: 'x:y' }).error, { detail: 'fields x:y' });
  assert.deepStrictEqual(templateSpec({ fields: 'x', variants: 'v' }).error, { detail: 'variants' });
  assert.deepStrictEqual(templateSpec({ fields: 'x', description: 3 }).error, { detail: 'description' });
  assert.deepStrictEqual(checkComponent('price-box', { fields: ['title'] }).spec.fields, [{ name: 'title', kind: 'text' }], 'through checkComponent');
  assert.strictEqual(checkComponent('teaser', { fields: 'title' }).error.detail, 'teaser: name');
});

const SPEC = { ...parseFields('title, price, text:richtext, photo:image, link:link'), items: [] };
const BLOCK = {
  type: 'price-box',
  variants: ['highlight'],
  rows: [
    [text('title'), text('Alps <week>')],
    [text('price'), text('900 €')],
    [text('text'), text('Seven days.', '<p>Seven <em>days</em>.</p>')],
    [text('photo'), { kind: 'image', src: '/alps.webp', alt: 'Alps' }],
    [text('link'), { kind: 'link', href: '/alps/', text: 'Book' }],
    [text('ignored'), text('x')],
  ],
};

test('renderTemplateComponent: the template fills a root with the component classes; values are escaped', () => {
  const templates = createTemplates(
    [{ key: 'price-box/price-box', source: '<h3>{{ title }}</h3><p>{{ price }}</p>{{ text }}{{ photo.html }}<a href="{{ link.href }}">{{ link.text }}</a>{{ link.html }}|{{ variants | join: "," }}|{{ missing }}|{{ component }}', origin: {} }],
    { 'price-box': { fields: SPEC.fields, items: [], variants: ['highlight'], description: '' } }
  );
  assert.strictEqual(
    renderTemplateComponent(BLOCK, templates),
    [
      '<div class="price-box price-box--highlight highlight">',
      '<h3>Alps &lt;week&gt;</h3><p>900 €</p><p>Seven <em>days</em>.</p><img src="/alps.webp" alt="Alps" loading="lazy" decoding="async"><a href="/alps/">Book</a><a class="button" href="/alps/">Book</a>|highlight||price-box',
      '</div>',
    ].join('\n')
  );
});

test('renderTemplateComponent: missing fields are empty; no usable template gives null', () => {
  const specs = { 'price-box': { fields: SPEC.fields, items: [], variants: [], description: '' } };
  const templates = createTemplates([{ key: 'price-box/price-box', source: '[{{ title }}|{{ photo.src }}|{{ link.href }}]', origin: {} }], specs);
  assert.match(renderTemplateComponent({ type: 'price-box', variants: [], rows: [] }, templates), /\[\|\|\]/);
  assert.strictEqual(renderTemplateComponent({ type: 'price-box', variants: [], rows: [] }, createTemplates([], specs)), null);
  assert.strictEqual(renderTemplateComponent({ type: 'other', variants: [], rows: [] }, templates), null);
});

test('catalogEntry: description as purpose, variants, labelled fields and an example from the fields', () => {
  const entry = catalogEntry('price-box', { fields: SPEC.fields, items: [], variants: ['highlight'], description: 'A price' });
  assert.deepStrictEqual(entry, {
    name: 'price-box',
    base: 'price-box',
    fixed: [],
    form: 'keyed',
    group: 'site',
    variants: ['highlight'],
    defaults: {},
    purpose: 'A price',
    fields: [
      { name: 'title', kind: 'text', label: 'Title' },
      { name: 'price', kind: 'text', label: 'Price' },
      { name: 'text', kind: 'richtext', label: 'Text' },
      { name: 'photo', kind: 'image', label: 'Photo' },
      { name: 'link', kind: 'link', label: 'Link' },
    ],
    items: [],
    example: [
      ['title', 'Title'],
      ['price', 'Price'],
      ['text', 'Text'],
      ['photo', { image: 'Photo' }],
      ['link', { link: 'Link', href: 'https://example.com/' }],
    ],
  });
});

test('templateSpec: items take the field list syntax; a component needs fields, items or both', () => {
  assert.deepStrictEqual(templateSpec({ items: 'name, price, link:link' }).spec, {
    fields: [],
    items: [{ name: 'name', kind: 'text' }, { name: 'price', kind: 'text' }, { name: 'link', kind: 'link' }],
    variants: [],
    description: '',
  });
  assert.deepStrictEqual(templateSpec({ fields: 'title' }).spec.items, []);
  assert.deepStrictEqual(templateSpec({ fields: 'title', items: 'x:video' }).error, { detail: 'items x:video' });
  assert.deepStrictEqual(templateSpec({}).error, { detail: 'fields ' });
});

test('renderTemplateComponent: rows that are not fields are items, cells in order; empty rows are skipped', () => {
  const items = parseFields('name, price, link:link').fields;
  const specs = { plans: { fields: parseFields('title').fields, items, variants: [], description: '' } };
  const templates = createTemplates([{ key: 'plans/plans', source: '<h3>{{ title }}</h3>{% for p in items %}<p>{{ p.name }}={{ p.price }}{{ p.link.href }}</p>{% endfor %}', origin: {} }], specs);
  const block = {
    type: 'plans',
    variants: [],
    rows: [
      [text('title'), text('Plans')],
      [text('Basic'), text('10 €'), { kind: 'link', href: '/basic/', text: 'Buy' }],
      [{ kind: 'empty' }, { kind: 'empty' }],
      [text('Pro <x>')],
    ],
  };
  assert.strictEqual(renderTemplateComponent(block, templates), '<div class="plans">\n<h3>Plans</h3><p>Basic=10 €/basic/</p><p>Pro &lt;x&gt;=</p>\n</div>');
});

test('catalogEntry: items are listed and the example shows two of them', () => {
  const spec = { fields: parseFields('title').fields, items: parseFields('name, link:link').fields, variants: [], description: '' };
  const entry = catalogEntry('plans', spec);
  assert.deepStrictEqual(entry.items, [{ name: 'name', kind: 'text', label: 'Name' }, { name: 'link', kind: 'link', label: 'Link' }]);
  assert.deepStrictEqual(entry.example, [
    ['title', 'Title'],
    ['Name 1', { link: 'Link 1', href: 'https://example.com/' }],
    ['Name 2', { link: 'Link 2', href: 'https://example.com/' }],
  ]);
});

test('checkComponent: a theme component with items only is a template component', () => {
  assert.deepStrictEqual(checkComponent('plans', { items: ['name'] }).spec.items, [{ name: 'name', kind: 'text' }]);
});

test('renderTemplateComponent: in a wide table, a field row with empty cells after its value is still a field', () => {
  const empty = { kind: 'empty' };
  const spec = { fields: parseFields('title').fields, items: parseFields('date, trip, places').fields, variants: [], description: '' };
  const templates = createTemplates([{ key: 'departures/departures', source: '{{ title }}:{% for d in items %}[{{ d.date }} {{ d.trip }} {{ d.places }}]{% endfor %}', origin: {} }], { departures: spec });
  const block = { type: 'departures', variants: [], rows: [[text('title'), text('Next'), empty], [text('May 2'), text('Alps'), text('4')]] };
  assert.match(renderTemplateComponent(block, templates), /Next:\[May 2 Alps 4\]/);
});

test('renderTemplateComponent: a component extending a template component inherits its markup and adds its name', () => {
  const spec = { fields: parseFields('title').fields, items: [], variants: ['big'], description: '', chain: ['big-notice', 'notice'] };
  const templates = createTemplates([{ key: 'notice/notice', source: '<p>{{ title }} {{ component }}</p>', origin: {} }], { 'big-notice': spec });
  const block = { type: 'big-notice', variants: ['big'], rows: [[text('title'), text('Hi')]] };
  assert.strictEqual(renderTemplateComponent(block, templates), '<div class="big-notice notice notice--big big">\n<p>Hi big-notice</p>\n</div>');
});
