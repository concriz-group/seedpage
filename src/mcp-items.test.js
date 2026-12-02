'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { itemForAgent, itemValuesFromAgent } = require('./mcp-items');

const ENTRY = {
  name: 'event',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'start', type: 'datetime' },
    { name: 'seats', type: 'number' },
    { name: 'free', type: 'boolean' },
    { name: 'tags', type: 'tags' },
    { name: 'body', type: 'richtext' },
    { name: 'cover', type: 'image' },
    { name: 'photo', type: 'image' },
    { name: 'more', type: 'link' },
  ],
};
const ASSETS = [{ path: 'photos/river.jpg', fileId: 'f-river', name: 'river.jpg', image: true }];
const assetOf = (path) => ASSETS.find((a) => a.path === path) || null;

test('mcp items: an item as an agent reads it, empty fields left out and a site picture by its path', () => {
  const info = {
    id: 'i1', model: 'event', folder: '2027', slug: 'cleanup', address: '/volunteer/cleanup/',
    values: { title: 'Cleanup', start: '2027-03-14T09:00', seats: '', free: 'yes', tags: 'river, beach', body: [{ text: 'Bring gloves', style: 'HEADING_2' }, { text: 'Water is given.' }], cover: { text: 'river.jpg', href: 'cms-ref:f-river' }, photo: { image: 'https://lh3/x', alt: 'x' }, more: { text: '', href: '' } },
  };
  assert.deepStrictEqual(itemForAgent(info, ENTRY, { language: 'en', title: 'Cleanup', assets: ASSETS }), {
    id: 'i1', model: 'event', folder: '2027', slug: 'cleanup', language: 'en', title: 'Cleanup', address: '/volunteer/cleanup/',
    values: { title: 'Cleanup', start: '2027-03-14T09:00', free: 'yes', tags: 'river, beach', body: '## Bring gloves\nWater is given.', cover: { asset: 'photos/river.jpg' }, photo: { image: 'https://lh3/x', alt: 'x' } },
  });
  const link = itemForAgent({ ...info, values: { more: { text: 'Map', href: 'https://maps.example/x' }, body: [] } }, ENTRY);
  assert.deepStrictEqual(link.values, { more: { text: 'Map', href: 'https://maps.example/x' } });
  assert.strictEqual(link.language, null);
});

test('mcp items: an agent\'s values as the console sends them', () => {
  const values = itemValuesFromAgent({
    title: 'Cleanup', seats: 20, free: true, tags: ['river', 'beach'], body: '# Gloves\n- bring water', cover: { asset: 'photos/river.jpg' }, photo: 'photos/river.jpg', more: '/about/', start: null,
  }, ENTRY, { assetOf });
  assert.deepStrictEqual(values, {
    title: 'Cleanup', seats: '20', free: 'yes', tags: ['river', 'beach'], body: [{ text: 'Gloves', style: 'HEADING_1' }, { text: 'bring water', bullet: true }],
    cover: { text: 'river.jpg', href: 'cms-ref:f-river' }, photo: { text: 'river.jpg', href: 'cms-ref:f-river' }, more: { text: '/about/', href: '/about/' }, start: '',
  });
  assert.deepStrictEqual(itemValuesFromAgent({ free: false, body: null, more: { href: 'https://x.example' }, cover: { image: 'https://lh3/x' }, photo: 'https://img.example/a.jpg' }, ENTRY, {}), {
    free: 'no', body: [], more: { text: 'https://x.example', href: 'https://x.example' }, cover: null, photo: { text: 'https://img.example/a.jpg', href: 'https://img.example/a.jpg' },
  });
});

test('mcp items: a field the type does not have, a missing picture or a value of the wrong shape is refused by its field', () => {
  assert.throws(() => itemValuesFromAgent({ venue: 'x' }, ENTRY, { assetOf }), { code: 'unknown_field', field: 'venue' });
  assert.throws(() => itemValuesFromAgent({ cover: { asset: 'nope.jpg' } }, ENTRY, { assetOf }), { code: 'unknown_asset', field: 'cover' });
  assert.throws(() => itemValuesFromAgent({ title: { text: 'x' } }, ENTRY, { assetOf }), { code: 'invalid_value', field: 'title' });
  assert.throws(() => itemValuesFromAgent({ body: ['x'] }, ENTRY, { assetOf }), { code: 'invalid_value', field: 'body' });
  assert.throws(() => itemValuesFromAgent({ more: 3 }, ENTRY, { assetOf }), { code: 'invalid_value', field: 'more' });
});
