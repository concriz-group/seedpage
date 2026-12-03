'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { createFakeDrive } = require('./drive-client');
const { loadSite, pageInfo, siteInfo } = require('./author-read');
const { createAuthorWrites, exampleValue, cellValue } = require('./author-write');
const { loadTheme } = require('./themes');
const fake = require('../fixtures/site-fake');
const b = require('../fixtures/docs-builder');

/** The demo site on a fake Drive of its own, which the test may change. */
function writable(overrides = {}) {
  const copy = (value) => structuredClone(value);
  const drive = createFakeDrive({ files: copy(fake.files), docs: { ...copy(fake.docs), ...overrides.docs }, sheets: { ...copy(fake.sheets), ...overrides.sheets }, bytes: fake.bytes });
  let n = 0;
  const writes = createAuthorWrites({ drive, newId: () => `id${(n += 1)}` });
  const site = () => loadSite({ store: createDriveStore({ drive, rootFolderId: fake.ID.ROOT }), loadTheme }).then((s) => ({ ...s, drive }));
  return { drive, writes, site };
}

// the demo site with other languages from the start (Settings will not add a site's first one)
const withLanguages = (others) => writable({ sheets: { [fake.ID.SETTINGS]: { ...fake.sheets[fake.ID.SETTINGS], site: [...fake.sheets[fake.ID.SETTINGS].site, ['other_languages', others]] } } });

const PRODUCT = '/produtos/racao-premium/';
const types = (list) => list.map((n) => (n.children ? [n.type, types(n.children)] : n.id || n.type));

test('author: reads the site and a page by container', async () => {
  const { site } = writable();
  const s = await site();
  const info = await siteInfo(s);
  assert.strictEqual(info.name, 'Agrocatanho');
  assert.strictEqual(info.storage, 'drive', 'where the site is kept, for the texts that name it');
  assert.deepStrictEqual(info.templates.map((t) => [t.name, t.editable]), [['home', ['main']], ['page', ['main']], ['product', ['main', 'aside']]]);
  assert.deepStrictEqual(info.pages.map((p) => [p.address, p.title, p.template]), [
    ['/', 'Agrocatanho', 'home'],
    ['/contato/', 'Contato', 'page'],
    ['/produtos/', 'Produtos', 'page'],
    [PRODUCT, 'Ração Premium 15kg', 'product'],
  ]);
  const product = info.pages.find((p) => p.address === PRODUCT);
  assert.deepStrictEqual([product.local, product.description], [PRODUCT, 'Ração super premium para cães adultos.'], 'what a teaser linking to it shows');
  assert.strictEqual(product.image, 'https://lh3.googleusercontent.com/hero-racao', 'its first image');
  assert.ok(info.components.some((c) => c.name === 'teaser'));
  assert.deepStrictEqual(info.breakpoints.map((bp) => bp.name), ['base', 'sm', 'md', 'lg', 'xl', 'xxl']);
  const page = await pageInfo(s, PRODUCT);
  assert.deepStrictEqual(Object.keys(page.containers), ['main', 'aside']);
  assert.deepStrictEqual(types(page.containers.main), ['kix.hero', 'text']);
  assert.strictEqual(page.template.name, 'product');
  assert.strictEqual(page.properties.description, 'Ração super premium para cães adultos.');
  assert.match(page.page.docUrl, /docs\.google\.com\/document\/d\/DEMO_pages_produtos_racao-premium\/edit/);
  await assert.rejects(pageInfo(s, '/nope/'), { code: 'not_found' });
});

test('author: an image without description is among the page\'s warnings', async () => {
  const { marker, ID } = fake;
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.p([b.img('https://lh3.googleusercontent.com/loja', '')])]) };
  const { site } = writable({ docs });
  const page = await pageInfo(await site(), '/contato/');
  assert.deepStrictEqual(page.warnings, [{ code: 'missing_alt', image: 'https://lh3.googleusercontent.com/loja' }]);
});

test('author: a component inserted at a position of a container, with its example, named; unnamed tables get names', async () => {
  const { writes, site } = writable();
  const { id } = await writes.insert(await site(), PRODUCT, { container: 'main', index: 1, type: 'cta', variants: ['green'] });
  const page = await pageInfo(await site(), PRODUCT);
  assert.deepStrictEqual(types(page.containers.main), ['kix.hero', id, 'text']);
  const cta = page.containers.main[1];
  assert.deepStrictEqual([cta.type, cta.variants], ['cta', ['green']]);
  assert.ok(cta.rows.length > 0);
  assert.ok(page.containers.aside[0].id, 'the fragment table in aside got a name');
  await assert.rejects(writes.insert(await site(), PRODUCT, { container: 'aside', type: 'hero' }), { code: 'not_allowed' });
  await assert.rejects(writes.insert(await site(), PRODUCT, { container: 'main', type: 'banner' }), { code: 'unknown_component' });
  await assert.rejects(writes.insert(await site(), PRODUCT, { container: 'nowhere', type: 'cta' }), { code: 'not_found' });
});

