'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { summarize } = require('./page-summary');
const { pageSettings } = require('./page-settings');

const page = { fileId: 'P', address: '/surf/', slug: 'surf', modifiedTime: '2026-09-14T10:00:00Z' };
const props = (rows = []) => pageSettings({ properties: [['key', 'value'], ...rows] }).properties;

test('summarize: the Doc title and first image, the page properties, the Doc date when none is set', () => {
  const s = summarize({ page, title: 'Surf camps', images: [{ src: 'https://lh3/x', alt: 'Wave' }], properties: props([['description', 'Waves'], ['tags', 'Surf, Travel'], ['hide in navigation', 'yes']]) });
  assert.deepStrictEqual(s, {
    fileId: 'P',
    path: '/surf/',
    title: 'Surf camps',
    description: 'Waves',
    image: { kind: 'image', src: 'https://lh3/x', alt: 'Wave' },
    date: '2026-09-14',
    tags: [{ key: 'surf', label: 'Surf' }, { key: 'travel', label: 'Travel' }],
    hidden: true,
    noindex: false,
  });
});

test('summarize: og_image wins over the first image; a page without a title uses its name', () => {
  const assets = { share: { fileId: 'IMG', address: '/assets/share.jpg' } };
  const s = summarize({ page, properties: props([['og_image', 'share.jpg'], ['date', '2026-01-02']]), assets });
  assert.strictEqual(s.title, 'surf');
  assert.deepStrictEqual(s.image, { kind: 'image', src: 'cms-ref:IMG', alt: 'surf' });
  assert.strictEqual(s.date, '2026-01-02');
  const none = summarize({ page: { ...page, modifiedTime: undefined }, properties: props([['og_image', 'missing.jpg']]) });
  assert.strictEqual(none.image, null);
  assert.strictEqual(none.date, null);
  assert.strictEqual(none.description, null);
});
