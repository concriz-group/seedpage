'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { createMigration, settingsFrom, templateFrom } = require('./migrate-site');
const { createFakeDrive } = require('./drive-client');
const { build } = require('./pipeline');
const old = require('../fixtures/site-v0');

function oldDrive() {
  return createFakeDrive({ files: structuredClone(old.nestedFiles), docs: structuredClone(old.docs), sheets: structuredClone(old.sheets) });
}

test('migrate: a site made before the core model builds with the new one, its content in containers', async () => {
  const drive = oldDrive();
  const said = [];
  const report = await createMigration({ drive, log: (s) => said.push(s) }).migrate(old.ID.ROOT);
  assert.deepStrictEqual(said, ['settings', 'templates', 'fragments', 'pages']);
  assert.deepStrictEqual(report.templates.sort(), ['page', 'product']);
  assert.deepStrictEqual(report.pages.sort(), ['contato', 'index', 'produtos/index', 'produtos/racao-premium']);
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: old.ID.ROOT }), images: { enabled: false } });
  const warnings = out.report.warnings.filter((w) => !['missing_description', 'unknown_site_setting'].includes(w.code));
  assert.deepStrictEqual(warnings, []);
  const product = out.files.find((f) => f.path === '/produtos/racao-premium/index.html').content;
  assert.match(product, /<body class="template-product">/);
  assert.match(product, /<section class="container container-hero-area(?: container--width-[a-z]+)?">[\s\S]*class="hero hero--dark dark"/, 'the hero region at the page\'s top level, as wide as its columns');
  assert.match(product, /<main class="container container-main(?: container--width-[a-z]+)?">[\s\S]*<h1>Ração Premium 15kg<\/h1>[\s\S]*class="cta/);
  assert.match(product, /<div class="col-12 col-md-8">\s*<main/);
  assert.match(product, /<meta name="description" content="Ração super premium para cães adultos.">/);
  assert.match(product, /<header class="fragment fragment-header(?: fragment--width-[a-z]+)?">[\s\S]*class="site-logo"[\s\S]*<nav class="nav nav--enhanced"[\s\S]*href="\/contato\/">Contato/);
  const home = out.files.find((f) => f.path === '/index.html').content;
  assert.match(home, /<main class="container container-main(?: container--width-[a-z]+)?">[\s\S]*<h1>Agrocatanho<\/h1>/);
});

test('migrate: a folder without site.config is not migrated', async () => {
  const drive = createFakeDrive({ files: { R: [] } });
  await assert.rejects(createMigration({ drive }).migrate('R'), { code: 'not_an_old_site' });
});

test('settingsFrom and templateFrom: the old keys, share image and tokens; regions, fragments and widths', () => {
  const { tabs } = settingsFrom({ site: [['key', 'value'], ['name', 'S'], ['language', 'en'], ['languages', 'pt-BR'], ['header', 'nav']], metadata: [['path', 'image'], ['*', 'og.jpg']], theme: [['key', 'value'], ['color-primary', '#123'], ['empty', '']] });
  assert.deepStrictEqual(tabs, { site: [['key', 'value'], ['name', 'S'], ['default_language', 'en'], ['other_languages', 'pt-BR'], ['default_og_image', 'og.jpg']], theme: [['token', 'value'], ['color-primary', '#123']] });
  assert.deepStrictEqual(settingsFrom({ site: [['key', 'value']] }).tabs, { site: [['key', 'value']] });
  const t = templateFrom({ header: 'none', footer: 'Footer', layoutRows: [['region', 'order', 'tag', 'width', 'width-md', 'width-lg'], ['side', '2', 'weird', '', '1/3', '3'], ['main', '1', 'main', '', '', ''], ['hero', '0', 'section', 'full', '', '']] });
  assert.deepStrictEqual(t.regions, ['hero-area', 'main', 'side']);
  assert.deepStrictEqual(t.structure.slice(1), [['hero-area', 'container', '', 'yes', '', 'section', '', ''], ['main', 'container', '', 'yes', '', 'main', '', ''], ['side', 'container', '', 'yes', '', 'div', '', ''], ['footer', 'fragment', '', '', '', 'footer', 'footer', '']], 'regions and the footer at the top level, their width their columns');
  assert.deepStrictEqual(t.layout, [['component_id', 'md', 'lg'], ['side', '4', '3']]);
});

