'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFakeDrive } = require('./drive-client');
const { createDriveStore } = require('./drive-store');
const { createFilesStore } = require('./files-store');
const { starterFolder, writeFolder } = require('./files-site');
const { loadStarter } = require('./starter-files');
const { loadSite, siteInfo } = require('./author-read');
const { itemInfo, refusalOf } = require('./author-items');
const { build } = require('./pipeline');
const { loadTheme } = require('./themes');
const items = require('../fixtures/site-items');

const { ID } = items;

/** The demo with events on a fake Drive of its own, its operations and the site as read now. */
function writable() {
  const copy = (value) => structuredClone(value);
  const drive = createFakeDrive({ files: copy(items.site.files), docs: copy(items.site.docs), sheets: copy(items.site.sheets), bytes: items.site.bytes });
  const store = createDriveStore({ drive, rootFolderId: items.site.rootId });
  let n = 0;
  const writes = store.writes({ newId: () => `id${(n += 1)}` });
  const site = () => loadSite({ store, loadTheme });
  return { drive, store, writes, site };
}

test('author items: the site lists its models and items; detail pages stay out of the page tree', async () => {
  const info = await siteInfo(await writable().site());
  assert.deepStrictEqual(info.models.map((m) => [m.name, m.label, m.fields.length, m.channels[0].parent]), [['event', 'Evento', 8, 'eventos']]);
  assert.deepStrictEqual(info.models[0].fields[2], { name: 'start', type: 'datetime', label: 'Início', base: 'Starts', labels: { 'pt-br': 'Início' }, required: true, translated: false, options: [] });
  assert.deepStrictEqual(info.models[0].roles, { title: 'title', description: 'description', image: 'cover', date: 'start', tags: 'tags' });
  const byPath = Object.fromEntries(info.items.map((i) => [i.path, [i.model, i.folder, i.address]]));
  assert.deepStrictEqual(byPath, {
    'event/2026/old-gig': ['event', '2026', '/eventos/old-gig/'],
    'event/2027/blues-night': ['event', '2027', '/eventos/blues-night/'],
    'event/2027/draft': ['event', '2027', '/eventos/draft/'],
    'event/2027/jazz-festival': ['event', '2027', '/eventos/jazz-festival/'],
  });
  assert.ok(!info.pages.some((p) => p.address.startsWith('/eventos/') && p.address !== '/eventos/'));
  // each item by the value of its title field; one without, by its name
  assert.deepStrictEqual(info.items.map((i) => i.title).sort(), ['Festival de Jazz', 'Noite do Blues', 'Show Antigo', 'draft']);
});

test('author items: an item\'s values as the form shows them', async () => {
  const s = await writable().site();
  const info = await itemInfo(s, ID.JAZZ);
  assert.strictEqual(info.model, 'event');
  assert.strictEqual(info.folder, '2027');
  assert.strictEqual(info.address, '/eventos/jazz-festival/');
  assert.strictEqual(info.values.title, 'Festival de Jazz');
  assert.strictEqual(info.values.start, '2027-03-14 20:00');
  assert.strictEqual(info.values.price, 'barato');
  assert.deepStrictEqual(info.values.description, [{ text: 'Três noites com bandas da região.' }]);
  assert.strictEqual(info.values.cover.image, 'https://lh3.googleusercontent.com/palco');
  assert.deepStrictEqual(info.values.venue, 'Parque da Cidade');
  await assert.rejects(itemInfo(s, 'nope'), { code: 'not_found' });
});

test('author items: a new item in a group folder is a page at the next build', async () => {
  const { writes, site, store } = writable();
  const values = { title: 'Noite de Rock', start: '2027-06-01 21:00', price: '30', category: 'rock', description: [{ text: 'Guitarras.', style: 'HEADING_2' }, { text: 'Muito barulho.' }], cover: null, venue: '', tags: ['música'] };
  const { id, path: made } = await writes.createItem(await site(), { model: 'event', folder: '2027/Junho', name: 'Noite de Rock', values });
  assert.strictEqual(made, 'event/2027/junho/noite-de-rock');
  const info = await itemInfo(await site(), id);
  assert.strictEqual(info.values.price, '30');
  assert.deepStrictEqual(info.values.description, [{ text: 'Guitarras.', style: 'HEADING_2' }, { text: 'Muito barulho.' }]);
  assert.strictEqual(info.address, '/eventos/noite-de-rock/');
  const out = await build({ store, images: { enabled: false } });
  assert.match(out.files.find((f) => f.path === '/eventos/noite-de-rock/index.html').content, /<h1>Noite de Rock<\/h1><h2>Guitarras.<\/h2>/);
  await assert.rejects(writes.createItem(await site(), { model: 'event', folder: '2027/junho', name: 'Noite de Rock', values }), { code: 'exists' });
});

