'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { siteCatalog, loadSiteCatalog } = require('./catalog');
const { EDITOR_TYPES, editorOf } = require('./components');

test('siteCatalog: every core component once, sorted, with its description', () => {
  const entries = siteCatalog({});
  assert.deepStrictEqual(entries.map((e) => e.name), [...EDITOR_TYPES].sort());
  const teaser = entries.find((e) => e.name === 'teaser');
  assert.deepStrictEqual(teaser, {
    name: 'teaser',
    base: 'teaser',
    fixed: [],
    form: 'keyed',
    group: 'lists',
    variants: editorOf('teaser').variants,
    defaults: {},
    fields: editorOf('teaser').fields,
    example: editorOf('teaser').example,
    linked: { by: 'link', fields: { image: 'image', title: 'title', text: 'description' } },
  });
  assert.strictEqual(entries.find((e) => e.name === 'hero').linked, null, 'a component that takes nothing from a link');
  assert.strictEqual(entries.find((e) => e.name === 'list-pages').picks, true, 'a list takes pages chosen by hand');
});

test('siteCatalog: derived components take their base description, along chains; the site wins over the theme', () => {
  const { siteComponents } = require('./component-specs');
  const { components } = siteComponents(
    { 'article-teaser': { extends: 'teaser', variants: ['featured'], defaults: { action: 'Full article' } }, shared: { extends: 'cards', variants: [], defaults: {} } },
    { shared: { extends: 'teaser', variants: ['hero'], defaults: {} }, broken: { extends: 'nope', variants: [], defaults: {} }, 'long-read': { extends: 'article-teaser', variants: [], defaults: {} } }
  );
  const entries = siteCatalog({ components });
  const article = entries.find((e) => e.name === 'article-teaser');
  assert.deepStrictEqual([article.base, article.fixed, article.variants, article.defaults], ['teaser', ['featured'], ['hero', 'image-right'], { action: 'Full article' }]);
  assert.deepStrictEqual(article.example, editorOf('teaser').example);
  assert.deepStrictEqual(entries.find((e) => e.name === 'shared').base, 'teaser');
  assert.ok(!entries.some((e) => e.name === 'broken'));
  const longRead = entries.find((e) => e.name === 'long-read');
  assert.deepStrictEqual([longRead.base, longRead.fixed, longRead.defaults], ['teaser', ['featured'], { action: 'Full article' }]);
});

test('loadSiteCatalog: the components of the theme the site settings name', async () => {
  const fake = require('../fixtures/site-fake');
  const { discoverSite } = require('./discover-site');
  const { withSettings } = require('../fixtures/build-helpers');
  const drive = fake.makeDrive({ sheets: { ...fake.sheets, ...withSettings([['theme', 'stores']]) } });
  const loadTheme = (name) => ({ manifest: { name, components: name === 'stores' ? { 'article-teaser': { extends: 'teaser', variants: ['featured'] } } : {} }, files: new Map() });
  const entries = await loadSiteCatalog({ store: createDriveStore({ drive, rootFolderId: fake.ID.ROOT }), siteMap: await discoverSite(drive, fake.ID.ROOT), loadTheme });
  assert.deepStrictEqual(entries.find((e) => e.name === 'article-teaser').fixed, ['featured']);
  const bare = await loadSiteCatalog({ store: createDriveStore({ drive, rootFolderId: fake.ID.ROOT }), siteMap: { settings: null }, loadTheme });
  assert.ok(!bare.some((e) => e.name === 'article-teaser'));
});

test('siteCatalog: template components come with their own description, fields and example', () => {
  const spec = { fields: [{ name: 'title', kind: 'text' }], items: [], variants: ['highlight'], description: 'A price' };
  const entry = siteCatalog({ components: { 'price-box': spec } }).find((e) => e.name === 'price-box');
  assert.deepStrictEqual([entry.base, entry.purpose, entry.variants, entry.example], ['price-box', 'A price', ['highlight'], [['title', 'Title']]]);
});