test('migrate: a site in two languages moves the main language into its folder; section-metadata regions and old titles', async () => {
  const b = require('../fixtures/docs-builder');
  const { MIME } = require('./drive-client');
  const f = (id, name, mimeType = MIME.DOC) => ({ id, name, mimeType });
  const files = {
    R: [f('CONF', 'conf', MIME.FOLDER), f('CONTENT', 'content', MIME.FOLDER)],
    CONF: [f('CFG', 'site.config', MIME.SHEET)],
    CONTENT: [f('PAGES', 'pages', MIME.FOLDER), f('FRAGS', 'fragments', MIME.FOLDER), f('DATA', 'data', MIME.FOLDER)],
    PAGES: [f('HOME', 'index'), f('ABOUT_xxxxxxxxxx', 'about'), f('EN', 'en', MIME.FOLDER)],
    EN: [f('EN_HOME', 'index')],
    FRAGS: [f('HEADER', 'header')],
    DATA: [f('MENU', 'menu.json', 'application/json')],
  };
  const docs = {
    HOME: b.doc('HOME', 'index', [b.p('Bem-vindo'), b.kvTable('metadata', [['title', 'Início'], ['meta-robots-x', 'y'], ['image', 'og.jpg']])]),
    ABOUT_xxxxxxxxxx: b.doc('ABOUT_xxxxxxxxxx', 'about', [b.table([[b.cell('section-metadata'), b.cell('')], [b.cell('region'), b.cell('main')]]), b.h1('Sobre'), b.p('Texto')]),
    EN_HOME: b.doc('EN_HOME', 'index', [b.h1('Home'), b.hr(), b.p('More')]),
    HEADER: b.doc('HEADER', 'header', [b.table([[b.cell('nav')], [b.cell(b.li([b.t('Sobre', { link: 'https://docs.google.com/document/d/ABOUT_xxxxxxxxxx/edit' })]), b.li([b.t('Sub', { link: 'https://x.example/' })], { level: 1 }))]])]),
  };
  const sheets = { CFG: { site: [['key', 'value'], ['name', 'Bilíngue'], ['language', 'pt-BR'], ['languages', 'en'], ['header', 'header'], ['logo', 'logo']] } };
  const drive = createFakeDrive({ files, docs, sheets, bytes: { MENU: Buffer.from('[]') } });
  const report = await createMigration({ drive }).migrate('R');
  assert.deepStrictEqual(report.pages.sort(), ['en/index', 'pt-br/about', 'pt-br/index']);
  assert.deepStrictEqual(report.moved.sort(), ['about', 'fragments/header', 'index']);
  assert.deepStrictEqual(report.copied, ['en/header'], 'a fragment the other language shared is copied into its folder');
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: 'R' }), images: { enabled: false } });
  const warnings = out.report.warnings.filter((w) => !['missing_description', 'unknown_site_setting', 'fragment_outside_language'].includes(w.code));
  assert.deepStrictEqual(warnings.map((w) => [w.code, w.page || w.path]), [['nav_item_not_page', '/en/']], 'the English menu lists a page only Portuguese has');
  assert.match(out.files.find((x) => x.path === '/pt-br/index.html').content, /<h1>Início<\/h1>[\s\S]*Bem-vindo/);
  assert.match(out.files.find((x) => x.path === '/pt-br/index.html').content, /<meta name="robots-x" content="y">/);
  assert.match(out.files.find((x) => x.path === '/pt-br/about/index.html').content, /<main class="container container-main(?: container--width-[a-z]+)?">[\s\S]*<h1>Sobre<\/h1>/);
  assert.match(out.files.find((x) => x.path === '/en/index.html').content, /<h1>Home<\/h1>/);
  assert.ok(out.files.some((x) => x.path === '/index.html'));
});

