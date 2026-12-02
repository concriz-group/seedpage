'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { modelFromTable, modelFromTables, typeOf } = require('./collection-model');
const { createFilesStore } = require('./files-store');
const { starterFolder, writeFolder } = require('./files-site');
const { loadStarter } = require('./starter-files');
const { loadSite, siteInfo } = require('./author-read');
const { itemInfo } = require('./author-items');
const { build } = require('./pipeline');
const { loadTheme } = require('./themes');

test('collection model: a column\'s type from its label and values', () => {
  assert.strictEqual(typeOf('Photo', ['a.jpg', '']), 'image');
  assert.strictEqual(typeOf('Day', ['2027-03-14', '2027-04-01']), 'date');
  assert.strictEqual(typeOf('Starts', ['2027-03-14 20:00', '2027-04-01']), 'datetime');
  assert.strictEqual(typeOf('Seats', ['12', '7,5']), 'number');
  assert.strictEqual(typeOf('Open', ['yes', 'Não']), 'boolean');
  assert.strictEqual(typeOf('More', ['https://x.example', '/about/']), 'link');
  assert.strictEqual(typeOf('Notes', ['one\ntwo', 'three']), 'richtext');
  assert.strictEqual(typeOf('Price', ['€ 48', '12']), 'text');
  assert.strictEqual(typeOf('Empty', ['', ' ']), 'text');
});

test('collection model: a field per column, the title column by its name, an item per row with a unique name', () => {
  const { model, items } = modelFromTable({
    labels: ['Price', 'Name', 'Name ', 'Photo', 'When', '1st'],
    rows: [['10', 'Bowl', 'x', 'bowl.jpg', '2027-01-01', ''], ['12', 'Bowl', 'y', 'cup.png', '', ''], ['', '', '', '', '', '']],
  }, { label: 'Product', template: 'page', parent: 'shop', assetOf: (v) => (v === 'bowl.jpg' ? { fileId: 'f1', name: 'bowl.jpg' } : null) });
  assert.deepStrictEqual(model.fields.map((f) => [f.name, f.type, f.required]), [['price', 'number', false], ['name', 'text', true], ['name_2', 'text', false], ['photo', 'image', false], ['when', 'date', false], ['st', 'text', false]]);
  assert.deepStrictEqual(model.roles, { title: 'name', image: 'photo', date: 'when' });
  assert.deepStrictEqual(model.channels, [{ site: '', parent: 'shop', canonical: true }]);
  assert.deepStrictEqual(items.map((i) => i.name), ['bowl', 'bowl-2']);
  assert.deepStrictEqual(items[0].values.photo, { text: 'bowl.jpg', href: 'cms-ref:f1' });
  assert.deepStrictEqual(items[1].values.photo, { text: 'cup.png', href: 'cup.png' });
  assert.strictEqual(items[1].values.when, '');
  // no column named as a title: the first text one; a row without it keeps the title optional
  const loose = modelFromTable({ labels: ['Seats', 'Room'], rows: [['3', 'Blue'], ['4', '']] }, { template: 'page' });
  assert.deepStrictEqual([loose.model.roles.title, loose.model.fields[1].required, loose.items.map((i) => i.name)], ['room', false, ['blue', 'item-2']]);
  assert.deepStrictEqual(modelFromTable({ labels: ['Notes'], rows: [['a\nb']] }).items[0].values.notes, [{ text: 'a' }, { text: 'b' }]);
  assert.deepStrictEqual(modelFromTable({ labels: ['Open', 'Site'], rows: [['sim', 'https://x.example']] }).items[0].values, { open: 'yes', site: { text: 'https://x.example', href: 'https://x.example' } });
});