test('author: a page\'s unnamed tables and the text between them are named on demand, the text kept as it was', async () => {
  const { writes, site } = writable();
  const before = await pageInfo(await site(), '/');
  const texts = (page) => Object.values(page.containers).flat().filter((n) => n.type === 'text');
  assert.ok(texts(before).length > 0 && texts(before).every((n) => !n.id));
  assert.strictEqual(before.unnamed, 2 + texts(before).length);
  await writes.identify(await site(), '/');
  const after = await pageInfo(await site(), '/');
  assert.strictEqual(after.unnamed, 0);
  assert.ok(texts(after).every((n) => n.id), 'each text block has its identity, so it can be laid out');
  assert.deepStrictEqual(texts(after).map((n) => n.html), texts(before).map((n) => n.html));
  await writes.layout(await site(), '/', texts(after)[0].id, { spans: { md: 6 } });
  assert.deepStrictEqual((await pageInfo(await site(), '/')).layout[texts(after)[0].id], { spans: { md: 6 }, hidden: [] });
});

test('author: a component rewritten with new rows and variations, moved, then removed', async () => {
  const { writes, site } = writable();
  await writes.update(await site(), PRODUCT, 'kix.hero', { rows: [['Big title', 'Subtitle'], ['', 'More']], variants: ['light'] });
  let page = await pageInfo(await site(), PRODUCT);
  const hero = page.containers.main[0];
  assert.deepStrictEqual([hero.id, hero.variants, hero.rows.map((r) => r.map((c) => c.text ?? ''))], ['kix.hero', ['light'], [['Big title', 'Subtitle'], ['', 'More']]]);
  // the empty fields a dialog sends after the table's last column write nothing; a filled one gets its column
  await writes.update(await site(), PRODUCT, 'kix.hero', { rows: [['a', 'b', 'c']] });
  assert.deepStrictEqual((await pageInfo(await site(), PRODUCT)).containers.main[0].rows.map((r) => r.map((c) => c.text ?? '')), [['a', 'b', 'c']]);
  await writes.update(await site(), PRODUCT, 'kix.hero', { rows: [['Big title', 'Subtitle', [], { text: '', href: '' }], ['', 'More', [{ text: ' ' }]]], variants: ['light'] });
  assert.deepStrictEqual((await pageInfo(await site(), PRODUCT)).containers.main[0].rows.map((r) => r.map((c) => c.text ?? '')), [['Big title', 'Subtitle', ''], ['', 'More', '']]);
  await assert.rejects(writes.update(await site(), PRODUCT, 'nope', { rows: [] }), { code: 'not_found' });
  await writes.move(await site(), PRODUCT, 'kix.hero', { container: 'aside', index: 1 });
  page = await pageInfo(await site(), PRODUCT);
  assert.deepStrictEqual(page.containers.aside.map((n) => n.id || n.type).slice(1), ['kix.hero']);
  assert.deepStrictEqual(page.containers.aside[1].rows.map((r) => r.map((c) => c.text ?? '')), [['Big title', 'Subtitle', ''], ['', 'More', '']]);
  await writes.remove(await site(), PRODUCT, 'kix.hero');
  page = await pageInfo(await site(), PRODUCT);
  assert.ok(!Object.values(page.containers).flat().some((n) => n.id === 'kix.hero'));
  await assert.rejects(writes.remove(await site(), PRODUCT, 'kix.hero'), { code: 'not_found' });
  await assert.rejects(writes.move(await site(), PRODUCT, 'kix.hero', { container: 'main' }), { code: 'not_found' });
});

test('author: a component with an image moved keeps its image, written again from its address', async () => {
  const { writes, site } = writable();
  const before = (await pageInfo(await site(), PRODUCT)).containers.main[0].rows.flat().find((c) => c?.kind === 'image');
  await writes.move(await site(), PRODUCT, 'kix.hero', { container: 'main', index: 2 });
  const page = await pageInfo(await site(), PRODUCT);
  assert.deepStrictEqual(types(page.containers.main), ['text', 'kix.hero']);
  const after = page.containers.main[1].rows.flat().find((c) => c?.kind === 'image');
  assert.strictEqual(after.src, before.src);
});

test('author: layout and properties go to the page settings, made with the Doc\'s ID when missing', async () => {
  const { writes, site, drive } = writable();
  await writes.layout(await site(), PRODUCT, 'kix.hero', { spans: { md: 6 }, hidden: ['base'] });
  let page = await pageInfo(await site(), PRODUCT);
  assert.deepStrictEqual(page.layout['kix.hero'], { spans: { md: 6 }, hidden: ['base'] });
  await writes.properties(await site(), PRODUCT, { description: 'New', tags: '' });
  page = await pageInfo(await site(), PRODUCT);
  assert.strictEqual(page.properties.description, 'New');
  assert.deepStrictEqual(page.properties.tags, []);
  assert.strictEqual(page.properties.docId, fake.ID.RACAO);
  const { id } = await writes.insert(await site(), '/contato/', { container: 'main', index: 0, type: 'separator' });
  await writes.layout(await site(), '/contato/', id, { spans: { lg: 4 } });
  page = await pageInfo(await site(), '/contato/');
  assert.deepStrictEqual(page.layout[id], { spans: { lg: 4 }, hidden: [] });
  assert.match(page.page.settingsUrl, /spreadsheets/);
  const settings = await drive.getSheet(page.page.settingsUrl.match(/d\/([^/]+)/)[1]);
  assert.deepStrictEqual(settings.properties, [['key', 'value'], ['doc_id', fake.ID.CONTATO]]);
  await assert.rejects(writes.layout(await site(), '/contato/', 'nope', {}), { code: 'not_found' });
});