test('migrate: stopped half way (a Doc refused), run again it finishes from where it is', async () => {
  const drive = oldDrive();
  const updateDoc = drive.updateDoc;
  drive.updateDoc = async () => { throw new Error('Docs API down'); };
  await assert.rejects(createMigration({ drive }).migrate(old.ID.ROOT), /Docs API down/);
  drive.updateDoc = updateDoc;
  const report = await createMigration({ drive }).migrate(old.ID.ROOT);
  assert.deepStrictEqual(report.templates.sort(), ['page', 'product'], 'the old templates are read again from templates-v0');
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: old.ID.ROOT }), images: { enabled: false } });
  assert.deepStrictEqual(out.report.warnings.filter((w) => !['missing_description', 'unknown_site_setting'].includes(w.code)), []);
  assert.match(out.files.find((f) => f.path === '/produtos/racao-premium/index.html').content, /<div class="col-12 col-md-8">\s*<main/);
});

test('migrate: a page whose metadata table went before the migration stopped keeps its template and properties when run again', async () => {
  const drive = oldDrive();
  const updateDoc = drive.updateDoc;
  let stopped = false;
  // the product page loses its metadata table, then Docs stop answering
  drive.updateDoc = async (id, requests) => {
    if (stopped) throw new Error('Docs API down');
    stopped = id === old.ID.RACAO;
    return updateDoc(id, requests);
  };
  await assert.rejects(createMigration({ drive }).migrate(old.ID.ROOT), /Docs API down/);
  drive.updateDoc = updateDoc;
  await createMigration({ drive }).migrate(old.ID.ROOT);
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: old.ID.ROOT }), images: { enabled: false } });
  const product = out.files.find((f) => f.path === '/produtos/racao-premium/index.html').content;
  assert.match(product, /<body class="template-product">/);
  assert.match(product, /<meta name="description" content="Ração super premium para cães adultos.">/);
});