test('author items: wrong or missing values are refused, naming the field', async () => {
  const { writes, site } = writable();
  const s = await site();
  await assert.rejects(writes.createItem(s, { model: 'event', name: 'X', values: { title: '', start: '2027-01-01' } }), { code: 'item_missing_required', field: 'title' });
  await assert.rejects(writes.createItem(s, { model: 'event', name: 'X', values: { title: 'X', start: 'tomorrow' } }), { code: 'invalid_item_value', field: 'start', error: 'datetime' });
  await assert.rejects(writes.createItem(s, { model: 'talk', name: 'X', values: {} }), { code: 'not_found' });
  await assert.rejects(writes.createItem(s, { model: 'event', name: '  ', values: {} }), { code: 'invalid_name' });
  await assert.rejects(writes.saveItem(s, { id: ID.JAZZ, values: { start: '' } }), { code: 'item_missing_required', field: 'start' });
});

test('refusalOf: required images, links and rich text', () => {
  const model = { fields: [{ name: 'pic', type: 'image', required: true }, { name: 'body', type: 'richtext', required: true }] };
  assert.deepStrictEqual(refusalOf(model, {}), { field: 'pic', error: 'required' });
  assert.deepStrictEqual(refusalOf(model, { pic: { text: 'a', href: 'cms-ref:x' }, body: [{ text: ' ' }] }), { field: 'body', error: 'required' });
  assert.deepStrictEqual(refusalOf(model, { pic: { text: '', href: '' }, body: [{ text: 'ok' }] }), { field: 'pic', error: 'required' });
  assert.strictEqual(refusalOf(model, { pic: null, body: [{ text: 'ok' }] }), null);
});

test('author items: saving keeps what is not sent, and the Doc\'s own image', async () => {
  const { writes, site } = writable();
  await writes.saveItem(await site(), { id: ID.JAZZ, values: { price: '40', venue: 'Teatro' } });
  const info = await itemInfo(await site(), ID.JAZZ);
  assert.deepStrictEqual([info.values.price, info.values.venue, info.values.title], ['40', 'Teatro', 'Festival de Jazz']);
  assert.strictEqual(info.values.cover.image, 'https://lh3.googleusercontent.com/palco');
  assert.deepStrictEqual(info.values.tags, 'música, gratuito');
});

test('author items: moved to another group, deleted to the trash', async () => {
  const { writes, site, drive } = writable();
  await writes.moveItem(await site(), { id: ID.OLD, folder: 'arquivo' });
  assert.strictEqual((await siteInfo(await site())).items.find((i) => i.id === ID.OLD).path, 'event/arquivo/old-gig');
  await writes.deleteItem(await site(), { id: ID.OLD });
  assert.ok(!(await siteInfo(await site())).items.some((i) => i.id === ID.OLD));
  assert.ok(drive);
});

test('author items: on a folder site, an item is a readable file', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-items-'));
  let n = 0;
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => `s${(n += 1)}` }));
  fs.mkdirSync(path.join(dir, 'conf/models'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'conf/models/special.json'), JSON.stringify({ model: [['key', 'value'], ['template', 'page']], fields: [['name', 'type', 'required'], ['title', 'text', 'yes'], ['price', 'number', '']] }));
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => 'w1' });
  const site = () => loadSite({ store, loadTheme });
  const { id } = await writes.createItem(await site(), { model: 'special', name: 'Moqueca', values: { title: 'Moqueca', price: '89,90' }, language: 'en' });
  const saved = JSON.parse(fs.readFileSync(path.join(dir, `${id}`), 'utf8'));
  assert.deepStrictEqual(saved.content[0].rows, [['title', 'Moqueca'], ['price', '89,90']]);
  assert.strictEqual(saved.content[0].name, 'special');
  await writes.saveItem(await site(), { id, values: { price: '95' } });
  assert.strictEqual((await itemInfo(await site(), id)).values.price, '95');
  const out = await build({ store, images: { enabled: false } });
  const data = out.files.find((f) => /\/data\/(en\/)?special\.json$/.test(f.path));
  assert.deepStrictEqual(JSON.parse(data.content).map((d) => [d.title, d.price, d.url]), [['Moqueca', 95, null]]);
});

test('author items: a parent page moved or renamed takes its items along', async () => {
  const { writes, site, store } = writable();
  const { address } = await writes.movePage(await site(), '/eventos/', { parent: '/', name: 'Agenda' });
  assert.strictEqual(address, '/agenda/');
  const s = await site();
  assert.deepStrictEqual(s.context.models.event.channels.map((c) => c.parent), ['agenda']);
  const out = await build({ store, images: { enabled: false } });
  assert.ok(out.files.some((f) => f.path === '/agenda/jazz-festival/index.html'));
  // a page that is no channel's parent changes no model
  await writes.movePage(await site(), '/contato/', { parent: '/', name: 'Fale' });
  assert.deepStrictEqual((await site()).context.models.event.channels.map((c) => c.parent), ['agenda']);
});

