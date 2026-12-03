'use strict';

const test = require('node:test');
const assert = require('node:assert');
const sharp = require('sharp');
const { fake, b, build, buildDemo, pageHtml, withSettings, themeLoader, DEMO_THEMES } = require('../fixtures/build-helpers');

const { ID, marker, link } = fake;
const SHEET = 'application/vnd.google-apps.spreadsheet';

const fakeImage = async () => sharp({ create: { width: 1800, height: 900, channels: 3, background: { r: 31, g: 111, b: 58 } } }).png().toBuffer();

/** The demo's files with a Sheet added to a conf/ or content/ folder. */
function withFile(folderKey, file) {
  const files = JSON.parse(JSON.stringify(fake.files));
  const folder = fake.fileIdFor(folderKey);
  if (!files[folder]) files[ID.CONTENT].push({ id: folder, name: folderKey, mimeType: 'application/vnd.google-apps.folder' });
  files[folder] = [...(files[folder] || []), file];
  return files;
}

test('site: the site language sets the page language and the visitor texts', async () => {
  const pt = pageHtml(await buildDemo(), '/index.html');
  assert.match(pt, /<html lang="pt-BR">/);
  assert.match(pt, /<button type="submit" class="button">Buscar<\/button>/);
  const en = pageHtml(await buildDemo({ sheets: withSettings([['default_language', 'en']]) }), '/index.html');
  assert.match(en, /<html lang="en">/);
  assert.match(en, /<button type="submit" class="button">Search<\/button>/);
});

test('site: unknown settings warn, linked to the settings Sheet', async () => {
  const out = await buildDemo({ sheets: withSettings([['header', 'nav']]) });
  assert.ok(out.report.warnings.some((w) => w.scope === 'site' && w.code === 'unknown_site_setting' && w.key === 'header' && w.fileId === ID.SETTINGS));
});

test('site: the title template names every page', async () => {
  const out = await buildDemo({ sheets: withSettings([['title_template', '{site} — {title}']]) });
  assert.match(pageHtml(out, '/contato/index.html'), /<title>Agrocatanho — Contato<\/title>/);
});

test('images: a Doc image is republished with srcset, never with its Google address', async () => {
  const { files } = await buildDemo({ images: { fetchBytes: fakeImage } });
  const page = pageHtml({ files }, '/produtos/racao-premium/index.html');
  assert.match(page, /srcset="[^"]*\/assets\/img\/[0-9a-f]{12}-400\.webp 400w/);
  assert.ok(!page.includes('googleusercontent'));
  assert.match(page, /<meta property="og:image" content="https:\/\/www\.agrocatanho\.com\.br\/assets\/img\/[0-9a-f]{12}-share\.jpg">\s*<meta property="og:image:width" content="1200">/);
  assert.strictEqual(files.filter((f) => f.path.startsWith('/assets/img/')).length, 4, 'three widths and the share cut');
});

test('themes: a theme brings its tokens and files; its variations are known; an unknown one warns', async () => {
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.table([[b.cell('cta (huge)'), b.cell('')], [b.cell('Go'), b.cell('x')]])]) };
  const out = await buildDemo({ docs, sheets: withSettings([['theme', 'demo']]), loadTheme: themeLoader(DEMO_THEMES) });
  assert.match(pageHtml(out, '/styles.css'), /--color-fg: #202020;/);
  assert.match(pageHtml(out, '/index.html'), /\/assets\/theme\/demo\/css\/base-[0-9a-f]{10}\.css/);
  assert.ok(out.report.warnings.some((w) => w.code === 'unknown_variant' && w.type === 'cta' && w.variant === 'huge'));
});

test('themes: an unknown theme stops the build', async () => {
  await assert.rejects(buildDemo({ sheets: withSettings([['theme', 'ghost']]), loadTheme: themeLoader(DEMO_THEMES) }), /unknown_theme/);
});

