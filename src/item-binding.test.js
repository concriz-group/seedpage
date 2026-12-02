'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { bindItem, parseBinding } = require('./item-binding');
const { COMPONENTS } = require('./components');

const field = (name, type, extra = {}) => ({ name, type, label: name, labels: {}, required: false, options: [], ...extra });
const model = {
  name: 'event',
  roles: { title: 'title' },
  fields: [
    field('title', 'text', { label: 'Title', labels: { 'pt-br': 'Título' } }),
    field('cover', 'image'),
    field('start', 'datetime', { label: 'Starts', labels: { 'pt-br': 'Início' } }),
    field('day', 'date'),
    field('price', 'number', { label: 'Price' }),
    field('free', 'boolean', { label: 'Free' }),
    field('tags', 'tags'),
    field('site', 'link'),
    field('body', 'richtext'),
    field('venue', 'text'),
  ],
};
const values = {
  title: 'Jazz & Blues',
  cover: { kind: 'image', src: 'https://x/c.jpg', alt: 'Stage' },
  start: '2027-03-14T20:00',
  day: '2027-03-14',
  price: 1250.5,
  free: true,
  tags: ['music', 'free'],
  site: { kind: 'link', href: 'https://x.org', text: 'Tickets' },
  body: { kind: 'richtext', html: '<p>Three nights.</p>', text: 'Three nights.' },
  venue: null,
};
const editorOf = (type) => COMPONENTS[type]?.editor || null;
const t = (key) => ({ 'site.item.yes': 'Yes', 'site.item.no': 'No' })[key] || key;
const bind = (nodes, extra = {}) => bindItem(nodes, { model, values, language: 'en', locale: 'en-US', t, editorOf, ...extra });
const node = (type, bindText, extra = {}) => ({ type, id: type, variants: [], locked: true, rows: [], bind: bindText, ...extra });

test('parseBinding: targets and their item fields', () => {
  assert.deepStrictEqual(parseBinding('image=Cover; text=title, body ;bad; =x'), [{ target: 'image', sources: ['cover'] }, { target: 'text', sources: ['title', 'body'] }]);
  assert.deepStrictEqual(parseBinding(''), []);
});

test('bindItem: a row component (hero) takes an image and a text with the title as its heading', () => {
  const { nodes, warnings } = bind([node('hero', 'image=cover; text=title,body; link=site')]);
  assert.deepStrictEqual(warnings, []);
  const [image, text, link] = nodes[0].rows[0];
  assert.strictEqual(image.src, 'https://x/c.jpg');
  assert.strictEqual(text.html, '<h1>Jazz &amp; Blues</h1><p>Three nights.</p>');
  assert.strictEqual(link.href, 'https://x.org');
});

test('bindItem: a list component (facts) gets a labelled row per field with a value, in the page\'s language', () => {
  const { nodes } = bind([node('facts', 'items=start,venue,price,free,tags,day')], { language: 'pt-BR', locale: 'pt-BR' });
  const rows = nodes[0].rows.map(([label, value]) => [label.text, value.text]);
  assert.deepStrictEqual(rows.map((r) => r[0]), ['Início', 'Price', 'Free', 'tags', 'day']);
  assert.match(rows[0][1], /14 de março de 2027.*20:00/);
  assert.strictEqual(rows[1][1], '1.250,5');
  assert.strictEqual(rows[2][1], 'Yes');
  assert.strictEqual(rows[3][1], 'music, free');
});

test('bindItem: a text field takes words; running text takes HTML; nested nodes are filled too', () => {
  const container = { type: 'container', id: 'body', resolved: { blocks: [node('title', 'title=title'), node('text', 'text=body,site,venue', { html: '' })] } };
  const { nodes, warnings } = bind([container]);
  assert.deepStrictEqual(warnings, []);
  const [title, text] = nodes[0].resolved.blocks;
  assert.strictEqual(title.rows[0][0].text, 'Jazz & Blues');
  assert.strictEqual(text.html, '<p>Three nights.</p><p><a href="https://x.org">Tickets</a></p>');
});

test('bindItem: keyed and cells forms; empty values leave the field out', () => {
  const keyed = bind([node('teaser', 'title=venue; text=title')]).nodes[0];
  assert.deepStrictEqual(keyed.rows.map((r) => r[0].text), ['text']);
  const cells = bind([node('columns', 'items=title')]).nodes[0];
  assert.strictEqual(cells.rows.length, 1);
  const bold = bind([node('cta', 'text=title,body')]).nodes[0];
  assert.match(bold.rows[0].find((c) => c.kind === 'richtext').html, /^<p><strong>Jazz/);
  const empty = bind([node('hero', 'image=cover; text=venue')], { values: { ...values, cover: null } }).nodes[0];
  assert.deepStrictEqual(empty.rows[0].slice(0, 2), [{ kind: 'empty' }, { kind: 'empty' }]);
});

test('bindItem: what cannot be shown is said and left empty', () => {
  const { warnings } = bind([
    node('hero', 'image=title; text=cover; link=body; colour=title; text=nope'),
    node('facts', 'items=cover'),
    node('text', 'text=cover'),
    node('text', 'other=body'),
    node('unknown-thing', 'text=title'),
    node('hero', 'image=cover,title'),
  ]);
  assert.deepStrictEqual(warnings.map((w) => [w.component, w.field]), [
    ['hero', 'image'],
    ['hero', 'text'],
    ['hero', 'link'],
    ['hero', 'colour'],
    ['hero', 'text'],
    ['facts', 'items'],
    ['text', 'text'],
    ['text', 'other'],
    ['unknown-thing', ''],
    ['hero', 'image'],
  ]);
  // a component without item fields is left as the template has it
  const same = bind([node('hero', '')]);
  assert.deepStrictEqual(same.nodes[0].rows, []);
});

test('bindItem: dates and no, in English', () => {
  const { nodes } = bind([node('facts', 'items=day,free')], { values: { ...values, free: false } });
  assert.deepStrictEqual(nodes[0].rows.map((r) => r[1].text), ['March 14, 2027', 'No']);
});