test('author items: a site with languages: an item per language, shared fields from the main one, alternates', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-items-'));
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => 'x' }));
  const write = (rel, value) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), JSON.stringify(value));
  };
  const page = JSON.parse(fs.readFileSync(path.join(dir, 'conf/templates/page.json'), 'utf8'));
  write('conf/templates/page.json', { ...page, template: [...(page.template || [['key', 'value']]), ['allowed_models', 'special']] });
  write('conf/templates/dish.json', { template: [['key', 'value'], ['label', 'Dish']], structure: [['component_id', 'component_type', 'fields'], ['top', 'hero', 'text=title'], ['info', 'facts', 'items=price']] });
  write('conf/models/special.json', { model: [['key', 'value'], ['template', 'dish']], fields: [['name', 'type', 'required', 'label:pt-br'], ['title', 'text', 'yes', 'Título'], ['price', 'number', 'yes', 'Preço']], channels: [['site', 'parent'], ['', 'menu']] });
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => 'w1' });
  const site = () => loadSite({ store, loadTheme });
  await writes.createItem(await site(), { model: 'special', name: 'Moqueca', values: { title: 'Fish stew', price: '89' }, language: 'en' });
  await writes.createItem(await site(), { model: 'special', name: 'Moqueca', values: { title: 'Moqueca baiana', price: '1' }, language: 'pt-BR' });
  const out = await build({ store, images: { enabled: false } });
  const pt = out.files.find((f) => f.path === '/pt-br/menu/moqueca/index.html').content;
  assert.match(pt, /<h1>Moqueca baiana<\/h1>/);
  assert.match(pt, /Preço<\/dt><dd class="facts__value"><p>89<\/p>/);
  // each language's page is the other's alternate (hreflang, the language switcher)
  const ptPage = out.context.languages.pages.find((p) => p.address === '/pt-br/menu/moqueca/');
  assert.deepStrictEqual(out.context.languages.alternates(ptPage).map((a) => a.path), ['/en/menu/moqueca/', '/pt-br/menu/moqueca/']);
  assert.ok(out.files.some((f) => f.path === '/data/pt-br/special.json'));
});

test('author items: an item translated is a copy in the other language, at the same place', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-items-'));
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => 'x' }));
  const page = JSON.parse(fs.readFileSync(path.join(dir, 'conf/templates/page.json'), 'utf8'));
  fs.writeFileSync(path.join(dir, 'conf/templates/page.json'), JSON.stringify({ ...page, template: [...(page.template || [['key', 'value']]), ['allowed_models', 'special']] }));
  fs.mkdirSync(path.join(dir, 'conf/models'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'conf/models/special.json'), JSON.stringify({ model: [['key', 'value'], ['template', 'page']], fields: [['name', 'type', 'required'], ['title', 'text', 'yes']], channels: [['site', 'parent'], ['', 'menu']] }));
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => 'w1' });
  const site = () => loadSite({ store, loadTheme });
  const { id } = await writes.createItem(await site(), { model: 'special', folder: 'fish', name: 'Moqueca', values: { title: 'Fish stew' }, language: 'en' });
  const made = await writes.translateItem(await site(), { id, language: 'pt-BR' });
  assert.strictEqual(made.path, 'pt-br/special/fish/moqueca');
  const listed = (await siteInfo(await site())).items.filter((i) => i.key === 'special/fish/moqueca');
  assert.deepStrictEqual(listed.map((i) => i.language).sort(), ['en', 'pt-BR']);
  assert.strictEqual((await itemInfo(await site(), made.id)).values.title, 'Fish stew');
  await assert.rejects(writes.translateItem(await site(), { id, language: 'pt-BR' }), { code: 'exists' });
  await assert.rejects(writes.translateItem(await site(), { id, language: 'en' }), { code: 'not_found' });
  const out = await build({ store, images: { enabled: false } });
  assert.ok(out.files.some((f) => f.path === '/pt-br/menu/moqueca/index.html'));
});

test('author items: an item field names another item of its model; one that is not there is refused', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-items-'));
  let n = 0;
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => `s${(n += 1)}` }));
  fs.mkdirSync(path.join(dir, 'conf/models'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'conf/models/place.json'), JSON.stringify({ model: [['key', 'value'], ['template', 'page']], fields: [['name', 'type', 'required'], ['title', 'text', 'yes']] }));
  fs.writeFileSync(path.join(dir, 'conf/models/special.json'), JSON.stringify({ model: [['key', 'value'], ['template', 'page']], fields: [['name', 'type', 'required', 'options'], ['title', 'text', 'yes', ''], ['where', 'item', '', 'place']] }));
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => `w${(n += 1)}` });
  const site = () => loadSite({ store, loadTheme });
  await writes.createItem(await site(), { model: 'place', name: 'Centro', values: { title: 'Centro' }, language: 'en' });
  const { id } = await writes.createItem(await site(), { model: 'special', name: 'Moqueca', values: { title: 'Moqueca', where: '/places/Centro/' }, language: 'en' });
  assert.strictEqual((await itemInfo(await site(), id)).values.where, 'centro');
  await assert.rejects(writes.saveItem(await site(), { id, values: { where: 'praia' } }), { code: 'invalid_item_value', field: 'where', error: 'item' });
  const info = await siteInfo(await site());
  assert.deepStrictEqual(info.models.find((m) => m.name === 'special').fields[1].options, ['place']);
});
