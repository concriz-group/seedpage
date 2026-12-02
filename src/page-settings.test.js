'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { pageSettings } = require('./page-settings');

test('pageSettings: no Sheet gives the defaults', () => {
  assert.deepStrictEqual(pageSettings(), {
    properties: { template: null, description: '', date: null, tags: [], noindex: false, canonical: '', ogImage: '', hideInNavigation: false, docId: null, meta: {} },
    layout: {},
    warnings: [],
  });
});

test('pageSettings: properties by key, written as a person would; layout by component', () => {
  const properties = [
    ['key', 'value'],
    ['template', 'Article'],
    ['description', 'Who we are'],
    ['date', '2026-10-01'],
    ['tags', 'surf, travel'],
    ['noindex', 'yes'],
    ['canonical', 'https://other.example/a/'],
    ['og_image', 'share.jpg'],
    ['Hide in navigation', 'yes'],
    ['doc_id', 'DOC123'],
    ['meta-google-site-verification', 'abc'],
  ];
  const layout = [['component_id', 'md'], ['kix.1', '6']];
  const { properties: p, layout: l, warnings } = pageSettings({ properties, layout }, ['base', 'md']);
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(p, {
    template: 'article',
    description: 'Who we are',
    date: '2026-10-01',
    tags: ['surf', 'travel'],
    noindex: true,
    canonical: 'https://other.example/a/',
    ogImage: 'share.jpg',
    hideInNavigation: true,
    docId: 'DOC123',
    meta: { 'google-site-verification': 'abc' },
  });
  assert.deepStrictEqual(l, { 'kix.1': { spans: { md: 6 }, hidden: [] } });
});

test('pageSettings: unknown keys and bad dates warn', () => {
  const { properties, warnings } = pageSettings({ properties: [['key', 'value'], ['title', 'x'], ['date', 'yesterday']], layout: [['component_id', 'md'], ['a', '0']] }, ['md']);
  assert.strictEqual(properties.date, null);
  assert.deepStrictEqual(warnings, [
    { code: 'unknown_page_property', key: 'title' },
    { code: 'invalid_date', value: 'yesterday' },
    { code: 'invalid_span', component: 'a', breakpoint: 'md', value: '0' },
  ]);
});
