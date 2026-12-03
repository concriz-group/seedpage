'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { fake, b, buildDemo, pageHtml, withSettings } = require('../fixtures/build-helpers');

const { ID, marker, link } = fake;
const warningCodes = (out, page) => out.report.warnings.filter((w) => !page || w.page === page).map((w) => w.code);

test('pipeline: one page per address and the site files', async () => {
  const out = await buildDemo();
  const paths = out.files.map((f) => f.path);
  for (const path of ['/index.html', '/contato/index.html', '/produtos/index.html', '/produtos/racao-premium/index.html', '/styles.css', '/sitemap.xml', '/search-index.json', '/_headers']) assert.ok(paths.includes(path), path);
  assert.ok(!paths.some((p) => p.includes('draft')));
  assert.ok(!paths.includes('/_redirects'));
  assert.strictEqual(out.report.full, true);
  assert.match(pageHtml(out, '/sitemap.xml'), /<loc>https:\/\/www\.agrocatanho\.com\.br\/produtos\/racao-premium\/<\/loc>/);
});

test('pipeline: the template structure frames every page: fragments, containers and their elements', async () => {
  const html = pageHtml(await buildDemo(), '/produtos/racao-premium/index.html');
  assert.match(html, /<body class="template-product">/);
  assert.match(html, /<header class="fragment fragment-header(?: fragment--width-[a-z]+)?">[\s\S]*<a class="site-logo" href="\/">/);
  assert.match(html, /<div class="col-12 col-md-8">\s*<main class="container container-main(?: container--width-[a-z]+)?">/);
  assert.match(html, /<div class="col-12 col-md-4">\s*<aside class="container container-aside(?: container--width-[a-z]+)?">[\s\S]*<aside class="cta">/);
  assert.match(html, /<footer class="fragment fragment-footer(?: fragment--width-[a-z]+)?">[\s\S]*© Agrocatanho/);
  assert.match(html, /<div class="col-12" id="destaque">\s*<div class="hero hero--dark dark">/);
  assert.match(html, /<div class="col-12 col-md-3">\s*<a class="site-logo"/, 'the header fragment has its own layout');
});

test('pipeline: Drive links lead to site addresses; the title is the Heading 1', async () => {
  const out = await buildDemo();
  const html = pageHtml(out, '/produtos/racao-premium/index.html');
  assert.match(html, /<a href="\/contato\/">contato<\/a>/);
  assert.match(html, /<title>Ração Premium 15kg · Agrocatanho<\/title>/);
  assert.match(html, /<meta property="og:type" content="article">/);
  assert.match(pageHtml(out, '/produtos/index.html'), /<meta property="og:type" content="website">/);
  assert.match(html, /<meta name="description" content="Ração super premium para cães adultos.">/);
});

test('pipeline: the menu is the page tree, without the pages hidden from navigation', async () => {
  const sheets = { [fake.fileIdFor('pageSettings', 'contato')]: undefined };
  const files = JSON.parse(JSON.stringify(fake.files));
  const settingsFolder = fake.fileIdFor('pageSettings');
  files[settingsFolder].push({ id: 'CONTATO_SETTINGS', name: 'contato', mimeType: 'application/vnd.google-apps.spreadsheet' });
  const out = await buildDemo({ files, sheets: { ...sheets, CONTATO_SETTINGS: { properties: [['key', 'value'], ['hide in navigation', 'yes']] } } });
  const nav = pageHtml(out, '/index.html').match(/<ul class="nav__list"[\s\S]*?<\/nav>/)[0];
  assert.doesNotMatch(nav, /Contato/);
  assert.match(nav, /href="\/produtos\/">Produtos<\/a>\s*<ul class="nav__sublist">\s*<li class="nav__item"><a class="nav__link" href="\/produtos\/racao-premium\/">Ração Premium 15kg<\/a>/);
});

