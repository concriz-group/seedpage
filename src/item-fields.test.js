'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { itemFields } = require('./item-fields');
const { modelSheet } = require('./model-sheet');
const { parseDocBlocks } = require('./doc-blocks');
const items = require('../fixtures/site-items');
const b = require('../fixtures/docs-builder');

const { model } = modelSheet(items.MODEL, { name: 'event' });
const read = (key) => itemFields(parseDocBlocks(items.ITEMS[key]), model);
const codes = (warnings) => warnings.map((w) => [w.code, w.field || w.table || null]);

test('itemFields: an item\'s table read with the model\'s types', () => {
  const { values, json, valid, warnings } = read('event/2027/jazz-festival');
  assert.strictEqual(valid, true);
  assert.strictEqual(values.title, 'Festival de Jazz');
  assert.strictEqual(values.cover.kind, 'image');
  assert.strictEqual(values.start, '2027-03-14T20:00');
  assert.strictEqual(values.category, 'jazz');
  assert.deepStrictEqual(values.tags, ['música', 'gratuito']);
  assert.strictEqual(values.description.kind, 'richtext');
  assert.match(values.description.html, /Três noites/);
  // "barato" is no number: left empty and said
  assert.strictEqual(values.price, null);
  assert.deepStrictEqual(codes(warnings), [['invalid_item_value', 'price']]);
  assert.strictEqual(json.cover, 'https://lh3.googleusercontent.com/palco');
  assert.match(json.description, /^<p>/);
  assert.strictEqual(json.venue, 'Parque da Cidade');
});

test('itemFields: a required field empty makes the item incomplete', () => {
  const { valid, warnings, values } = read('event/2027/draft');
  assert.strictEqual(valid, false);
  assert.strictEqual(values.start, '2027-05-01T00:00');
  assert.deepStrictEqual(codes(warnings), [['item_missing_required', 'title']]);
});

test('itemFields: another table name, extra content, unknown rows, a canonical site', () => {
  const doc = b.doc('x', 'x', [
    b.table([items.row('evento', ''), items.row('title', 'A'), items.row('start', '2027-01-01'), items.row('colour', 'red'), items.row('canonical', 'Regional')]),
    b.p('stray text'),
  ]);
  const { valid, warnings, canonical } = itemFields(parseDocBlocks(doc), model);
  assert.strictEqual(valid, true);
  assert.strictEqual(canonical, 'regional');
  assert.deepStrictEqual(codes(warnings), [['item_model_mismatch', 'evento'], ['item_extra_content', null], ['unknown_item_field', 'colour']]);
});

test('itemFields: a file without a table is incomplete', () => {
  const { valid, warnings } = itemFields(parseDocBlocks(b.doc('x', 'x', [b.p('just text')])), model);
  assert.strictEqual(valid, false);
  assert.deepStrictEqual(codes(warnings).slice(0, 2), [['item_without_table', null], ['item_extra_content', null]]);
});

test('itemFields: images, links and rich text by cell kind; assets by name', () => {
  const fields = [
    { name: 'pic', type: 'image', required: false, options: [] },
    { name: 'site', type: 'link', required: false, options: [] },
    { name: 'body', type: 'richtext', required: false, options: [] },
    { name: 'when', type: 'date', required: false, options: [] },
  ];
  const m = { name: 'thing', fields };
  const assets = { stage: { fileId: 'A1abcdefghijk', address: '/assets/stage.jpg', path: 'stage', ext: 'jpg' } };
  const doc = (rows) => parseDocBlocks(b.doc('x', 'x', [b.table([items.row('thing', ''), ...rows])]));
  const good = itemFields(doc([items.row('pic', 'stage.jpg'), items.row('site', '/contato/'), [b.cell('body'), b.cell(b.p([b.t('more', { link: 'https://x.org' })]))]]), m, { assets });
  assert.strictEqual(good.values.pic.kind, 'image');
  assert.deepStrictEqual(good.values.site, { kind: 'link', href: '/contato/', text: '/contato/' });
  assert.match(good.values.body.html, /<a href="https:\/\/x.org">more<\/a>/);
  const linked = itemFields(doc([[b.cell('site'), b.cell(b.p([b.t('Contact', { link: 'https://x.org/c' })]))]]), m);
  assert.strictEqual(linked.values.site.href, 'https://x.org/c');
  const bad = itemFields(doc([items.row('pic', 'nothing'), items.row('site', 'nowhere'), [b.cell('body'), b.cell(b.p([b.img('https://lh3.googleusercontent.com/a', '')]))], [b.cell('when'), b.cell(b.p([b.img('https://lh3.googleusercontent.com/b', '')]))]]), m);
  assert.deepStrictEqual(codes(bad.warnings), [['invalid_item_value', 'pic'], ['invalid_item_value', 'site'], ['invalid_item_value', 'body'], ['invalid_item_value', 'when']]);
  const asLink = itemFields(doc([[b.cell('pic'), b.cell(b.p([b.t('stage.jpg', { link: 'https://drive.google.com/file/d/A1abcdefghijk/view' })]))]]), m, { assets });
  assert.deepStrictEqual(asLink.values.pic, { kind: 'image', src: 'cms-ref:A1abcdefghijk', alt: 'stage.jpg' });
  const pictured = itemFields(doc([[b.cell('pic'), b.cell(b.p([b.t('photo', { link: 'https://example.org/p.jpg' })]))]]), m);
  assert.strictEqual(pictured.values.pic.src, 'https://example.org/p.jpg');
});