test('migrate: a template Doc\'s regions become locked rows (page data) or a fragment per language; pages keep the default template; a sticky header', async () => {
  const b = require('../fixtures/docs-builder');
  const { MIME } = require('./drive-client');
  const f = (id, name, mimeType = MIME.DOC) => ({ id, name, mimeType });
  const region = (name) => b.table([[b.cell('section-metadata'), b.cell('')], [b.cell('region'), b.cell(name)]]);
  const template = (id, more) => b.doc(id, 'adventure', [
    b.kvTable('template-metadata', [['layout', 'adventure']]),
    region('breadcrumb'), b.table([[b.cell('breadcrumb')]]),
    region('more'), b.table([[b.cell('title (2)')], [b.cell(more)]]), b.table([[b.cell('list-pages (related)'), b.cell('')], [b.cell('limit'), b.cell('4')]]),
  ]);
  const files = {
    R: [f('CONF', 'conf', MIME.FOLDER), f('CONTENT', 'content', MIME.FOLDER)],
    CONF: [f('CFG', 'site.config', MIME.SHEET), f('LAYOUTS', 'layouts', MIME.FOLDER), f('TPLS', 'templates', MIME.FOLDER)],
    LAYOUTS: [f('L', 'adventure', MIME.SHEET)],
    TPLS: [f('T_EN', 'adventure'), f('PT', 'pt-BR', MIME.FOLDER)],
    PT: [f('T_PT', 'adventure')],
    CONTENT: [f('PAGES', 'pages', MIME.FOLDER), f('FRAGS', 'fragments', MIME.FOLDER)],
    PAGES: [f('EN', 'en', MIME.FOLDER), f('PTP', 'pt-BR', MIME.FOLDER)],
    EN: [f('H_EN', 'index'), f('P_EN', 'trip')],
    PTP: [f('H_PT', 'index'), f('P_PT', 'trip')],
    FRAGS: [f('HEADER', 'header'), f('FOOTER', 'footer')],
  };
  const page = (id, title) => b.doc(id, 'trip', [region('main'), b.h1(title), b.p('Text')]);
  const docs = {
    T_EN: template('T_EN', 'You may also like'), T_PT: template('T_PT', 'Veja também'),
    P_EN: page('P_EN', 'Trip'), P_PT: page('P_PT', 'Viagem'), H_EN: page('H_EN', 'Home'), H_PT: page('H_PT', 'Início'),
    HEADER: b.doc('HEADER', 'header', [b.p('Senda')]), FOOTER: b.doc('FOOTER', 'footer', [b.p('©')]),
  };
  const sheets = {
    CFG: { site: [['key', 'value'], ['name', 'S'], ['language', 'en'], ['languages', 'pt-BR'], ['default_template', 'adventure'], ['header', 'header'], ['footer', 'footer'], ['theme', 'senda']], 'theme-options': [['key', 'value'], ['header', 'sticky']] },
    L: { layout: [['region', 'order', 'tag'], ['breadcrumb', '1', 'div'], ['main', '2', 'main'], ['more', '3', 'section']] },
  };
  const drive = createFakeDrive({ files, docs, sheets });
  const report = await createMigration({ drive }).migrate('R');
  assert.deepStrictEqual(report.fragments.filter((p) => p.includes('adventure')).sort(), ['en/adventure-more', 'pt-br/adventure-more']);
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: 'R' }), images: { enabled: false } });
  assert.deepStrictEqual(out.report.warnings.filter((w) => !['missing_description', 'unknown_site_setting', 'empty_list_pages'].includes(w.code)), []);
  const en = out.files.find((x) => x.path === '/en/trip/index.html').content;
  assert.match(en, /<body class="template-adventure">/);
  assert.match(en, /<header class="fragment fragment--sticky[^"]*fragment-header(?: fragment--width-[a-z]+)?"/);
  const tpl = (await drive.listFolder((await drive.listFolder('CONF')).find((x) => x.name === 'templates').id)).find((x) => x.name === 'adventure' && x.mimeType === MIME.SHEET);
  const rows = (await drive.getSheet(tpl.id)).structure.slice(1).map((r) => r.slice(0, 3));
  assert.deepStrictEqual(rows.filter((r) => r[2]), [['adventure-breadcrumb', 'breadcrumb', 'breadcrumb-area'], ['adventure-more', 'fragment', 'more']], 'locked rows in their containers');
  assert.match(en, /<main class="container container-main(?: container--width-[a-z]+)?">[\s\S]*<h1>Trip<\/h1>/);
  assert.match(en, /container-more(?: container--width-[a-z]+)?">[\s\S]*fragment-adventure-more[\s\S]*You may also like/);
  assert.match(out.files.find((x) => x.path === '/pt-br/trip/index.html').content, /container-more(?: container--width-[a-z]+)?">[\s\S]*Veja também/);
});