test('pipeline: content outside the containers, missing markers and unknown containers warn and are not shown', async () => {
  const docs = {
    [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [b.h1('Contato'), marker('sidebar'), b.p('hidden text')]),
  };
  const out = await buildDemo({ docs });
  const html = pageHtml(out, '/contato/index.html');
  assert.doesNotMatch(html, /hidden text|<h1>Contato/);
  assert.deepStrictEqual(warningCodes(out, '/contato/').filter((c) => c !== 'missing_description'), ['content_outside_container', 'unknown_container', 'missing_container_marker']);
});

test('pipeline: a component the container\'s policy does not take warns and is not shown', async () => {
  const docs = {
    [ID.RACAO]: b.doc(ID.RACAO, 'racao-premium', [marker('main'), b.h1('Ração'), marker('aside'), b.table([[b.cell('accordion'), b.cell('')], [b.cell('Q'), b.cell('A')]])]),
  };
  const out = await buildDemo({ docs });
  assert.doesNotMatch(pageHtml(out, '/produtos/racao-premium/index.html'), /class="accordion/);
  assert.ok(out.report.warnings.some((w) => w.code === 'component_not_allowed' && w.type === 'accordion' && w.policy === 'sidebar'));
});

test('pipeline: a page without settings uses home at the root and page elsewhere; an unknown template warns', async () => {
  const out = await buildDemo();
  assert.match(pageHtml(out, '/index.html'), /<body class="template-home">/);
  assert.match(pageHtml(out, '/contato/index.html'), /<body class="template-page">/);
  const sheets = { [ID.RACAO_SETTINGS]: { properties: [['key', 'value'], ['template', 'landing']] } };
  const missing = await buildDemo({ sheets });
  assert.match(pageHtml(missing, '/produtos/racao-premium/index.html'), /<body class="template-page">/);
  assert.ok(missing.report.warnings.some((w) => w.code === 'missing_template' && w.template === 'landing'));
});

test('pipeline: a site without templates still builds every page with one main container', async () => {
  const files = JSON.parse(JSON.stringify(fake.files));
  files[fake.fileIdFor('conf')] = files[fake.fileIdFor('conf')].filter((f) => f.name !== 'templates');
  const out = await buildDemo({ files });
  assert.match(pageHtml(out, '/contato/index.html'), /<main class="container container-main(?: container--width-[a-z]+)?">[\s\S]*<h1>Contato<\/h1>/);
});

test('pipeline: nested containers when the site asks for them', async () => {
  const docs = {
    [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), marker('container (dark)'), b.p('inside'), marker('/container'), marker('/main')]),
  };
  const out = await buildDemo({ docs, sheets: withSettings([['container_mode', 'nested']]) });
  assert.match(pageHtml(out, '/contato/index.html'), /<div class="container container--dark dark(?: container--width-[a-z]+)?">\s*<div class="row">\s*<div class="col-12">\s*<div class="text"><p>inside<\/p>/);
  assert.match(pageHtml(out, '/index.html'), /<div class="text"><h1>Agrocatanho<\/h1>/, 'a page whose main is never closed still shows, with a warning');
  assert.ok(out.report.warnings.some((w) => w.page === '/' && w.code === 'unclosed_container'));
});

test('pipeline: list-pages shows the titles of the pages of a folder', async () => {
  const html = pageHtml(await buildDemo(), '/produtos/index.html');
  assert.match(html, /href="\/produtos\/racao-premium\/">Ração Premium 15kg/);
});

test('pipeline: the report gathers site and page warnings; a page without a Heading 1 warns', async () => {
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.p('No title')]) };
  const out = await buildDemo({ docs });
  assert.ok(out.report.warnings.some((w) => w.page === '/contato/' && w.code === 'missing_title'));
  assert.match(pageHtml(out, '/contato/index.html'), /<title>Agrocatanho<\/title>/);
  assert.ok(out.report.pages.every((p) => typeof p.warnings === 'number'));
});