test('author: a new page under another, with its template\'s markers and its title', async () => {
  const { writes, site } = writable();
  const { address } = await writes.createPage(await site(), { parent: '/produtos/', name: 'Ração Filhotes', template: 'product', title: 'Ração para filhotes' });
  assert.strictEqual(address, '/produtos/racao-filhotes/');
  const page = await pageInfo(await site(), address);
  assert.strictEqual(page.title, 'Ração para filhotes');
  assert.strictEqual(page.template.name, 'product');
  assert.deepStrictEqual(Object.keys(page.containers), ['main', 'aside']);
  assert.deepStrictEqual(page.warnings, []);
  const leaf = await writes.createPage(await site(), { parent: '/contato/', name: 'Mapa', template: 'page' });
  assert.strictEqual(leaf.address, '/contato/mapa/');
  await assert.rejects(writes.createPage(await site(), { parent: '/', name: '!!!', template: 'page' }), { code: 'invalid_name' });
  await assert.rejects(writes.createPage(await site(), { parent: '/', name: 'SeedPage', template: 'page' }), { code: 'invalid_name' }, 'the service answers at /seedpage/');
  assert.strictEqual((await writes.createPage(await site(), { parent: '/', name: 'Author', template: 'page' })).address, '/author/', 'the author interface has its own address');
  await assert.rejects(writes.createPage(await site(), { parent: '/', name: 'x', template: 'landing' }), { code: 'not_found' });
});

test('author: a missing page is made in its place, from the top; the pages under it are published again', async () => {
  const { drive, writes, site } = writable();
  await drive.createFile({ folder: fake.fileIdFor('pages'), path: ['loja', 'itens'], name: 'bolsa', kind: 'doc' });
  const before = await siteInfo(await site());
  assert.deepStrictEqual(before.missing, [{ address: '/loja/', language: 'pt-BR', like: null }, { address: '/loja/itens/', language: 'pt-BR', like: null }]);
  assert.deepStrictEqual(before.unplaced.map((p) => [p.address, p.missingParent]), [['/loja/itens/bolsa/', '/loja/']]);
  await assert.rejects(writes.createMissingPage(await site(), '/loja/itens/'), { code: 'missing_parent', parent: '/loja/' });
  await assert.rejects(writes.createMissingPage(await site(), '/contato/'), { code: 'exists' });
  await assert.rejects(writes.createMissingPage(await site(), '/nada/'), { code: 'not_found' });
  assert.deepStrictEqual(await writes.createMissingPage(await site(), '/loja/'), { address: '/loja/' });
  await writes.createMissingPage(await site(), '/loja/itens/');
  const after = await siteInfo(await site());
  assert.deepStrictEqual([after.missing, after.unplaced], [[], []]);
  assert.deepStrictEqual(after.pages.filter((p) => p.address.startsWith('/loja/')).map((p) => [p.address, p.path, p.title, p.template]).sort(), [
    ['/loja/', 'loja/index', 'loja', 'page'],
    ['/loja/itens/', 'loja/itens/index', 'itens', 'page'],
    ['/loja/itens/bolsa/', 'loja/itens/bolsa', 'bolsa', 'page'],
  ]);
});

test('author: the site settings read as written, and saved by key; an empty value goes back to the default', async () => {
  const { drive, writes, site } = writable();
  const before = await siteInfo(await site());
  assert.strictEqual(before.settings.values.name, 'Agrocatanho');
  assert.ok(before.settings.keys.includes('other_languages'));
  await writes.siteSettings(await site(), { name: 'Agro', domain: '' });
  const after = await siteInfo(await site());
  assert.deepStrictEqual([after.name, after.languages.map((l) => l.tag), after.settings.values.domain], ['Agro', ['pt-BR'], undefined]);
  await assert.rejects(writes.siteSettings(await site(), { colour: 'red' }), { code: 'invalid_setting', key: 'colour' });
  await assert.rejects(writes.siteSettings(await site(), { other_languages: 'en, xx-!!' }), { code: 'invalid_setting', key: 'other_languages' });
  await assert.rejects(writes.siteSettings(await site(), { container_mode: 'deep' }), { code: 'invalid_setting', key: 'container_mode' });
  const settingsId = fake.ID.SETTINGS;
  assert.ok((await drive.getSheet(settingsId)).site.some(([k, v]) => k === 'name' && v === 'Agro'));
});

