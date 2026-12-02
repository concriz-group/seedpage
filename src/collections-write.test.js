'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFilesStore } = require('./files-store');
const { createDriveStore } = require('./drive-store');
const { createFakeDrive } = require('./drive-client');
const { starterFolder, writeFolder } = require('./files-site');
const { starterSite } = require('./starter-site');
const { loadStarter } = require('./starter-files');
const { loadSite, siteInfo, collectionInfo } = require('./author-read');
const { build } = require('./pipeline');
const { loadTheme: readTheme } = require('./themes');

const loadTheme = (name) => readTheme(name);

/** The restaurant's menu edited as a table: a dish changed, one added, one removed; the page shows it. */
async function editMenu(store) {
  const site = await loadSite({ store, loadTheme });
  const { collections } = await siteInfo(site);
  const menu = collections.find((c) => /menu$/.test(c.key) && c.key.startsWith('en'));
  assert.ok(menu, JSON.stringify(collections));
  const table = await collectionInfo(site, menu.key);
  const name = table.labels.indexOf('Name');
  const rows = table.rows.slice(1).map((row) => [...row]);
  rows[0][name] = 'Soup of the day';
  rows.push(table.labels.map((label) => (label === 'Name' ? 'Lemon tart' : '')));
  await store.writes({ newId: () => 'x' }).saveCollection(site, { key: menu.key, labels: table.labels, rows });
  const after = await collectionInfo(await loadSite({ store, loadTheme }), menu.key);
  assert.strictEqual(after.rows.length, table.rows.length);
  assert.strictEqual(after.rows[0][name], 'Soup of the day');
  assert.strictEqual(after.rows.at(-1)[name], 'Lemon tart');
  assert.ok(!after.rows.some((row) => row[name] === table.rows[0][name]), 'the first dish removed');
  const { files } = await build({ store, images: { enabled: false } });
  const html = files.map((f) => String(f.content)).join('\n');
  assert.match(html, /Soup of the day/);
  assert.match(html, /Lemon tart/);
  await assert.rejects(store.writes({ newId: () => 'x' }).saveCollection(site, { key: 'nope', labels: ['A'], rows: [] }), { code: 'not_found' });
  await assert.rejects(store.writes({ newId: () => 'x' }).saveCollection(site, { key: menu.key, labels: [], rows: [] }), { code: 'invalid_collection' });
  return { menu, site };
}

test('collections: a folder site\'s menu edited as a table, in its JSON file', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-data-'));
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos }));
  const { menu } = await editMenu(createFilesStore({ dir }));
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'content/data', `${menu.key}.json`), 'utf8'));
  assert.ok(Array.isArray(saved) && saved[0].Name === 'Soup of the day');
});

test('collections: a Drive site\'s menu edited as a table, in its file in Drive', async () => {
  const pkg = loadStarter('restaurant');
  const fake = starterSite(pkg, { values: {}, images: {} });
  const drive = createFakeDrive(fake);
  await editMenu(createDriveStore({ drive, rootFolderId: fake.rootId }));
});

/** A new collection, blank: its columns in every language, rows added in the console, shown by the build. */
async function newCollection(store, readBack) {
  const writes = store.writes({ newId: () => `n${Date.now()}` });
  const site = await loadSite({ store, loadTheme });
  const made = await writes.createCollection(site, { name: 'Prices', columns: ['Service', ' Price '] });
  assert.deepStrictEqual(made, { key: 'en/prices' });
  const after = await loadSite({ store, loadTheme });
  const keys = (await siteInfo(after)).collections.map((c) => c.key);
  assert.ok(keys.includes('en/prices') && keys.includes('pt-br/prices'), keys.join());
  assert.deepStrictEqual(await collectionInfo(after, 'pt-br/prices'), { key: 'pt-br/prices', kind: (await collectionInfo(after, 'en/prices')).kind, labels: ['Service', 'Price'], rows: [] });
  await writes.saveCollection(after, { key: 'en/prices', labels: ['Service', 'Price'], rows: [['Haircut', '30']] });
  const saved = await collectionInfo(await loadSite({ store, loadTheme }), 'en/prices');
  assert.deepStrictEqual([saved.labels, saved.rows], [['Service', 'Price'], [['Haircut', '30']]]);
  if (readBack) readBack();
  const { files } = await build({ store, images: { enabled: false } });
  assert.deepStrictEqual(JSON.parse(files.find((f) => f.path === '/data/en/prices.json').content), [{ service: 'Haircut', price: '30' }]);
  await assert.rejects(writes.createCollection(after, { name: 'prices', columns: ['A'] }), { code: 'exists' });
  await assert.rejects(writes.createCollection(after, { name: 'menu', columns: ['A'] }), { code: 'exists' });
  await assert.rejects(writes.createCollection(after, { name: ' !! ', columns: ['A'] }), { code: 'invalid_name' });
  await assert.rejects(writes.createCollection(after, { name: 'Hours', columns: [] }), { code: 'invalid_collection' });
  await assert.rejects(writes.createCollection(after, { name: 'Hours', columns: ['Day', 'day'] }), { code: 'invalid_collection' });
}

test('collections: a new collection on a folder site, a JSON file per language naming its columns', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-data-new-'));
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos }));
  await newCollection(createFilesStore({ dir }), () => {
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'content/data/pt-br/prices.json'), 'utf8')), { columns: ['Service', 'Price'], items: [] });
  });
});

test('collections: a new collection on a Drive site, a Sheet per language', async () => {
  const pkg = loadStarter('restaurant');
  const fake = starterSite(pkg, { values: {}, images: {} });
  const drive = createFakeDrive(fake);
  await newCollection(createDriveStore({ drive, rootFolderId: fake.rootId }));
  const site = await loadSite({ store: createDriveStore({ drive, rootFolderId: fake.rootId }), loadTheme });
  assert.strictEqual(site.siteMap.data['en/prices'].kind, 'sheet');
});

test('collections: a collection deleted goes in every language at once', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-data-delete-'));
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos }));
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => `n${Date.now()}` });
  await writes.createCollection(await loadSite({ store, loadTheme }), { name: 'Prices', columns: ['Service'] });
  await writes.deleteCollection(await loadSite({ store, loadTheme }), { key: 'pt-br/prices' });
  const info = await siteInfo(await loadSite({ store, loadTheme }));
  const left = info.collections.map((c) => c.key);
  assert.ok(!left.includes('en/prices') && !left.includes('pt-br/prices'), left.join());
  assert.strictEqual(info.storage, 'files', 'a folder or Git site');
  await assert.rejects(writes.deleteCollection(await loadSite({ store, loadTheme }), { key: 'en/prices' }), { code: 'not_found' });
});