test('collection model: the shop\'s products in both languages become a content type with its own template, each product in English and Portuguese', async () => {
  const pkg = loadStarter('shop');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-collection-model-'));
  let n = 0;
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => `s${(n += 1)}` }));
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => `w${(n += 1)}` });
  const site = () => loadSite({ store, loadTheme });
  // chosen in Portuguese: the English one is still the main language's
  const key = (await siteInfo(await site())).collections.map((c) => c.key).find((k) => k === 'pt-br/products');
  const before = fs.readFileSync(path.join(dir, 'content/data/en/products.json'), 'utf8');
  const made = await writes.modelFromCollection(await site(), { key, name: 'Product', label: 'Product', parent: 'help' });
  assert.deepStrictEqual(made, { name: 'product', template: 'product', items: 8, languages: 2 });
  const info = await siteInfo(await site());
  const type = info.models.find((m) => m.name === 'product');
  assert.deepStrictEqual(type.fields.map((f) => [f.name, f.type]), [['name', 'text'], ['price', 'text'], ['description', 'text'], ['image', 'image'], ['link', 'link'], ['category', 'text'], ['featured', 'boolean']]);
  assert.deepStrictEqual(type.roles, { title: 'name', description: 'description', image: 'image', date: null, tags: null });
  const products = info.items.filter((i) => i.model === 'product');
  assert.strictEqual(products.length, 16);
  const bowls = products.filter((i) => i.slug === 'serving-bowl');
  assert.deepStrictEqual(bowls.map((i) => [i.language, i.address, i.key]).sort(), [['en', '/en/help/serving-bowl/', 'product/serving-bowl'], ['pt-BR', '/pt-br/help/serving-bowl/', 'product/serving-bowl']]);
  const pt = (await itemInfo(await site(), bowls.find((i) => i.language === 'pt-BR').id)).values;
  assert.deepStrictEqual([pt.name, pt.price, pt.link.href], ['Saladeira', 'R$ 190', '/pt-br/help/']);
  const en = (await itemInfo(await site(), bowls.find((i) => i.language === 'en').id)).values;
  assert.deepStrictEqual([en.name, en.price, en.featured], ['Serving bowl', '€ 48', 'yes']);
  assert.match(en.image.href, /^cms-ref:/);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'content/data/en/products.json'), 'utf8'), before);
  // its own template shows its fields: the page is ready
  const out = await build({ store, images: { enabled: false } });
  const page = out.files.find((f) => f.path === '/en/help/serving-bowl/index.html').content;
  assert.match(page, /<h1[^>]*>Serving bowl<\/h1>/);
  assert.match(page, /A wide bowl for salads/);
  assert.match(page, /€ 48/);
  assert.match(page, /<img[^>]+serving-bowl[^>]+alt="Serving bowl"/, 'the photo described by the item\'s title');
  assert.match(out.files.find((f) => f.path === '/pt-br/help/serving-bowl/index.html').content, /<h1[^>]*>Saladeira<\/h1>/);
  const ptPage = out.files.find((f) => f.path === '/pt-br/help/serving-bowl/index.html').content;
  for (const label of ['Preço', 'Categoria', 'Destaque']) assert.match(ptPage, new RegExp(`>${label}<`), `${label} on the Portuguese page`);
  assert.match(page, />Price</);
  // in its editor the template shows where each field goes, by name
  const alone = (await build({ store, template: 'product', annotate: true, images: { enabled: false }, applyBasePath: false })).files[0].content;
  assert.match(alone, /<h1[^>]*>\[Name\]<\/h1>/);
  assert.match(alone, />\[Price\]</);
  assert.match(alone, /<img[^>]+src="data:image\/svg\+xml/);
  assert.doesNotMatch(alone, /undefined/);
  assert.match(page, /data-translation-pt-br="\/pt-br\/help\/serving-bowl\/"/, 'the same product in Portuguese');
  await assert.rejects(writes.modelFromCollection(await site(), { key, name: 'product', template: 'page' }), { code: 'exists' });
  await assert.rejects(writes.modelFromCollection(await site(), { key: 'nope', name: 'other', template: 'page' }), { code: 'not_found' });
});