test('author: a site with pages keeps its languages folders as they are: no first other language, nor taking the last away', async () => {
  const { writes, site } = writable();
  await assert.rejects(writes.siteSettings(await site(), { other_languages: 'en, es' }), { code: 'first_language' });
  await writes.siteSettings(await site(), { other_languages: 'pt-BR' });
  const several = withLanguages('en');
  await assert.rejects(several.writes.siteSettings(await several.site(), { other_languages: '' }), { code: 'last_language' });
  await several.writes.siteSettings(await several.site(), { other_languages: 'en, es', default_language: 'pt-BR' });
  assert.deepStrictEqual((await siteInfo(await several.site())).languages.map((l) => l.tag), ['pt-BR', 'en', 'es']);
});

test('author: in nested mode a new page closes its containers, and a page container comes with its closing marker', async () => {
  const sheets = { [fake.ID.SETTINGS]: { ...fake.sheets[fake.ID.SETTINGS], site: [...fake.sheets[fake.ID.SETTINGS].site, ['container_mode', 'nested']] } };
  const { writes, site } = writable({ sheets });
  const { address } = await writes.createPage(await site(), { parent: '/', name: 'Sobre', template: 'page' });
  const offered = (await siteInfo(await site())).components.find((c) => c.name === 'container');
  assert.strictEqual(offered.group, 'layout', 'the side bar offers containers among the layout components');
  let page = await pageInfo(await site(), address);
  assert.deepStrictEqual(page.warnings, []);
  const { id } = await writes.insert(await site(), address, { container: 'main', index: 1, type: 'container' });
  await writes.insert(await site(), address, { container: id, index: 0, type: 'separator' });
  page = await pageInfo(await site(), address);
  assert.deepStrictEqual(page.warnings, []);
  const kinds = (list) => list.map((n) => (n.children ? [n.type, kinds(n.children)] : n.type));
  assert.deepStrictEqual(kinds(page.containers.main), ['text', ['container', ['separator']]]);
});

test('author: removing a page container takes both its markers away and keeps what it held in its place', async () => {
  const sheets = { [fake.ID.SETTINGS]: { ...fake.sheets[fake.ID.SETTINGS], site: [...fake.sheets[fake.ID.SETTINGS].site, ['container_mode', 'nested']] } };
  const { writes, site } = writable({ sheets });
  const { address } = await writes.createPage(await site(), { parent: '/', name: 'Sobre', template: 'page' });
  const { id } = await writes.insert(await site(), address, { container: 'main', index: 1, type: 'container' });
  const inner = await writes.insert(await site(), address, { container: id, index: 0, type: 'container' });
  await writes.insert(await site(), address, { container: inner.id, index: 0, type: 'separator' });
  await writes.insert(await site(), address, { container: 'main', index: 2, type: 'separator' });
  await writes.remove(await site(), address, id);
  const page = await pageInfo(await site(), address);
  assert.deepStrictEqual(page.warnings, []);
  const kinds = (list) => list.map((n) => (n.children ? [n.type, kinds(n.children)] : n.type));
  assert.deepStrictEqual(kinds(page.containers.main), ['text', ['container', ['separator']], 'separator']);
  await writes.remove(await site(), address, page.containers.main[2].id);
  assert.deepStrictEqual(kinds((await pageInfo(await site(), address)).containers.main), ['text', ['container', ['separator']]], 'a component is removed alone');
});

test('author: a template\'s structure and layout written as the interface has them', async () => {
  const { writes, site } = writable();
  const s = await site();
  const nodes = [...s.context.templates.page.structure, { id: 'aside', type: 'container', editable: true }];
  await writes.saveStructure(s, 'page', nodes);
  await writes.templateLayout(await site(), 'page', 'aside', { spans: { md: 4 } });
  const t = (await site()).context.templates.page;
  assert.deepStrictEqual(t.structure.map((n) => n.id), ['header', 'crumbs', 'main', 'footer', 'aside']);
  assert.deepStrictEqual(t.layout.aside, { spans: { md: 4 }, hidden: [] });
  await assert.rejects(writes.saveStructure(s, 'nope', []), { code: 'not_found' });
  await assert.rejects(writes.templateLayout(await site(), 'page', 'nope', {}), { code: 'not_found' });
});

test('exampleValue and cellValue: examples and parsed cells as the values written into a table', () => {
  assert.deepStrictEqual(exampleValue({ link: 'Go', href: '/x/' }), { text: 'Go', href: '/x/' });
  assert.deepStrictEqual(exampleValue({ list: [{ link: 'A', href: '/a/' }, 'B'] }), [{ text: 'A', href: '/a/', bullet: true }, { text: 'B', bullet: true }]);
  assert.deepStrictEqual(exampleValue({ title: 'T', level: 1, text: 'x' }), [{ text: 'T', style: 'HEADING_1' }, { text: 'x' }]);
  assert.deepStrictEqual(exampleValue({ title: 'T' }), [{ text: 'T', bold: true }]);
  assert.strictEqual(exampleValue({ image: 'a.jpg' }), '');
  assert.strictEqual(exampleValue(3), '3');
  assert.strictEqual(cellValue(null), '');
  assert.deepStrictEqual(cellValue({ kind: 'link', text: 'Go', href: '/x/' }), { text: 'Go', href: '/x/' });
  assert.deepStrictEqual(cellValue({ kind: 'richtext', html: '<h2>A &amp; B</h2><ul><li><a href="/x/">X</a></li></ul><p><strong>Bold</strong></p>' }), [{ text: 'A & B', style: 'HEADING_2' }, { text: 'X', bullet: true, href: '/x/' }, { text: 'Bold', bold: true }]);
  assert.deepStrictEqual(cellValue({ kind: 'image', src: 'https://lh3/x' }), { image: 'https://lh3/x' });
  assert.strictEqual(cellValue({ kind: 'image', src: '' }), '');
});

