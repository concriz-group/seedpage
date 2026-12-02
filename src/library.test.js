'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { librarySite, pageId } = require('./library');
const { siteCatalog } = require('./catalog');
const { createFakeDrive } = require('./drive-client');
const { build } = require('./pipeline');
const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');

const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });

test('library: a page per entry with the table to write and the fields, listed on the home page', async () => {
  const entries = siteCatalog({ components: { 'article-teaser': { extends: 'teaser', chain: ['article-teaser'], variants: ['featured'], defaults: {} } } });
  const site = librarySite({ entries, t, theme: 'base' });
  assert.ok(JSON.stringify(librarySite({ entries, t, domain: 'https://demo.seedpage.uk/library' })).includes('https://demo.seedpage.uk/library'), 'its public address');
  assert.deepStrictEqual(site.files.LIBRARY_pages_dir_components.map((f) => f.id), [pageId('index'), ...entries.map((e) => pageId(e.name))]);
  const { loadTheme } = require('./themes');
  const withTeaser = (name) => {
    const theme = loadTheme(name);
    return { ...theme, manifest: { ...theme.manifest, components: { 'article-teaser': { extends: 'teaser', variants: ['featured'] } } } };
  };
  const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false }, loadTheme: withTeaser });
  assert.deepStrictEqual(report.warnings, []);
  const article = files.find((f) => f.path === '/components/article-teaser/index.html').content;
  assert.match(article, /Table to write in the Doc/);
  assert.match(article, /<th scope="col"><p>article-teaser \(featured\)<\/p><\/th>/);
  assert.match(article, /Fields/);
  const home = files.find((f) => f.path === '/index.html').content;
  assert.match(home, /href="\/components\/article-teaser\/"/);
  assert.match(home, /An image and text leading to another page/);
});

test('library: a theme template component gets its page, rendered from its template with its description', async () => {
  const { loadTheme } = require('./themes');
  const spec = { fields: ['title', 'price'], items: ['option'], variants: ['highlight'], description: 'A price with a short text' };
  const withBox = (name) => {
    const theme = loadTheme(name);
    return {
      manifest: { ...theme.manifest, components: { ...theme.manifest.components, 'price-box': spec } },
      files: new Map(theme.files).set('components/price-box/price-box.liquid', Buffer.from('<p class="price-box__price">{{ title }}: {{ price }}</p>')),
    };
  };
  const { resolveTheme } = require('./theme-manifest');
  const entries = siteCatalog({ components: require('./component-specs').siteComponents(resolveTheme('base', withBox).components).components });
  const site = librarySite({ entries, t, theme: 'base' });
  const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false }, loadTheme: withBox });
  assert.deepStrictEqual(report.warnings, []);
  const page = files.find((f) => f.path === '/components/price-box/index.html').content;
  assert.match(page, /<div class="price-box">\n\s*<p class="price-box__price">Title: Price<\/p>/);
  assert.match(page, /<div class="price-box price-box--highlight highlight">/);
  assert.match(page, /<h2[^>]*>highlight<\/h2>/);
  assert.match(page, /<td><p>Price<\/p><\/td><td><p>price<\/p><\/td>/);
  assert.match(page, /<td><p>Option \(one per row\)<\/p><\/td><td><p>option<\/p><\/td>/);
  assert.match(files.find((f) => f.path === '/index.html').content, /A price with a short text/);
});