test('pipeline: noindex pages stay out of the sitemap and the search index; previews close every page', async () => {
  const sheets = { [ID.RACAO_SETTINGS]: { properties: [['key', 'value'], ['template', 'product'], ['noindex', 'yes']] } };
  const out = await buildDemo({ sheets });
  assert.doesNotMatch(pageHtml(out, '/sitemap.xml'), /racao-premium/);
  assert.doesNotMatch(pageHtml(out, '/search-index.json'), /racao-premium/);
  assert.match(pageHtml(out, '/produtos/racao-premium/index.html'), /<meta name="robots" content="noindex">/);
  const preview = await buildDemo({ noindex: true });
  assert.match(pageHtml(preview, '/index.html'), /<meta name="robots" content="noindex">/);
  assert.ok(!preview.files.some((f) => f.path === '/sitemap.xml'));
});

test('pipeline: an unknown component renders as a visible table and warns', async () => {
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.table([[b.cell('banner'), b.cell('')], [b.cell('x'), b.cell('y')]])]) };
  const out = await buildDemo({ docs });
  assert.ok(out.report.warnings.some((w) => w.code === 'unknown_component' && w.type === 'banner'));
});

test('pipeline: a Doc that cannot be read is reported and the rest of the site builds', async () => {
  const drive = fake.makeDrive();
  const getDoc = drive.getDoc;
  drive.getDoc = async (id) => (id === ID.CONTATO ? Promise.reject(new Error('boom')) : getDoc(id));
  const out = await require('./pipeline').build({ store: createDriveStore({ drive: drive, rootFolderId: ID.ROOT }), images: { enabled: false } });
  assert.ok(!out.files.some((f) => f.path === '/contato/index.html'));
  assert.ok(out.report.warnings.some((w) => w.code === 'unreadable_page' && w.page === '/contato/'));
  assert.ok(out.files.some((f) => f.path === '/index.html'));
});

test('pipeline: page settings that cannot be read are reported, never taken as empty in silence', async () => {
  const drive = fake.makeDrive();
  const getSheet = drive.getSheet;
  drive.getSheet = async (id) => (id === ID.RACAO_SETTINGS ? Promise.reject(new Error('quota')) : getSheet(id));
  const out = await require('./pipeline').build({ store: createDriveStore({ drive: drive, rootFolderId: ID.ROOT }), images: { enabled: false } });
  assert.ok(out.report.warnings.some((w) => w.code === 'unreadable_settings' && w.fileId === ID.RACAO_SETTINGS && w.detail === 'quota'));
});

test('pipeline: settings that stayed behind when a Doc moved are found by the Doc they name', async () => {
  const files = JSON.parse(JSON.stringify(fake.files));
  const settingsFolder = fake.fileIdFor('pageSettings');
  files[settingsFolder].push({ id: 'OLD_SETTINGS', name: 'old-contact', mimeType: 'application/vnd.google-apps.spreadsheet' });
  const sheets = { OLD_SETTINGS: { properties: [['key', 'value'], ['description', 'Fale conosco'], ['doc_id', ID.CONTATO]] } };
  const out = await buildDemo({ files, sheets });
  assert.match(pageHtml(out, '/contato/index.html'), /<meta name="description" content="Fale conosco">/);
  assert.ok(out.report.warnings.some((w) => w.code === 'page_settings_moved' && w.path === 'contato' && w.settings === 'old-contact'));
});

test('pipeline: links inside fragments resolve too', async () => {
  const html = pageHtml(await buildDemo(), '/produtos/racao-premium/index.html');
  assert.match(html, /<a class="button" href="\/contato\/">Chamar<\/a>/);
  assert.doesNotMatch(html, new RegExp(link(ID.CONTATO).replace(/[/.]/g, '\\$&')));
});

