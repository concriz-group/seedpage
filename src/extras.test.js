'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs/promises');
const path = require('path');

const { renderPage } = require('./render');
const { renderBlock } = require('./render-blocks');
const { gridOf } = require('./grid-adapters');
const { buildStylesheet } = require('./styles');
const { build } = require('./pipeline');
const { buildSites } = require('./build-all');
const { summarizeSites } = require('./report');
const { ID, makeDrive } = require('../fixtures/site-fake');

const noImages = { enabled: false };

test('search: a real form that submits to the same page, never to a page that does not exist', () => {
  const html = renderBlock({ type: 'search', variants: [], rows: [[{ kind: 'richtext', text: 'Buscar' }]] });
  assert.match(html, /<form class="search__form" role="search" method="get">/);
  assert.doesNotMatch(html, /action=/);
  assert.match(html, /<input type="search" id="q" name="q"/);
});

test('search: the input has a label, not just a placeholder', () => {
  const html = renderBlock({ type: 'search', variants: [], rows: [[{ kind: 'richtext', text: 'Buscar produtos' }]] });
  assert.match(html, /<label class="visually-hidden" for="q">Buscar produtos<\/label>/);
  assert.match(html, /id="q"/);
});

test('search: results are announced to screen readers', () => {
  const html = renderBlock({ type: 'search', variants: [], rows: [] });
  assert.match(html, /role="status"/);
  assert.match(html, /aria-live="polite"/);
});

test('search: pages have no inline script; the search script is a published SeedPage script', () => {
  const nodes = [{ type: 'search', variants: [], rows: [], layout: { spans: {}, hidden: [] } }];
  assert.ok(!renderPage({ nodes, head: '', grid: gridOf() }).includes('<script>'));
  const { CLIENT_SCRIPTS } = require('./client-scripts');
  assert.match(String(CLIENT_SCRIPTS.search), /search-index|data-index/);
});

test('search: CSS includes the accessible hidden label', () => {
  const css = buildStylesheet({ blocksUsed: ['search'] });
  assert.match(css, /\.visually-hidden/);
  assert.match(css, /clip: rect\(0 0 0 0\)/);
});

test('search: the pipeline injects the script only on the home page', async () => {
  const { files } = await build({ store: createDriveStore({ drive: makeDrive(), rootFolderId: ID.ROOT }), images: noImages });
  const home = files.find((f) => f.path === '/index.html').content;
  const contato = files.find((f) => f.path === '/contato/index.html').content;

  assert.match(home, /search-index\.json/);
  assert.match(home, /<script type="module" src="\/assets\/core\/search-[0-9a-f]{10}\.js"/);
  assert.ok(!contato.includes('/assets/core/search-'), 'a page without search must not load its script');
  assert.ok(!home.includes('<script>'), 'no inline script');
});

async function tmp() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'cms-multi-'));
}

test('multi-site: builds several sites with separate states', async () => {
  const a = await tmp();
  const b = await tmp();
  const logs = [];

  const r = await buildSites(
    {
      sites: [
        { name: 'site-a', root: ID.ROOT, out: a, images: noImages },
        { name: 'site-b', root: ID.ROOT, out: b, images: noImages },
      ],
    },
    { drive: makeDrive(), log: (m) => logs.push(m) }
  );

  assert.strictEqual(r.length, 2);
  assert.ok(r.every((x) => x.ok));
  assert.strictEqual(r[0].pages, 4);
  assert.strictEqual(r[1].pages, 4);

  // each site has its own build-state
  await fs.access(path.join(a, 'build-state.json'));
  await fs.access(path.join(b, 'build-state.json'));
});

test('multi-site: a failing site does not stop the others', async () => {
  const good = await tmp();
  const logs = [];

  const r = await buildSites(
    {
      sites: [
        { name: 'broken', root: 'MISSING_FOLDER_xxxxxxxxxxxx', out: await tmp(), images: noImages },
        { name: 'good', root: ID.ROOT, out: good, images: noImages },
      ],
    },
    {
      drive: {
        ...makeDrive(),
        listFolder: async (id) =>
          id.startsWith('MISSING_FOLDER') ? Promise.reject(new Error('404')) : makeDrive().listFolder(id),
      },
      log: (m) => logs.push(m),
    }
  );

  assert.strictEqual(r[0].ok, false);
  assert.strictEqual(r[1].ok, true);
  assert.match(summarizeSites(r), /broken: FAILED/);
  assert.match(summarizeSites(r), /1 failed/);
});
