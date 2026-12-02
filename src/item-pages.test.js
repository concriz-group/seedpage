'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { itemPages, placeOf } = require('./item-pages');

const EN = { tag: 'en', folder: 'en', prefix: '/en/' };
const PT = { tag: 'pt-br', folder: 'pt-br', prefix: '/pt-br/' };
const ONE = { tag: 'en', folder: 'en', prefix: '/' };
const model = (extra = {}) => ({ name: 'event', template: 'event-detail', channels: [{ site: null, parent: 'events', canonical: true }], ...extra });
const listing = { allowedModels: ['event'] };
const templates = { 'event-detail': {}, listing };
const pages = [{ address: '/', path: 'index' }, { address: '/events/', path: 'events' }, { address: '/events/taken/', path: 'events/taken' }];
const item = (path, extra = {}) => ({ fileId: `I_${path}`, path, slug: path.split('/').pop(), modifiedTime: 't', ...extra });
const run = (extra = {}) =>
  itemPages({ items: [item('event/2027/jazz')], models: { event: model() }, templates, pages, languages: [ONE], templateOf: (p) => (p.path === 'events' ? listing : {}), ...extra });

test('placeOf: language, model and group folder', () => {
  assert.deepStrictEqual(placeOf('event/2027/jazz', false), { language: null, model: 'event', folder: '2027' });
  assert.deepStrictEqual(placeOf('en/event/jazz', true), { language: 'en', model: 'event', folder: '' });
});

test('itemPages: an item under its channel\'s parent, the group folder kept apart from the address', () => {
  const { pages: made, warnings } = run();
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(made, [
    { fileId: 'I_event/2027/jazz', path: 'items/event/2027/jazz', address: '/events/jazz/', slug: 'jazz', language: 'en', local: '/events/jazz/', modifiedTime: 't', md5: null, item: { model: 'event', folder: '2027' } },
  ]);
});

test('itemPages: languages from the first folder; the parent in each language', () => {
  const both = [{ address: '/en/events/', path: 'en/events' }, { address: '/pt-br/events/', path: 'pt-br/events' }];
  const { pages: made } = itemPages({
    items: [item('en/event/jazz'), item('pt-br/event/jazz'), item('fr/event/jazz'), item('jazz')],
    models: { event: model() },
    templates,
    pages: both,
    languages: [EN, PT],
    multilingual: true,
    templateOf: () => listing,
  });
  assert.deepStrictEqual(made.map((p) => [p.address, p.language, p.local]), [['/en/events/jazz/', 'en', '/events/jazz/'], ['/pt-br/events/jazz/', 'pt-br', '/events/jazz/']]);
});

test('itemPages: what keeps an item from having a page is said, once per model', () => {
  const codes = (out) => out.warnings.map((w) => w.code);
  assert.deepStrictEqual(codes(run({ items: [item('talk/x')] })), ['unknown_item_model']);
  assert.deepStrictEqual(codes(run({ models: { event: model({ template: 'nope' }) }, items: [item('event/a'), item('event/b')] })), ['unknown_model_template']);
  assert.deepStrictEqual(codes(run({ models: { event: model({ channels: [{ site: null, parent: 'agenda' }] }) } })), ['channel_without_parent']);
  assert.deepStrictEqual(codes(run({ templateOf: () => ({}) })), ['model_not_allowed']);
  assert.deepStrictEqual(codes(run({ items: [item('event/taken')] })), ['item_slug_taken']);
  assert.deepStrictEqual(codes(run({ items: [item('event/a/jazz'), item('event/b/jazz')] })), ['duplicate_item_slug']);
  // a model without a channel here: its items have no page, and that is no mistake
  const elsewhere = run({ models: { event: model({ channels: [{ site: 'regional', parent: 'agenda' }] }) } });
  assert.deepStrictEqual([elsewhere.pages, elsewhere.warnings], [[], []]);
  assert.deepStrictEqual(codes(itemPages({ items: [item('event/x')], languages: [EN], multilingual: true })), ['item_outside_language']);
});

test('itemPages: a channel to the home page; another site\'s channel naming this site', () => {
  const home = run({ models: { event: model({ channels: [{ site: null, parent: '' }] }) }, templateOf: () => listing });
  assert.strictEqual(home.pages[0].address, '/jazz/');
  const regional = run({ site: 'regional', models: { event: model({ channels: [{ site: 'main', parent: 'agenda' }, { site: 'regional', parent: 'events' }] }) } });
  assert.strictEqual(regional.pages[0].address, '/events/jazz/');
});
