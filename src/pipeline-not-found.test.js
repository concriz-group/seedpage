'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { page, miniPackage: pkg, buildMini: buildOf, fileOf: file } = require('../fixtures/mini-site');

test('not found: the site\'s 404 page is also /404.html, closed to search engines, out of the sitemap and the search', async () => {
  const out = await buildOf(pkg([page('index', 'Home'), page('404', 'Lost')]));
  assert.deepStrictEqual(out.report.warnings.filter((w) => w.page === '/404/'), [], 'no description asked of a page search engines never see');
  const html = file(out, '/404.html');
  assert.strictEqual(html, file(out, '/404/index.html'));
  assert.match(html, /<h1[^>]*>Lost<\/h1>/);
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.doesNotMatch(file(out, '/sitemap.xml'), /404/);
  assert.doesNotMatch(file(out, '/search-index.json'), /Lost/);
  assert.match(file(out, '/sitemap.xml'), /https:\/\/mini\.example\//);
});

test('not found: a site without one gets a plain page in its main language, linking each home', async () => {
  const out = await buildOf(pkg([page('en/index', 'Home'), page('pt-br/index', 'Início')], [['default_language', 'en'], ['other_languages', 'pt-BR']]));
  const html = file(out, '/404.html');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<h1>Page not found<\/h1>/);
  assert.match(html, /<a href="\/en\/">Go to the home page<\/a>/);
  assert.match(html, /<a href="\/pt-br\/" lang="pt-BR" hreflang="pt-BR">Ir para a página inicial/);
});

test('not found: only the main language\'s page is /404.html; a translated one stays an ordinary, unlisted page', async () => {
  const out = await buildOf(pkg([page('en/index', 'Home'), page('pt-br/index', 'Início'), page('en/404', 'Lost'), page('pt-br/404', 'Perdido')], [['default_language', 'en'], ['other_languages', 'pt-BR']]));
  assert.match(file(out, '/404.html'), /Lost/);
  assert.match(file(out, '/pt-br/404/index.html'), /<meta name="robots" content="noindex/);
  assert.doesNotMatch(file(out, '/sitemap.xml'), /404/);
});

test('not found: a base path reaches /404.html like every page', async () => {
  const out = await buildOf(pkg([page('index', 'Home')], [['domain', 'https://example.github.io/mini']]));
  assert.match(file(out, '/404.html'), /href="\/mini\/styles\.css"/);
});

test('not found: when the site\'s own page goes, an ordinary build writes the default one again', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { createFilesStore } = require('./files-store');
  const { starterFolder, writeFolder } = require('./files-site');
  const { build } = require('./pipeline');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-404-'));
  try {
    let n = 0;
    await writeFolder(dir, starterFolder(pkg([page('index', 'Home'), page('about', 'About'), page('404', 'Lost')]), { newId: () => `id${(n += 1)}` }));
    const run = (previousState) => build({ store: createFilesStore({ dir }), images: { enabled: false }, previousState });
    const first = await run();
    assert.match(file(first, '/404.html'), /Lost/);
    fs.rmSync(path.join(dir, 'content', 'pages', '404.json'));
    const next = await run(first.state);
    assert.strictEqual(next.report.full, false);
    assert.deepStrictEqual(next.report.removed, ['/404/']);
    assert.doesNotMatch(file(next, '/404.html'), /Lost/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