test('author: the checker\'s fixes, applied only when chosen: a marker inserted before content, renamed, removed, added', async () => {
  const { checkPage } = require('./author-read');
  const docs = { [fake.ID.RACAO]: b.doc(fake.ID.RACAO, 'racao-premium', [b.p('Loose text'), fake.marker('main'), b.h1('Ração'), fake.marker('sidbar'), fake.marker('/main')]) };
  const { writes, site } = writable({ docs });
  let problems = await checkPage(await site(), PRODUCT);
  assert.deepStrictEqual(problems.map((p) => p.code), ['content_outside_container', 'unknown_container', 'closing_marker_in_simple_mode', 'missing_container_marker']);
  await writes.fix(await site(), PRODUCT, { ...problems[2].fixes[0], start: problems[2].start });
  problems = await checkPage(await site(), PRODUCT);
  await writes.fix(await site(), PRODUCT, { ...problems[1].fixes[0], start: problems[1].start });
  problems = await checkPage(await site(), PRODUCT);
  assert.deepStrictEqual(problems.map((p) => p.code), ['content_outside_container'], 'the closing marker gone, the unknown one renamed to aside');
  await writes.fix(await site(), PRODUCT, { ...problems[0].fixes[0], start: problems[0].start });
  problems = await checkPage(await site(), PRODUCT);
  for (const p of problems) if (p.fixes[0]) await writes.fix(await site(), PRODUCT, { ...p.fixes[0], start: p.start });
  const page = await pageInfo(await site(), PRODUCT);
  assert.deepStrictEqual(page.warnings.filter((w) => w.code !== 'missing_title'), []);
  assert.match(page.containers.main.map((n) => n.html || '').join(''), /Loose text/);
  await assert.rejects(writes.fix(await site(), PRODUCT, { kind: 'remove', start: 99999 }), { code: 'not_found' });
  await assert.rejects(writes.fix(await site(), PRODUCT, { kind: 'insert-marker-before', name: 'main', start: 99999 }), { code: 'not_found' });
  await assert.rejects(writes.fix(await site(), PRODUCT, { kind: 'explode' }), { code: 'unknown_fix' });
});

test('author: a page moved and renamed with its settings; copied with its own settings; deleted to the trash', async () => {
  const { writes, site } = writable();
  const moved = await writes.movePage(await site(), '/contato/', { parent: '/produtos/', name: 'Fale conosco' });
  assert.strictEqual(moved.address, '/produtos/fale-conosco/');
  const info = await siteInfo(await site());
  assert.ok(info.pages.some((p) => p.address === '/produtos/fale-conosco/' && p.title === 'Contato'));
  assert.ok(!info.pages.some((p) => p.address === '/contato/'));
  const product = await pageInfo(await site(), '/produtos/racao-premium/');
  const copy = await writes.copyPage(await site(), '/produtos/racao-premium/', { parent: '/', name: 'Ração (cópia)' });
  assert.strictEqual(copy.address, '/racao-copia/');
  const copied = await pageInfo(await site(), copy.address);
  assert.deepStrictEqual([copied.title, copied.template.name, copied.properties.description], [product.title, 'product', product.properties.description], 'its template and properties come along');
  assert.notStrictEqual(copied.page.fileId, product.page.fileId);
  await writes.deletePage(await site(), copy.address);
  assert.ok(!(await siteInfo(await site())).pages.some((p) => p.address === copy.address));
  await assert.rejects(writes.movePage(await site(), '/produtos/', { parent: '/', name: 'loja' }), { code: 'has_children' });
  await assert.rejects(writes.deletePage(await site(), '/'), { code: 'has_children' });
  await assert.rejects(writes.copyPage(await site(), '/produtos/fale-conosco/', { parent: '/produtos/', name: 'Ração Premium' }), { code: 'exists' });
  await assert.rejects(writes.movePage(await site(), '/produtos/fale-conosco/', { parent: '/', name: '!!!' }), { code: 'invalid_name' });
  await assert.rejects(writes.movePage(await site(), '/produtos/fale-conosco/', { parent: '/', name: 'seedpage' }), { code: 'invalid_name' });
});