test('migrate: a page\'s author, shown by page-author in its template, becomes the person\'s fragment in the page, in the page\'s language', async () => {
  const b = require('../fixtures/docs-builder');
  const { MIME } = require('./drive-client');
  const f = (id, name, mimeType = MIME.DOC) => ({ id, name, mimeType });
  const region = (name) => b.table([[b.cell('section-metadata'), b.cell('')], [b.cell('region'), b.cell(name)]]);
  const files = {
    R: [f('CONF', 'conf', MIME.FOLDER), f('CONTENT', 'content', MIME.FOLDER)],
    CONF: [f('CFG', 'site.config', MIME.SHEET), f('TPLS', 'templates', MIME.FOLDER), f('LAYOUTS', 'layouts', MIME.FOLDER)],
    LAYOUTS: [f('L', 'article', MIME.SHEET)],
    TPLS: [f('T', 'article')],
    CONTENT: [f('PAGES', 'pages', MIME.FOLDER), f('FRAGS', 'fragments', MIME.FOLDER)],
    PAGES: [f('EN', 'en', MIME.FOLDER), f('PTP', 'pt-BR', MIME.FOLDER)],
    EN: [f('H_EN', 'index'), f('P_EN', 'story')],
    PTP: [f('H_PT', 'index'), f('P_PT', 'story')],
    FRAGS: [f('ANA_xxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'ana-ruiz')],
  };
  const page = (id, title) => b.doc(id, 'story', [b.h1(title), b.p('Text'), b.kvTable('metadata', [['template', 'article'], ['author', 'Ana Ruiz']])]);
  const docs = {
    T: b.doc('T', 'article', [b.kvTable('template-metadata', [['layout', 'article']]), region('main'), region('more'), b.table([[b.cell('share')]]), b.table([[b.cell('page-author')]]), b.table([[b.cell('title (2)')], [b.cell('More')]])]),
    P_EN: page('P_EN', 'Story'), P_PT: page('P_PT', 'História'), H_EN: page('H_EN', 'Home'), H_PT: page('H_PT', 'Início'),
    ANA_xxxxxxxxxxxxxxxxxxxxxxxxxxxx: b.doc('ANA_xxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'ana-ruiz', [b.p('Ana Ruiz, guide')]),
  };
  const sheets = { CFG: { site: [['key', 'value'], ['name', 'S'], ['domain', 'https://s.example'], ['language', 'en'], ['languages', 'pt-BR']] }, L: { layout: [['region', 'order', 'tag'], ['main', '1', 'main'], ['more', '2', 'section']] } };
  const drive = createFakeDrive({ files, docs, sheets });
  await createMigration({ drive }).migrate('R');
  await createMigration({ drive }).migrate('R');
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: 'R' }), images: { enabled: false } });
  assert.deepStrictEqual(out.report.warnings.filter((w) => !['missing_description', 'unknown_site_setting'].includes(w.code)), []);
  const en = out.files.find((x) => x.path === '/en/story/index.html').content;
  assert.match(en, /container-main(?: container--width-[a-z]+)?">[\s\S]*<h1>Story<\/h1><p>Text<\/p>[\s\S]*Ana Ruiz, guide[\s\S]*container-more(?: container--width-[a-z]+)?">[\s\S]*fragment-article-more[\s\S]*More/, 'right after the article, where page-author opened its region');
  assert.strictEqual((en.match(/Ana Ruiz, guide/g) || []).length, 1, 'placed once, also when migrated again');
  assert.match(out.files.find((x) => x.path === '/pt-br/story/index.html').content, /Ana Ruiz, guide/);
});

test('migrate: a page titled by a title (1) component gets that text as its Heading 1, not a second one', async () => {
  const b = require('../fixtures/docs-builder');
  const { MIME } = require('./drive-client');
  const f = (id, name, mimeType = MIME.DOC) => ({ id, name, mimeType });
  const files = { R: [f('CONF', 'conf', MIME.FOLDER), f('CONTENT', 'content', MIME.FOLDER)], CONF: [f('CFG', 'site.config', MIME.SHEET)], CONTENT: [f('PAGES', 'pages', MIME.FOLDER)], PAGES: [f('H', 'index'), f('P', 'trip')] };
  const docs = { H: b.doc('H', 'index', [b.h1('Home')]), P: b.doc('P', 'trip', [b.table([[b.cell('title (1, underline)')], [b.cell('Coastal Cycling')]]), b.p('Text'), b.kvTable('metadata', [['title', 'Coastal Cycling']])]) };
  const drive = createFakeDrive({ files, docs, sheets: { CFG: { site: [['key', 'value'], ['name', 'S']] } } });
  await createMigration({ drive }).migrate('R');
  const html = (await build({ store: createDriveStore({ drive: drive, rootFolderId: 'R' }), images: { enabled: false } })).files.find((x) => x.path === '/trip/index.html').content;
  assert.strictEqual((html.match(/<h1/g) || []).length, 1);
  assert.match(html, /<title>Coastal Cycling · S<\/title>/);
});