test('pipeline: the author interface\'s render is one page, its components marked, and the build state as it was', async () => {
  const first = await buildDemo();
  const out = await buildDemo({ only: ['/produtos/racao-premium/'], annotate: true, previousState: first.state });
  assert.deepStrictEqual(out.files.map((f) => f.path), ['/produtos/racao-premium/index.html']);
  assert.match(out.files[0].content, /data-seedpage-type="hero" data-seedpage-id="kix.hero" data-seedpage-locked="no" data-seedpage-in="main"/);
  assert.match(out.files[0].content, /data-seedpage-type="container" data-seedpage-id="aside" data-seedpage-locked="yes" data-seedpage-in="body" data-seedpage-editable="yes"/);
  assert.strictEqual(out.state, first.state);
});

test('pipeline: a width is no variation of a template\'s piece (its span is): one the theme does not define warns', async () => {
  const page = fake.sheets[ID.TPL_PAGE];
  const structure = [['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants'], ['header', 'fragment', '', '', '', 'header', 'header', 'full'], ['main', 'container', '', 'yes', '', 'main', '', '']];
  const out = await buildDemo({ sheets: { [ID.TPL_PAGE]: { ...page, structure } } });
  assert.match(pageHtml(out, '/contato/index.html'), /<main class="container container-main(?: container--width-[a-z]+)?">/);
  assert.ok(out.report.warnings.some((w) => w.code === 'unknown_variant' && w.type === 'fragment' && w.variant === 'full'));
});

test('pipeline: a template rendered alone for its editor: its structure marked, fragments filled, containers empty', async () => {
  const out = await buildDemo({ template: 'product', annotate: true });
  assert.strictEqual(out.files.length, 1);
  const html = out.files[0].content;
  assert.match(html, /<body class="template-product">/);
  assert.match(html, /data-seedpage-type="fragment" data-seedpage-id="header" data-seedpage-locked="yes"/);
  assert.match(html, /data-seedpage-type="container" data-seedpage-id="main" data-seedpage-locked="yes" data-seedpage-in="body" data-seedpage-editable="yes"/);
  assert.ok(!/Ração Premium/.test(html.replace(/<nav[\s\S]*?<\/nav>/g, '')), 'no page content');
  assert.match(html, /class="nav__link"/, 'the menu lists the site\'s pages');
  await assert.rejects(buildDemo({ template: 'nope', annotate: true }), { code: 'not_found' });
});

test('pipeline: a fragment rendered alone for its editor: its Doc is the one open container, its components editable', async () => {
  const out = await buildDemo({ fragment: 'header', annotate: true });
  assert.strictEqual(out.files.length, 1);
  const html = out.files[0].content;
  assert.match(html, /data-seedpage-type="container" data-seedpage-id="fragment" data-seedpage-locked="yes" data-seedpage-in="" data-seedpage-editable="yes"/);
  assert.match(html, /data-seedpage-locked="no" data-seedpage-in="fragment"/, 'its components are the editor\'s');
  assert.doesNotMatch(html, /data-seedpage-type="fragment" data-seedpage-id="footer"/, 'no template around it');
  assert.match(html, /class="nav__link"/, 'the menu lists the site\'s pages');
  assert.match(html, /<header class="container fragment fragment-header[^"]*"/, 'framed as the templates place it, so the theme styles it as on the pages');
  await assert.rejects(buildDemo({ fragment: 'nope', annotate: true }), { code: 'not_found' });
});

test('pipeline: link rules put nofollow and sponsored on outgoing links only; no rules, no change', async () => {
  const docs = {
    [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.p([b.t('Pague no '), b.t('PayShop', { link: 'https://pay.example/x' }), b.t(', leia o '), b.t('blog', { link: 'https://blog.other.org/' }), b.t(' ou veja os '), b.t('produtos', { link: link(ID.PRODUTOS_INDEX) })])]),
  };
  const ruled = pageHtml(await buildDemo({ docs, sheets: withSettings([['nofollow_links', 'external'], ['sponsored_links', 'pay.example']]) }), '/contato/index.html');
  assert.match(ruled, /<a href="https:\/\/pay\.example\/x" rel="nofollow sponsored">PayShop<\/a>/);
  assert.match(ruled, /<a href="https:\/\/blog\.other\.org\/" rel="nofollow">blog<\/a>/);
  assert.match(ruled, /<a href="\/produtos\/">produtos<\/a>/);
  assert.doesNotMatch(pageHtml(await buildDemo({ docs }), '/contato/index.html'), /rel="(nofollow|sponsored)/);
});