test('author: a page made in another language at its place, a copy of it to translate, from the top', async () => {
  const { drive, writes, site } = withLanguages('en');
  const pages = fake.fileIdFor('pages');
  const sobre = await drive.createFile({ folder: pages, path: ['pt-br'], name: 'index', kind: 'doc' });
  await drive.createFile({ folder: pages, path: ['pt-br', 'loja'], name: 'index', kind: 'doc' });
  await drive.createFile({ folder: pages, path: ['pt-br', 'loja'], name: 'bolsa', kind: 'doc' });
  assert.ok(sobre.id);
  const before = await siteInfo(await site());
  assert.deepStrictEqual(before.untranslated, [], 'English has no home yet');
  await assert.rejects(writes.translatePage(await site(), '/pt-br/loja/', 'en'), { code: 'missing_parent', parent: '/en/' });
  assert.deepStrictEqual(await writes.translatePage(await site(), '/pt-br/', 'en'), { address: '/en/' });
  assert.deepStrictEqual((await siteInfo(await site())).untranslated.map((u) => [u.address, u.from]), [['/en/loja/', '/pt-br/loja/'], ['/en/loja/bolsa/', '/pt-br/loja/bolsa/']]);
  await assert.rejects(writes.translatePage(await site(), '/pt-br/loja/bolsa/', 'en'), { code: 'missing_parent', parent: '/en/loja/' });
  assert.deepStrictEqual(await writes.translatePage(await site(), '/pt-br/loja/', 'en'), { address: '/en/loja/' });
  assert.deepStrictEqual(await writes.translatePage(await site(), '/pt-br/loja/bolsa/', 'en'), { address: '/en/loja/bolsa/' });
  const after = await siteInfo(await site());
  assert.deepStrictEqual([after.untranslated, after.missing], [[], []]);
  assert.deepStrictEqual(after.pages.filter((p) => p.language === 'en').map((p) => [p.address, p.path]).sort(), [['/en/', 'en/index'], ['/en/loja/', 'en/loja/index'], ['/en/loja/bolsa/', 'en/loja/bolsa']]);
  await assert.rejects(writes.translatePage(await site(), '/pt-br/loja/', 'en'), { code: 'exists' });
  await assert.rejects(writes.translatePage(await site(), '/pt-br/loja/', 'pt-BR'), { code: 'not_found' });
  await assert.rejects(writes.translatePage(await site(), '/pt-br/loja/', 'fr'), { code: 'not_found' });
});

test('author: asset folders made where the author is, files uploaded into them; names checked, size limited', async () => {
  const { writes, site } = writable();
  assert.deepStrictEqual(await writes.createAssetFolder(await site(), { parent: '', name: 'Produtos' }), { path: 'produtos' });
  assert.deepStrictEqual(await writes.createAssetFolder(await site(), { parent: 'produtos', name: 'Rações' }), { path: 'produtos/racoes' });
  const s = await site();
  assert.deepStrictEqual(s.siteMap.assetFolders.map((f) => f.path), ['produtos', 'produtos/racoes']);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64');
  const up = await writes.uploadAsset(s, { folder: 'produtos/racoes', name: 'saco.png', mimeType: 'image/png', data: png });
  assert.strictEqual(up.path, 'produtos/racoes/saco');
  assert.ok((await site()).siteMap.assets['produtos/racoes/saco']);
  await assert.rejects(writes.uploadAsset(await site(), { folder: 'produtos/racoes', name: 'saco.png', mimeType: 'image/png', data: png }), { code: 'exists' });
  await assert.rejects(writes.uploadAsset(await site(), { folder: 'nope', name: 'x.png', mimeType: 'image/png', data: png }), { code: 'not_found' });
  await assert.rejects(writes.uploadAsset(await site(), { folder: '', name: '../x.png', mimeType: 'image/png', data: png }), { code: 'invalid_name' });
  await assert.rejects(writes.createAssetFolder(await site(), { parent: '', name: 'Produtos' }), { code: 'exists' });
  await assert.rejects(writes.uploadAsset(await site(), { folder: '', name: 'big.png', mimeType: 'image/png', data: Buffer.alloc(11 * 1024 * 1024).toString('base64') }), { code: 'too_large' });
});

test('author: a fragment is edited like a page of one container, its whole Doc; its layout goes to its own settings', async () => {
  const { writes, site } = writable();
  const FOOTER = 'fragment:footer';
  let info = await pageInfo(await site(), FOOTER);
  assert.deepStrictEqual(Object.keys(info.containers), ['fragment']);
  assert.strictEqual(info.template.structure[0].id, 'fragment');
  assert.strictEqual(info.page.fragment, 'footer');
  assert.strictEqual(info.title, 'footer', 'a fragment has no Heading 1: its name');
  assert.strictEqual((await siteInfo(await site())).fragmentFiles.footer, fake.ID.FRAG_FOOTER);
  assert.deepStrictEqual(info.warnings, []);
  const before = info.containers.fragment.length;
  const first = await writes.insert(await site(), FOOTER, { container: 'fragment', index: 0, type: 'separator' });
  const last = await writes.insert(await site(), FOOTER, { container: 'fragment', index: 99, type: 'separator' });
  info = await pageInfo(await site(), FOOTER);
  const ids = info.containers.fragment.map((n) => n.id);
  assert.strictEqual(ids.length, before + 2);
  assert.strictEqual(ids[0], first.id, 'at the start of the Doc');
  assert.strictEqual(ids[ids.length - 1], last.id);
  await writes.layout(await site(), FOOTER, first.id, { spans: { md: 6 } });
  info = await pageInfo(await site(), FOOTER);
  assert.deepStrictEqual(info.layout[first.id], { spans: { md: 6 }, hidden: [] });
  assert.match(info.page.settingsUrl, /spreadsheets/);
  await writes.remove(await site(), FOOTER, last.id);
  assert.strictEqual((await pageInfo(await site(), FOOTER)).containers.fragment.length, before + 1);
  await assert.rejects(writes.properties(await site(), FOOTER, { description: 'x' }), { code: 'not_allowed' });
  await assert.rejects(writes.deletePage(await site(), FOOTER), { code: 'not_allowed' });
  await assert.rejects(pageInfo(await site(), 'fragment:nope'), { code: 'not_found' });
});