test('migrate: the page image a template showed (page-image) becomes an image component in that container, from the image in the page\'s metadata', async () => {
  const b = require('../fixtures/docs-builder');
  const { MIME } = require('./drive-client');
  const f = (id, name, mimeType = MIME.DOC) => ({ id, name, mimeType });
  const region = (name) => b.table([[b.cell('section-metadata'), b.cell('')], [b.cell('region'), b.cell(name)]]);
  const ASSET = 'ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx';
  const files = {
    R: [f('CONF', 'conf', MIME.FOLDER), f('CONTENT', 'content', MIME.FOLDER)],
    CONF: [f('CFG', 'site.config', MIME.SHEET), f('TPLS', 'templates', MIME.FOLDER), f('LAYOUTS', 'layouts', MIME.FOLDER)],
    LAYOUTS: [f('L', 'article', MIME.SHEET)],
    TPLS: [f('T', 'article')],
    CONTENT: [f('PAGES', 'pages', MIME.FOLDER), f('ASSETS', 'assets', MIME.FOLDER)],
    PAGES: [f('H', 'index'), f('P1', 'pasted'), f('P2', 'linked')],
    ASSETS: [{ id: ASSET, name: 'ski.jpg', mimeType: 'image/jpeg', md5Checksum: 'm' }],
  };
  b.resetImages();
  const page = (id, title, image) => b.doc(id, title, [region('main'), b.h1(title), b.p('Text'), b.table([[b.cell('metadata'), b.cell('')], [b.cell('description'), b.cell('About it')], [b.cell('image'), b.cell(image)], [b.cell('template'), b.cell('article')]])]);
  const docs = {
    T: b.doc('T', 'article', [b.kvTable('template-metadata', [['layout', 'article']]), region('hero'), b.table([[b.cell('page-image')]])]),
    P1: page('P1', 'Pasted', b.p([b.img('https://lh3.googleusercontent.com/pasted', 'A lake')])),
    P2: page('P2', 'Linked', b.p([b.t('ski', { link: `https://drive.google.com/open?id=${ASSET}` })])),
    H: b.doc('H', 'index', [region('main'), b.h1('Home'), b.table([[b.cell('metadata'), b.cell('')], [b.cell('description'), b.cell('Home')]])]),
  };
  const sheets = { CFG: { site: [['key', 'value'], ['name', 'S']] }, L: { layout: [['region', 'order', 'tag'], ['hero', '1', 'section'], ['main', '2', 'main']] } };
  const drive = createFakeDrive({ files, docs, sheets, bytes: { [ASSET]: Buffer.from('jpg') } });
  await createMigration({ drive }).migrate('R');
  await createMigration({ drive }).migrate('R');
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: 'R' }), images: { enabled: false } });
  assert.deepStrictEqual(out.report.warnings.filter((w) => !['unknown_site_setting'].includes(w.code)), []);
  const pasted = out.files.find((x) => x.path === '/pasted/index.html').content;
  assert.match(pasted, /container-hero-area(?: container--width-[a-z]+)?">[\s\S]*class="image[\s\S]*src="https:\/\/lh3.googleusercontent.com\/pasted"[\s\S]*container-main(?: container--width-[a-z]+)?">[\s\S]*<h1>Pasted<\/h1>/);
  assert.strictEqual((pasted.match(/googleusercontent.com\/pasted/g) || []).length, 2, 'the image and the share image');
  assert.match(pasted, /<meta name="description" content="About it">/);
  assert.match(out.files.find((x) => x.path === '/linked/index.html').content, /container-hero-area(?: container--width-[a-z]+)?">[\s\S]*class="image[\s\S]*<img[^>]*cms-ref:ASSET_SKI/);
});