test('themes: a theme picks the Tailwind grid and changes its breakpoints', async () => {
  const themes = { ...DEMO_THEMES, tw: { manifest: { name: 'tw', grid: { use: 'tailwind', breakpoints: { md: '800px' } } } } };
  const out = await buildDemo({ sheets: withSettings([['theme', 'tw']]), loadTheme: themeLoader(themes) });
  assert.match(pageHtml(out, '/produtos/racao-premium/index.html'), /<div class="col-span-12 md:col-span-8">/);
  assert.match(pageHtml(out, '/styles.css'), /@media \(min-width: 800px\) \{\n  \.md\\:col-span-1 \{/);
});

test('derived components: an editor writes the theme\'s name, the page gets the core component and its scoped files', async () => {
  const themes = {
    ...DEMO_THEMES,
    demo: {
      manifest: { ...DEMO_THEMES.demo.manifest, components: { 'store-cta': { extends: 'cta', variants: ['verde'] } }, styles: [...DEMO_THEMES.demo.manifest.styles, { id: 'store', src: 'css/store.css', blocks: ['store-cta'] }] },
      files: { ...DEMO_THEMES.demo.files, 'css/store.css': '.store-cta {}' },
    },
  };
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.table([[b.cell('store-cta'), b.cell('')], [b.cell('Compre já'), b.cell(b.p([b.t('Ir', { link: link(ID.RACAO) })]))]])]) };
  const out = await buildDemo({ docs, sheets: withSettings([['theme', 'demo']]), loadTheme: themeLoader(themes) });
  const html = pageHtml(out, '/contato/index.html');
  assert.match(html, /<aside class="store-cta cta cta--verde verde">/);
  const themeCss = (page) => {
    const href = /href="(\/assets\/theme\/[^"]+\.css)"/.exec(pageHtml(out, page))[1];
    return String(out.files.find((f) => f.path === href).content);
  };
  assert.match(themeCss('/contato/index.html'), /\.store-cta \{\}/);
  assert.doesNotMatch(themeCss('/index.html'), /\.store-cta/);
});

test('resources: external addresses load where conf/resources says, and open the CSP for their hosts', async () => {
  const files = withFile('conf', { id: 'RESOURCES', name: 'resources', mimeType: SHEET });
  const sheets = { RESOURCES: { resources: [['address', 'where'], ['https://cdn.example/search.js', '**'], ['https://maps.example/maps.css', '/contato/**']] } };
  const out = await buildDemo({ files, sheets });
  const contato = pageHtml(out, '/contato/index.html');
  assert.match(contato, /<link rel="stylesheet" href="https:\/\/maps\.example\/maps\.css">/);
  assert.match(contato, /<script src="https:\/\/cdn\.example\/search\.js" defer><\/script>/);
  assert.match(contato, /script-src 'self' https:\/\/cdn\.example;/);
  assert.doesNotMatch(pageHtml(out, '/index.html'), /maps\.css/);
  assert.match(pageHtml(out, '/_headers'), /script-src 'self' https:\/\/cdn\.example;/);
});

test('resources: the author interface\'s render loads none, so no outside script runs beside the editor', async () => {
  const files = withFile('conf', { id: 'RESOURCES', name: 'resources', mimeType: SHEET });
  const sheets = { RESOURCES: { resources: [['address', 'where'], ['https://cdn.example/search.js', '**'], ['https://maps.example/maps.css', '**']] } };
  const html = (await buildDemo({ files, sheets, only: ['/contato/'], annotate: true })).files[0].content;
  assert.doesNotMatch(html, /cdn\.example|maps\.example/);
  assert.match(html, /script-src 'self';/);
});

test('teasers: one holding only a link to a page shows that page, not the link as its image', async () => {
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.table([[b.cell('teaser')], [b.cell(b.p([b.t('Ver', { link: link(ID.RACAO) })]))]])]) };
  const html = pageHtml(await buildDemo({ docs }), '/contato/index.html');
  const teaser = html.slice(html.indexOf('<div class="teaser'));
  assert.doesNotMatch(teaser, /<img src="https:\/\/docs\.google\.com\/document/);
  assert.match(teaser, /class="teaser__title"><a href="\/produtos\/racao-premium\/">Ração Premium 15kg<\/a>/);
});

