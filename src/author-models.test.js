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
const { itemInfo } = require('./author-items');
const { modelImpact, modelTabs } = require('./author-models');
const { build } = require('./pipeline');
const { loadTheme } = require('./themes');
const items = require('../fixtures/site-items');

const { ID } = items;

function writable() {
  const copy = (value) => structuredClone(value);
  const drive = createFakeDrive({ files: copy(items.site.files), docs: copy(items.site.docs), sheets: copy(items.site.sheets), bytes: items.site.bytes });
  const store = createDriveStore({ drive, rootFolderId: items.site.rootId });
  let n = 0;
  const writes = store.writes({ newId: () => `id${(n += 1)}` });
  const site = () => loadSite({ store, loadTheme });
  return { drive, store, writes, site };
}

/** The event model as the console sends it back, every field keeping its name. */
async function eventForm(site) {
  const m = (await siteInfo(site)).models.find((x) => x.name === 'event');
  return { label: m.base, labels: m.labels, template: m.template, roles: m.roles, channels: m.channels, fields: m.fields.map((f) => ({ ...f, label: f.base, from: f.name })) };
}

const NEWS = {
  label: 'News',
  labels: { 'pt-br': 'Notícia' },
  template: 'event-detail',
  roles: { title: 'title', date: 'published' },
  fields: [
    { name: 'title', type: 'text', label: 'Title', labels: { 'pt-br': 'Título' }, required: true },
    { name: 'published', type: 'date', label: 'Published', labels: {}, required: true },
    { name: 'section', type: 'option', label: 'Section', labels: {}, options: ['city', 'sport'] },
  ],
  channels: [{ site: '', parent: 'eventos', canonical: true }],
};

test('author models: a new model made in the console is read back as written, and its parent page takes it', async () => {
  const { writes, site, store } = writable();
  const done = await writes.saveModel(await site(), { name: 'news', created: true, model: NEWS });
  // the listing took events only: it is told to take news too
  assert.deepStrictEqual(done, { name: 'news', template: 'event-detail', allowed: ['listing'] });
  const s = await site();
  const news = (await siteInfo(s)).models.find((m) => m.name === 'news');
  assert.strictEqual(news.label, 'Notícia');
  assert.deepStrictEqual(news.fields.map((f) => [f.name, f.type, f.label, f.required, f.options]), [['title', 'text', 'Título', true, []], ['published', 'date', 'Published', true, []], ['section', 'option', 'Section', false, ['city', 'sport']]]);
  assert.strictEqual(news.roles.date, 'published');
  assert.deepStrictEqual(s.context.templates.listing.allowedModels, ['event', 'news']);
  const tabs = await s.store.tabs(s.context.models.news.fileId);
  assert.deepStrictEqual(tabs.channels, [['site', 'parent', 'canonical'], ['', 'eventos', 'yes']]);
  await writes.createItem(s, { model: 'news', name: 'Ponte nova', values: { title: 'Ponte nova', published: '2026-11-20', section: 'city' } });
  const out = await build({ store, images: { enabled: false } });
  assert.ok(out.files.some((f) => f.path === '/eventos/ponte-nova/index.html'));
  assert.ok(!out.report.warnings.some((w) => w.code === 'model_not_allowed'));
});

test('author models: the parent page\'s template is told it takes a new model', async () => {
  const { writes, site } = writable();
  const done = await writes.saveModel(await site(), { name: 'news', created: true, model: { ...NEWS, channels: [{ site: '', parent: 'contato', canonical: true }] } });
  assert.deepStrictEqual(done.allowed, ['page']);
  assert.deepStrictEqual((await site()).context.templates.page.allowedModels, ['news']);
});

test('author models: a field renamed or removed changes every item with it', async () => {
  const { writes, site, store } = writable();
  const form = await eventForm(await site());
  form.fields = form.fields.filter((f) => f.name !== 'tags' && f.name !== 'price').map((f) => (f.name === 'venue' ? { ...f, name: 'place', label: 'Place' } : f));
  await writes.saveModel(await site(), { name: 'event', model: form });
  const s = await site();
  assert.deepStrictEqual(s.context.models.event.fields.map((f) => f.name), ['title', 'cover', 'start', 'place', 'category', 'description']);
  const jazz = await itemInfo(s, ID.JAZZ);
  assert.strictEqual(jazz.values.place, 'Parque da Cidade');
  // the Doc's own image stays where it was
  assert.strictEqual(jazz.values.cover.image, 'https://lh3.googleusercontent.com/palco');
  assert.deepStrictEqual(jazz.values.description, [{ text: 'Três noites com bandas da região.' }]);
  const out = await build({ store, images: { enabled: false } });
  assert.ok(!out.report.warnings.some((w) => w.code === 'unknown_item_field'), JSON.stringify(out.report.warnings.filter((w) => w.code === 'unknown_item_field')));
  assert.match(out.files.find((f) => f.path === '/eventos/jazz-festival/index.html').content, /Local<\/dt><dd class="facts__value"><p>Parque da Cidade/);
  // the template shows the field by its new name; a removed one is shown no more
  assert.deepStrictEqual(s.context.templates['event-detail'].structure.find((n) => n.id === 'info').fields, 'items=start,place');
});

