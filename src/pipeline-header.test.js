'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createDriveStore } = require('./drive-store');
const { createFakeDrive } = require('./drive-client');
const { loadStarter } = require('./starter-files');
const { starterSite } = require('./starter-site');
const { build } = require('./pipeline');

const headerOf = (html) => /<header class="fragment fragment-header[\s\S]*?<\/header>/.exec(html)?.[0];

test('header: the same HTML on every page of a language, so it can be built once; each page names its translations', async () => {
  const site = starterSite(loadStarter('restaurant'), { images: {} });
  const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false } });
  // the header and the footer, rendered once in each language for its ten pages
  assert.strictEqual(report.pages.length, 10);
  assert.strictEqual(report.pieces, 4);
  for (const prefix of ['/en/', '/pt-br/']) {
    const pages = files.filter((f) => f.path.startsWith(prefix) && f.path.endsWith('/index.html'));
    assert.ok(pages.length > 2, prefix);
    const headers = new Set(pages.map((f) => headerOf(f.content)));
    assert.strictEqual(headers.size, 1, prefix);
    assert.ok([...headers][0], 'a header');
  }
  const about = files.find((f) => f.path === '/en/about/index.html').content;
  assert.match(about, /<html lang="en" data-translation-pt-br="\/pt-br\/about\/">/);
  assert.match(about, /<script type="module" src="\/assets\/core\/language-switcher-[0-9a-f]+\.js"/);
});