test('pipeline: an image without description and a link to no page are reported on their page', async () => {
  const docs = {
    [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.p([b.img('https://lh3.googleusercontent.com/loja', '')]), b.p([b.img('https://lh3.googleusercontent.com/mapa', 'Mapa da loja')]), b.p([b.t('veja a '), b.t('loja', { link: '/loja/' }), b.t(' e os '), b.t('produtos', { link: '/produtos/' })])]),
  };
  const out = await buildDemo({ docs });
  const found = out.report.warnings.filter((w) => w.page === '/contato/' && ['missing_alt', 'broken_internal_link'].includes(w.code));
  assert.deepStrictEqual(found.map(({ code, image, href }) => ({ code, image, href })), [
    { code: 'missing_alt', image: 'https://lh3.googleusercontent.com/loja', href: undefined },
    { code: 'broken_internal_link', image: undefined, href: '/loja/' },
  ]);
  assert.deepStrictEqual(warningCodes(await buildDemo()).filter((c) => ['missing_alt', 'broken_internal_link'].includes(c)), []);
});

test('pipeline: a sponsored rule naming the site itself is reported', async () => {
  const out = await buildDemo({ sheets: withSettings([['sponsored_links', 'agrocatanho.com.br']]) });
  assert.ok(out.report.warnings.some((w) => w.code === 'sponsored_internal_domain' && w.value === 'agrocatanho.com.br'));
});

test('pipeline: robots.txt names the sitemap at the root of a domain; none without one, under a folder or closed to search', async () => {
  const robots = async (sheets, options = {}) => pageHtml(await buildDemo({ sheets, ...options }), '/robots.txt');
  assert.strictEqual(await robots(), 'User-agent: *\nAllow: /\n\nSitemap: https://www.agrocatanho.com.br/sitemap.xml\n');
  assert.strictEqual(await robots(withSettings([['domain', '']])), undefined);
  assert.strictEqual(await robots(withSettings([['domain', 'https://concriz.github.io/agro/']])), undefined);
  assert.strictEqual(await robots(undefined, { noindex: true }), undefined);
});

test('pipeline: structured data says what each page is: the site on the home, the trail below it', async () => {
  const out = await buildDemo();
  const data = (path) => JSON.parse(pageHtml(out, path).match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.deepStrictEqual(data('/index.html').map((o) => o['@type']), ['WebSite', 'Organization']);
  assert.strictEqual(data('/index.html')[1].url, 'https://www.agrocatanho.com.br/');
  const [trail] = data('/produtos/racao-premium/index.html');
  assert.deepStrictEqual(trail.itemListElement.map((i) => [i.name, i.item]), [
    ['Agrocatanho', 'https://www.agrocatanho.com.br/'],
    ['Produtos', 'https://www.agrocatanho.com.br/produtos/'],
    ['Ração Premium 15kg', 'https://www.agrocatanho.com.br/produtos/racao-premium/'],
  ]);
  assert.ok(out.state.summaryDeps[ID.RACAO].includes(ID.PRODUTOS_INDEX));
});

test('pipeline: a dated page is an article', async () => {
  const sheets = { [ID.RACAO_SETTINGS]: { properties: [['key', 'value'], ['date', '2026-11-30']] } };
  const html = pageHtml(await buildDemo({ sheets }), '/produtos/racao-premium/index.html');
  assert.match(html, /"@type":"Article","headline":"Ração Premium 15kg","datePublished":"2026-11-30","inLanguage":"pt-BR"/);
});