test('collections: a page shows a collection, depends on it, and each collection is published as JSON', async () => {
  const files = withFile('data', { id: 'PRODUCTS', name: 'products', mimeType: SHEET });
  const sheets = { PRODUCTS: { products: [['title', 'text'], ['Premium', 'Best feed'], ['Puppy', 'For puppies']] } };
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.table([[b.cell('cards'), b.cell('')], [b.cell('source'), b.cell('products')]])]) };
  const out = await buildDemo({ files, sheets, docs });
  assert.match(pageHtml(out, '/contato/index.html'), /<strong>Premium<\/strong>[\s\S]*<strong>Puppy<\/strong>/);
  assert.deepStrictEqual(JSON.parse(pageHtml(out, '/data/products.json')), [{ title: 'Premium', text: 'Best feed' }, { title: 'Puppy', text: 'For puppies' }]);
  assert.ok(out.state.deps[ID.CONTATO].includes('PRODUCTS'));
  const missing = await buildDemo({ docs });
  assert.ok(missing.report.warnings.some((w) => w.code === 'unknown_data_source'));
});

test('base path: a domain with a path serves the whole site under it, sitemap included', async () => {
  const out = await buildDemo({ sheets: withSettings([['domain', 'https://agrocatanho.github.io/loja']]) });
  const home = pageHtml(out, '/index.html');
  const refs = [...home.matchAll(/\s(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 3);
  assert.ok(refs.every((r) => r.startsWith('/loja/')), refs.join(' '));
  assert.match(pageHtml(out, '/sitemap.xml'), /<loc>https:\/\/agrocatanho\.github\.io\/loja\/contato\/<\/loc>/);
  assert.strictEqual(out.state.files['base-path'], '/loja');
  const sitePaths = await buildDemo({ applyBasePath: false, sheets: withSettings([['domain', 'https://agrocatanho.github.io/loja']]) });
  assert.strictEqual(sitePaths.basePath, '/loja');
  assert.doesNotMatch(pageHtml(sitePaths, '/index.html'), /="\/loja\//);
});

test('favicon: a site without one gets a default icon file named in every page, so browsers and search engines find one', async () => {
  const out = await buildDemo();
  assert.match(pageHtml(out, '/index.html'), /<link rel="icon" href="\/favicon\.svg" type="image\/svg\+xml">/);
  assert.match(pageHtml(out, '/favicon.svg'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
});

test('favicon: content/assets/favicon.png is published as /favicon.png and named in every page', async () => {
  const files = withFile('assets', { id: 'FAV', name: 'favicon.png', mimeType: 'image/png' });
  const out = await buildDemo({ files, bytes: { ...fake.bytes, FAV: Buffer.from('ico') } });
  assert.ok(out.files.some((f) => f.path === '/favicon.png'));
  assert.match(pageHtml(out, '/index.html'), /<link rel="icon" href="\/favicon\.png" type="image\/png">/);
});

test('theme stylesheets: a page links one file holding its theme stylesheets, published with the site', async () => {
  const out = await buildDemo({ sheets: withSettings([['theme', 'bistro']]) });
  const home = pageHtml(out, '/index.html');
  const links = [...home.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]).filter((href) => href.includes('/assets/theme/'));
  assert.deepStrictEqual(links.map((href) => href.replace(/[0-9a-f]{10}/, 'H')), ['/assets/theme/pages/styles-H.css']);
  const bundle = out.files.find((f) => f.path === links[0]);
  assert.match(String(bundle.content), /@layer theme\./);
});

test('site: a build that had to wait for Google says so', async () => {
  const { createDriveStore } = require('./drive-store');
  const drive = fake.makeDrive();
  let waits = 0;
  const store = createDriveStore({ drive: { ...drive, slowdowns: () => waits }, rootFolderId: ID.ROOT });
  const map = store.map;
  store.map = async () => { waits += 2; return map(); };
  const out = await build({ store, images: { enabled: false } });
  assert.ok(out.report.warnings.some((w) => w.scope === 'site' && w.code === 'google_slow_down' && w.count === 2));
  const calm = await buildDemo();
  assert.ok(!calm.report.warnings.some((w) => w.code === 'google_slow_down'));
});