test('author: a tag at a time into content/tags, made when missing; the others kept as the Sheet has them, not as last read', async () => {
  const { writes, site } = writable();
  assert.deepStrictEqual((await siteInfo(await site())).tags, []);
  const stale = await site();
  await writes.saveTag(stale, { tag: { key: 'racao', title: 'Food' }, created: true });
  await writes.saveTag(await site(), { tag: { key: 'Ração / Cães', title: 'Dogs', titles: { 'pt-BR': 'Cães' } }, created: true });
  let info = await siteInfo(await site());
  assert.deepStrictEqual(info.tags.map((t) => [t.key, t.title, t.titles]), [['racao', 'Food', {}], ['racao/caes', 'Dogs', { 'pt-BR': 'Cães' }]]);
  assert.match(info.tagsUrl, /spreadsheets/);
  await writes.saveTag(await site(), { tag: { key: 'racao', title: 'Ração' } });
  await assert.rejects(writes.saveTag(await site(), { tag: { key: 'racao' }, created: true }), { code: 'exists' });
  await assert.rejects(writes.saveTag(await site(), { tag: { key: '  ' } }), { code: 'invalid_tag' });
  await writes.saveTag(await site(), { tag: { key: 'gatos', title: 'Cats' }, created: true });
  await writes.deleteTag(await site(), { key: 'racao' });
  info = await siteInfo(await site());
  assert.deepStrictEqual(info.tags.map((t) => t.key), ['gatos'], 'a tag goes with the ones under it');
  await assert.rejects(writes.deleteTag(await site(), { key: 'racao' }), { code: 'not_found' });
});

test('author: fragments organized in folders: a folder, an empty fragment in it, and a fragment to the trash', async () => {
  const { writes, site } = writable();
  assert.deepStrictEqual((await writes.createFragmentFolder(await site(), { name: 'Promoções' })).path, 'promocoes');
  await assert.rejects(writes.createFragmentFolder(await site(), { name: 'promocoes' }), { code: 'exists' });
  const { key } = await writes.createFragment(await site(), { folder: 'promocoes', name: 'Verão 2026' });
  assert.strictEqual(key, 'promocoes/verao-2026');
  let info = await siteInfo(await site());
  assert.ok(info.fragments.includes('promocoes/verao-2026'));
  assert.deepStrictEqual(info.fragmentFolders.map((f) => f.path), ['promocoes']);
  assert.deepStrictEqual(Object.keys((await pageInfo(await site(), `fragment:${key}`)).containers), ['fragment'], 'opens in its editor');
  await assert.rejects(writes.createFragment(await site(), { folder: 'promocoes', name: 'verao 2026' }), { code: 'exists' });
  await assert.rejects(writes.createFragment(await site(), { folder: 'nope', name: 'x' }), { code: 'not_found' });
  await writes.createFragment(await site(), { name: 'Aviso' });
  await writes.deleteFragment(await site(), { key: 'aviso' });
  info = await siteInfo(await site());
  assert.ok(!info.fragments.includes('aviso'));
  await assert.rejects(writes.deleteFragment(await site(), { key: 'aviso' }), { code: 'not_found' });
});

test('author: the catalog offers the theme\'s variants of a component too', async () => {
  const { drive } = writable();
  const withVariants = (name) => {
    const theme = loadTheme(name);
    return { ...theme, manifest: { ...theme.manifest, variants: { ...theme.manifest.variants, title: ['underline'] } } };
  };
  const s = await loadSite({ store: createDriveStore({ drive, rootFolderId: fake.ID.ROOT }), loadTheme: withVariants });
  const info = await siteInfo({ ...s, drive });
  assert.ok(info.components.find((c) => c.name === 'title').variants.includes('underline'));
});