test('migrate: a pasted image\'s address, which expires, never becomes og_image; a lasting one does, and a rerun drops one left by an older migration', async () => {
  const b = require('../fixtures/docs-builder');
  const { MIME } = require('./drive-client');
  const f = (id, name, mimeType = MIME.DOC) => ({ id, name, mimeType });
  const files = { R: [f('CONF', 'conf', MIME.FOLDER), f('CONTENT', 'content', MIME.FOLDER)], CONF: [f('CFG', 'site.config', MIME.SHEET)], CONTENT: [f('PAGES', 'pages', MIME.FOLDER)], PAGES: [f('P1', 'pasted'), f('P2', 'lasting')] };
  b.resetImages();
  const page = (id, image) => b.doc(id, id, [b.h1(id), b.p('Text'), b.table([[b.cell('metadata'), b.cell('')], [b.cell('image'), b.cell(image)]])]);
  const docs = { P1: page('P1', b.p([b.img('https://docs.google.com/docs-images-rt/ABC', 'x')])), P2: page('P2', 'https://example.com/share.jpg') };
  const drive = createFakeDrive({ files, docs, sheets: { CFG: { site: [['key', 'value'], ['name', 'S']] } } });
  await createMigration({ drive }).migrate('R');
  const settings = async (name) => {
    const folder = (await drive.listFolder((await drive.listFolder('CONTENT')).find((x) => x.name === 'page-settings').id)).find((x) => x.name === name);
    return (await drive.getSheet(folder.id)).properties;
  };
  assert.ok(!(await settings('pasted')).some(([key]) => key === 'og_image'));
  assert.deepStrictEqual((await settings('lasting')).find(([key]) => key === 'og_image'), ['og_image', 'https://example.com/share.jpg']);
  const pasted = (await drive.listFolder((await drive.listFolder('CONTENT')).find((x) => x.name === 'page-settings').id)).find((x) => x.name === 'pasted');
  await drive.setSheetTabs(pasted.id, { properties: [['key', 'value'], ['og_image', 'https://docs.google.com/docs-images-rt/OLD'], ['doc_id', 'P1']] });
  await createMigration({ drive }).migrate('R');
  assert.ok(!(await settings('pasted')).some(([key]) => key === 'og_image'));
});

test('migrate: run again over pages it converted, it adds no marker (a page that starts with another container keeps one main)', async () => {
  const b = require('../fixtures/docs-builder');
  const { MIME } = require('./drive-client');
  const f = (id, name, mimeType = MIME.DOC) => ({ id, name, mimeType });
  const region = (name) => b.table([[b.cell('section-metadata'), b.cell('')], [b.cell('region'), b.cell(name)]]);
  const files = { R: [f('CONF', 'conf', MIME.FOLDER), f('CONTENT', 'content', MIME.FOLDER)], CONF: [f('CFG', 'site.config', MIME.SHEET)], CONTENT: [f('PAGES', 'pages', MIME.FOLDER)], PAGES: [f('H', 'index'), f('P', 'trip')] };
  const docs = { H: b.doc('H', 'index', [region('main'), b.h1('Home')]), P: b.doc('P', 'trip', [region('hero'), b.table([[b.cell('hero')], [b.cell('Big')]]), region('main'), b.h1('Trip'), b.p('Text')]) };
  const drive = createFakeDrive({ files, docs, sheets: { CFG: { site: [['key', 'value'], ['name', 'S']] } } });
  await createMigration({ drive }).migrate('R');
  await createMigration({ drive }).migrate('R');
  const out = await build({ store: createDriveStore({ drive: drive, rootFolderId: 'R' }), images: { enabled: false } });
  assert.deepStrictEqual(out.report.warnings.filter((w) => !['missing_description', 'unknown_site_setting'].includes(w.code)), []);
});