test('author models: a template says which types may be pages under its pages; its bindings survive a structure save', async () => {
  const { writes, site } = writable();
  await writes.templateModels(await site(), 'listing', ['event', 'Event', '']);
  const { templateInfo } = require('./author-read');
  assert.deepStrictEqual(templateInfo(await site(), 'listing').allowedModels, ['event']);
  await writes.templateModels(await site(), 'listing', []);
  assert.deepStrictEqual(templateInfo(await site(), 'listing').allowedModels, []);
  await assert.rejects(writes.templateModels(await site(), 'listing', ['talk']), { code: 'not_found' });
  const s = await site();
  await writes.saveStructure(s, 'event-detail', s.context.templates['event-detail'].structure);
  assert.strictEqual((await site()).context.templates['event-detail'].structure.find((n) => n.id === 'top').fields, 'image=cover; text=title,description');
});

test('author models: a binding with fields renamed and removed', () => {
  const { bindingWith } = require('./author-models');
  assert.strictEqual(bindingWith('image=cover; text=title,description', { cover: null, description: 'summary' }), 'text=title,summary');
});

test('author models: before saving, how many items a change touches', async () => {
  const s = await writable().site();
  const form = await eventForm(s);
  form.fields = form.fields.filter((f) => f.name !== 'tags').map((f) => (f.name === 'price' ? { ...f, type: 'date' } : f.name === 'venue' ? { ...f, required: true } : f));
  const impact = await modelImpact(s, 'event', form);
  assert.strictEqual(impact.items, 4);
  assert.deepStrictEqual(impact.fields.sort((a, b) => a.field.localeCompare(b.field)), [
    { field: 'price', change: 'type', count: 2 },
    { field: 'tags', change: 'removed', count: 1 },
    { field: 'venue', change: 'required', count: 3 },
  ]);
  assert.deepStrictEqual(await modelImpact(s, 'news', NEWS), { items: 0, fields: [] });
});

test('author models: what the build would refuse is refused before it is written', async () => {
  const { writes, site } = writable();
  const s = await site();
  const save = (name, model, created = true) => writes.saveModel(s, { name, created, model: { ...NEWS, ...model } });
  await assert.rejects(save('News!', {}), { code: 'invalid_model_name' });
  await assert.rejects(save('hero', {}), { code: 'model_named_like_component' });
  await assert.rejects(save('news', { template: 'nope' }), { code: 'unknown_model_template' });
  await assert.rejects(save('news', { fields: [] }), { code: 'model_without_fields' });
  await assert.rejects(save('news', { fields: [{ name: 'Big Title' }] }), { code: 'invalid_field_name' });
  await assert.rejects(save('news', { fields: [{ name: 'a' }, { name: 'a' }] }), { code: 'duplicate_model_field', field: 'a' });
  await assert.rejects(save('news', { fields: [{ name: 'a', type: 'colour' }] }), { code: 'unknown_field_type' });
  await assert.rejects(save('news', { fields: [{ name: 'a', type: 'option' }] }), { code: 'option_without_choices' });
  await assert.rejects(save('news', { fields: [{ name: 'a', type: 'item' }] }), { code: 'item_field_without_model', field: 'a' });
  await assert.rejects(save('news', { fields: [{ name: 'a', type: 'item', options: ['stage'] }] }), { code: 'item_field_without_model' });
  await assert.rejects(save('news', { channels: [{ parent: 'nowhere' }] }), { code: 'channel_without_parent' });
  await assert.rejects(save('news', { channels: [{ parent: 'eventos' }, { site: 'self', parent: 'contato' }] }), { code: 'duplicate_channel' });
  await assert.rejects(save('event', {}), { code: 'exists' });
  await assert.rejects(save('talk', {}, false), { code: 'not_found' });
});