test('author: a page translated links its fragments in the new language, when they are there', async () => {
  const { drive, writes, site } = withLanguages('en');
  const { insertTableRequests, fillRequests, tableOf } = require('./doc-edits');
  const { firstTab } = require('./doc-blocks');
  await writes.createFragmentFolder(await site(), { name: 'pt-br' });
  await writes.createFragmentFolder(await site(), { name: 'en' });
  await writes.createFragment(await site(), { folder: 'pt-br', name: 'rodape' });
  await writes.createFragment(await site(), { folder: 'pt-br', name: 'aviso' });
  await writes.createFragment(await site(), { folder: 'en', name: 'rodape' });
  const fileOf = async (key) => (await site()).siteMap.fragments[key].fileId;
  const home = await drive.createFile({ folder: fake.fileIdFor('pages'), path: ['pt-br'], name: 'index', kind: 'doc' });
  // two fragment components, each a link to a fragment's Doc, as the author interface writes them
  for (const [id, key, text] of [['f2', 'pt-br/aviso', 'Aviso'], ['f1', 'pt-br/rodape', 'Rodapé']]) {
    await drive.updateDoc(home.id, insertTableRequests({ index: 1, rows: 2, columns: 1, id }));
    const table = tableOf(firstTab(await drive.getDoc(home.id)), id);
    await drive.updateDoc(home.id, fillRequests(table, [['fragment'], [{ kind: 'link', text, href: `https://docs.google.com/document/d/${await fileOf(key)}/edit` }]]));
  }
  await writes.translatePage(await site(), '/pt-br/', 'en');
  const { parseDocBlocks } = require('./doc-blocks');
  const refsOf = async (address) => {
    const page = (await site()).context.languages.pages.find((p) => p.address === address);
    return Object.fromEntries(parseDocBlocks(await drive.getDoc(page.fileId)).blocks.filter((b) => b.type === 'fragment').map((b) => [b.id, b.ref]));
  };
  const en = await refsOf('/en/');
  assert.strictEqual(en.f1, await fileOf('en/rodape'), 'the English footer');
  assert.strictEqual(en.f2, await fileOf('pt-br/aviso'), 'no English notice yet: the one it had');
  assert.strictEqual((await refsOf('/pt-br/')).f1, await fileOf('pt-br/rodape'), 'the page it came from is untouched');
});

test('author: a policy written into conf/policies, made when missing; its components checked', async () => {
  const { writes, site } = writable();
  await writes.savePolicy(await site(), { name: 'Cards Only', allowed: ['teaser', 'Hero'] });
  assert.deepStrictEqual((await site()).context.policies['cards-only'], ['teaser', 'hero']);
  await writes.savePolicy(await site(), { name: 'sidebar', allowed: ['text'] });
  assert.deepStrictEqual((await site()).context.policies.sidebar, ['text'], 'changed in place');
  assert.deepStrictEqual(Object.keys((await site()).context.policies).sort(), ['cards-only', 'sidebar']);
  await assert.rejects(writes.savePolicy(await site(), { name: 'x', allowed: ['nope'] }), { code: 'unknown_component' });
  await assert.rejects(writes.savePolicy(await site(), { name: 'x', allowed: [] }), { code: 'invalid_setting' });
  await assert.rejects(writes.savePolicy(await site(), { name: '!!', allowed: ['text'] }), { code: 'invalid_name' });

  const empty = writable();
  await empty.drive.trashFile(fake.ID.POLICIES);
  assert.ok(!(await empty.site()).siteMap.policies);
  await empty.writes.savePolicy(await empty.site(), { name: 'only-text', allowed: ['text'] });
  assert.deepStrictEqual((await empty.site()).context.policies['only-text'], ['text'], 'the Sheet made when the site had none');
});

test('author: a page whose pages were all deleted is deleted too', async () => {
  const { writes, site } = writable();
  await writes.deletePage(await site(), PRODUCT);
  await writes.deletePage(await site(), '/produtos/');
  assert.ok(!(await siteInfo(await site())).pages.some((p) => p.address.startsWith('/produtos/')));
});

test('author: an asset deleted goes to the trash and leaves the site', async () => {
  const { writes, site } = writable();
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64');
  const up = await writes.uploadAsset(await site(), { folder: '', name: 'old.png', mimeType: 'image/png', data: png });
  await writes.deleteAsset(await site(), { path: up.path });
  assert.ok(!(await site()).siteMap.assets[up.path]);
  await assert.rejects(writes.deleteAsset(await site(), { path: up.path }), { code: 'not_found' });
});

test('author: a fragment translated is a copy in the folder of the other language, made when missing', async () => {
  const { writes, site } = withLanguages('en, es');
  await writes.createFragmentFolder(await site(), { name: 'pt-br' });
  await writes.createFragment(await site(), { folder: 'pt-br', name: 'rodape' });
  assert.deepStrictEqual(await writes.translatePage(await site(), 'fragment:pt-br/rodape', 'es'), { address: 'fragment:es/rodape' });
  const s = await site();
  assert.ok(s.siteMap.fragments['es/rodape']);
  assert.notStrictEqual(s.siteMap.fragments['es/rodape'].fileId, s.siteMap.fragments['pt-br/rodape'].fileId);
  await assert.rejects(writes.translatePage(await site(), 'fragment:pt-br/rodape', 'es'), { code: 'exists' });
  await assert.rejects(writes.translatePage(await site(), 'fragment:pt-br/rodape', 'pt-BR'), { code: 'not_found' });
});