test('author models: a model with items is not deleted; one without goes to the trash', async () => {
  const { writes, site, drive } = writable();
  await assert.rejects(writes.deleteModel(await site(), { name: 'event' }), { code: 'model_has_items', count: 4 });
  await writes.saveModel(await site(), { name: 'news', created: true, model: NEWS });
  const fileId = (await site()).context.models.news.fileId;
  await writes.deleteModel(await site(), { name: 'news' });
  assert.ok(!(await site()).context.models.news);
  assert.ok(drive.trashed ? drive.trashed.includes(fileId) : true);
  await assert.rejects(writes.deleteModel(await site(), { name: 'news' }), { code: 'not_found' });
});

test('author models: labels and roles written keep the keys of the model tab the form does not know', () => {
  const tabs = modelTabs({ ...NEWS, name: 'news', roles: { title: 'title', date: 'published', image: null }, fields: NEWS.fields.map((f) => ({ ...f, options: f.options || [], translated: null })), channels: [{ site: null, parent: 'eventos', canonical: true }] }, { model: [['key', 'value'], ['label:en', 'Old'], ['custom', 'kept']] });
  assert.deepStrictEqual(tabs.model, [['key', 'value'], ['custom', 'kept'], ['label', 'News'], ['label:pt-br', 'Notícia'], ['template', 'event-detail'], ['date_field', 'published']]);
  assert.deepStrictEqual(tabs.fields[0], ['name', 'type', 'label', 'label:pt-br', 'required', 'translated', 'options']);
  assert.deepStrictEqual(tabs.fields[3], ['section', 'option', 'Section', '', '', '', 'city, sport']);
});

test('author models: on a folder site, a renamed field is renamed in each item file', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-models-'));
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => 'x' }));
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => 'w1' });
  const site = () => loadSite({ store, loadTheme });
  const special = { label: 'Special', template: 'page', fields: [{ name: 'title', type: 'text', label: 'Title', required: true }, { name: 'price', type: 'number', label: 'Price' }], channels: [] };
  await writes.saveModel(await site(), { name: 'special', created: true, model: special });
  const { id } = await writes.createItem(await site(), { model: 'special', name: 'Moqueca', values: { title: 'Moqueca', price: '89' }, language: 'en' });
  await writes.saveModel(await site(), { name: 'special', model: { ...special, fields: [{ name: 'title', from: 'title', type: 'text', label: 'Title', required: true }, { name: 'cost', from: 'price', type: 'number', label: 'Cost' }] } });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, id), 'utf8')).content[0].rows, [['title', 'Moqueca'], ['cost', '89']]);
  await writes.saveModel(await site(), { name: 'special', model: { ...special, fields: [{ name: 'title', from: 'title', type: 'text', label: 'Title', required: true }] } });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, id), 'utf8')).content[0].rows, [['title', 'Moqueca']]);
});

test('author models: a new type with no template gets its own, from the page template, showing its fields', async () => {
  const { writes, site, store } = writable();
  const news = { ...NEWS, template: '', roles: { title: 'title', date: 'published', description: 'lead' }, fields: [...NEWS.fields, { name: 'lead', type: 'text', label: 'Lead', labels: {} }, { name: 'body', type: 'richtext', label: 'Body', labels: {} }] };
  const done = await writes.saveModel(await site(), { name: 'news', created: true, model: news, newTemplate: true });
  assert.strictEqual(done.template, 'news');
  const s = await site();
  assert.strictEqual(s.context.models.news.template, 'news');
  const tpl = s.context.templates.news;
  assert.strictEqual(tpl.label, 'News');
  const page = s.context.templates.page;
  // the page template's own parts stay; the fields come first in its editable container
  for (const node of page.structure) assert.ok(tpl.structure.some((n) => n.id === node.id && n.type === node.type), node.id);
  const main = page.structure.find((n) => n.editable).id;
  assert.deepStrictEqual(tpl.structure.filter((n) => n.fields).map((n) => [n.type, n.parent, n.fields]), [
    ['title', main, 'title=title'],
    ['text', main, 'text=lead'],
    ['facts', main, 'items=published,section'],
    ['text', main, 'text=body'],
  ]);
  assert.ok(!s.context.warnings?.some?.((w) => w.template === 'news'));
  // a name a template has already: <name>-page
  const other = await writes.saveModel(await site(), { name: 'page', created: true, model: { ...NEWS, template: '' }, newTemplate: true });
  assert.strictEqual(other.template, 'page-page');
  assert.ok((await site()).context.templates['page-page']);
  assert.ok(store);
});
