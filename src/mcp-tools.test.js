'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { createMcpTools, errorText } = require('./mcp-tools');
const { createAuthorRoutes } = require('./author-routes');
const { createFakeDrive } = require('./drive-client');
const { loadTheme } = require('./themes');
const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');
const fake = require('../fixtures/site-fake');
const items = require('../fixtures/site-items');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFilesStore } = require('./files-store');
const { starterFolder, writeFolder } = require('./files-site');
const { loadStarter } = require('./starter-files');
const { build } = require('./pipeline');

const SITE = { name: 'demo', title: 'Demo', root: fake.ID.ROOT };
const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });

// the demo site, or the demo with events (fixtures/site-items.js)
function tools({ events = false } = {}) {
  const from = events ? items.site : fake;
  const drive = createFakeDrive({ files: structuredClone(from.files), docs: structuredClone(from.docs), sheets: structuredClone(from.sheets), bytes: from.bytes });
  const root = events ? items.site.rootId : SITE.root;
  const routes = createAuthorRoutes({
    makeStore: async () => createDriveStore({ drive, rootFolderId: root }),
    loadThemeOf: async () => loadTheme,
    render: async () => null,
    files: {},
    texts: () => ({}),
    newId: (() => { let n = 0; return () => `n${(n += 1)}`; })(),
  });
  const list = createMcpTools({ sites: () => [SITE], operations: routes.operations, t });
  const byName = Object.fromEntries(list.map((x) => [x.name, x]));
  return { list, run: (name, args = {}) => byName[name].run({ site: 'demo', ...args }) };
}

test('mcp tools: each described in English, with its arguments, and whether it reads, writes or deletes', () => {
  const { list } = tools();
  assert.deepStrictEqual(list.map((x) => x.name), ['list_sites', 'get_site', 'get_page', 'create_page', 'translate_page', 'insert_component', 'update_component', 'update_text', 'move_component', 'set_layout', 'set_properties', 'get_template', 'move_page', 'set_site_settings', 'save_tag', 'save_policy', 'create_fragment', 'set_template_container', 'set_template_layout', 'get_item', 'create_item', 'update_item', 'translate_item', 'move_item', 'remove_component', 'delete_page', 'delete_item', 'delete_tag']);
  for (const tool of list) {
    assert.ok(tool.description && !tool.description.startsWith('mcp.'), tool.name);
    assert.strictEqual(tool.inputSchema.type, 'object');
    for (const [arg, spec] of Object.entries(tool.inputSchema.properties)) assert.ok(spec.description, `${tool.name} ${arg} says what it is`);
    if (tool.name !== 'list_sites') assert.ok(tool.inputSchema.required.includes('site'), tool.name);
  }
  const hints = Object.fromEntries(list.map((x) => [x.name, x.annotations]));
  assert.deepStrictEqual(hints.get_site, { readOnlyHint: true });
  assert.deepStrictEqual(hints.insert_component, { readOnlyHint: false, destructiveHint: false });
  assert.deepStrictEqual(hints.delete_page, { readOnlyHint: false, destructiveHint: true });
  assert.deepStrictEqual(hints.remove_component, { readOnlyHint: false, destructiveHint: true });
  assert.deepStrictEqual(hints.get_item, { readOnlyHint: true });
  assert.deepStrictEqual(hints.update_item, { readOnlyHint: false, destructiveHint: false });
  assert.deepStrictEqual(hints.delete_item, { readOnlyHint: false, destructiveHint: true });
});

test('mcp tools: the sites, a site\'s outline with what each template container takes, and a page by its fields', async () => {
  const { run } = tools();
  assert.deepStrictEqual(await run('list_sites'), [{ name: 'demo', title: 'Demo' }]);
  const site = await run('get_site');
  assert.strictEqual(site.name, 'Agrocatanho');
  assert.strictEqual(site.storage, 'drive', 'where the site is kept');
  assert.ok(site.pages.some((p) => p.address === '/produtos/racao-premium/' && p.template === 'product'));
  const product = site.templates.find((x) => x.name === 'product');
  assert.deepStrictEqual(product.containers.map((c) => c.name), ['main', 'aside']);
  assert.ok(product.containers.every((c) => Array.isArray(c.allowed) && c.allowed.length));
  const hero = site.components.find((c) => c.name === 'hero');
  assert.deepStrictEqual(hero.fields.map((f) => f.name), ['image', 'text', 'link']);
  assert.ok(!('example' in hero));
  const page = await run('get_page', { address: '/produtos/racao-premium/' });
  assert.strictEqual(page.template, 'product');
  assert.deepStrictEqual(page.containers.main[0], { id: 'kix.hero', type: 'hero', variants: ['dark'], fields: { image: { image: 'https://lh3.googleusercontent.com/hero-racao', alt: 'Cão adulto' }, text: 'Nutrição completa' } });
  assert.ok(page.containers.main.every((c) => c.id), 'components named before they are shown, as the editor does');
  await assert.rejects(run('get_site', { site: 'other' }), { code: 'unknown_site' });
});

test('mcp tools: a page made, a component put in with its fields, changed, moved, laid out, then removed', async () => {
  const { run } = tools();
  assert.deepStrictEqual(await run('create_page', { parent: '/', name: 'FAQ', template: 'page', title: 'Questions' }), { address: '/faq/' });
  const { id } = await run('insert_component', { address: '/faq/', container: 'main', type: 'hero', variants: ['dark'], fields: { text: '## Booking\nPick a date.', link: { text: 'Book', href: 'https://example.com/book/' } } });
  let page = await run('get_page', { address: '/faq/' });
  let hero = page.containers.main.find((c) => c.id === id);
  assert.deepStrictEqual(hero, { id, type: 'hero', variants: ['dark'], fields: { text: '## Booking\nPick a date.', link: { text: 'Book', href: 'https://example.com/book/' } } });
  await run('update_component', { address: '/faq/', id, fields: { text: 'Changed' } });
  hero = (await run('get_page', { address: '/faq/' })).containers.main.find((c) => c.id === id);
  assert.deepStrictEqual([hero.fields.text, hero.fields.link.text, hero.variants], ['Changed', 'Book', ['dark']], 'what is not sent keeps its value');
  await run('update_component', { address: '/faq/', id, variants: [] });
  assert.deepStrictEqual((await run('get_page', { address: '/faq/' })).containers.main.find((c) => c.id === id).variants, []);
  await run('set_layout', { address: '/faq/', id, spans: { md: 6 } });
  page = await run('get_page', { address: '/faq/' });
  assert.strictEqual(page.layout[id].spans.md, 6);
  await assert.rejects(run('set_layout', { address: '/faq/', id, spans: { md: 13 } }), { code: 'invalid_span' });
  await assert.rejects(run('set_layout', { address: '/faq/', id, spans: { huge: 6 } }), { code: 'invalid_span' });
  await run('set_properties', { address: '/faq/', values: { description: 'Answers' } });
  assert.strictEqual((await run('get_page', { address: '/faq/' })).properties.description, 'Answers');
  await run('remove_component', { address: '/faq/', id });
  assert.ok(!(await run('get_page', { address: '/faq/' })).containers.main.some((c) => c.id === id));
  await run('delete_page', { address: '/faq/' });
  assert.ok(!(await run('get_site')).pages.some((p) => p.address === '/faq/'));
});

test('mcp tools: refusals keep the console\'s rules and say what to do', async () => {
  const { run } = tools();
  await assert.rejects(run('insert_component', { address: '/produtos/racao-premium/', container: 'aside', type: 'hero' }), { code: 'not_allowed' });
  await assert.rejects(run('update_component', { address: '/produtos/racao-premium/', id: 'kix.hero', fields: { colour: 'red' } }), { code: 'unknown_field' });
  await assert.rejects(run('update_component', { address: '/produtos/racao-premium/', id: 'nope', fields: {} }), { code: 'not_found' });
  await assert.rejects(run('create_page', { parent: '/', name: 'Contato', template: 'page' }), { code: 'exists' });
  await assert.rejects(run('translate_page', { address: '/', language: 'en' }), { code: 'not_found' });
  const page = await run('get_page', { address: '/produtos/racao-premium/' });
  const text = page.containers.main.find((c) => c.type === 'text');
  await assert.rejects(run('update_component', { address: '/produtos/racao-premium/', id: text.id, fields: {} }), { code: 'not_a_component' });
  // the text itself is changed with update_text, headings and all
  await run('update_text', { address: '/produtos/racao-premium/', id: text.id, text: '## Feeding\nTwice a day.' });
  const after = (await run('get_page', { address: '/produtos/racao-premium/' })).containers.main.find((c) => c.id === text.id);
  assert.strictEqual(after.text, '## Feeding\nTwice a day.');
});

test('errorText: the refusal in words with its code, a SeedPage failure with its message', () => {
  assert.strictEqual(errorText(t, Object.assign(new Error('page /x/'), { code: 'exists' })), `${t('mcp.error.exists')} (exists: page /x/)`);
  assert.strictEqual(errorText(t, Object.assign(new Error('x'), { code: 'unknown_field', field: 'colour' })), `${t('mcp.error.unknown_field')} (unknown_field: colour)`);
  assert.strictEqual(errorText(t, Object.assign(new Error('invalid_item_value'), { code: 'invalid_item_value', field: 'start', error: 'datetime' })), `${t('mcp.error.invalid_item_value')} (invalid_item_value: start (datetime))`);
  assert.strictEqual(errorText(t, Object.assign(new Error('item_missing_required'), { code: 'item_missing_required', field: 'title', error: 'required' })), `${t('mcp.error.item_missing_required')} (item_missing_required: title)`);
  assert.strictEqual(errorText(t, new Error('boom')), `${t('mcp.error.failed')} boom`);
  assert.strictEqual(errorText(t, Object.assign(new Error('x'), { code: 'weird' })), `${t('mcp.error.failed')} x`);
  assert.strictEqual(errorText(t, Object.assign(new Error('invalid_grant'), { response: { status: 400, data: { error: 'invalid_grant' } } })), t('mcp.error.signed_out'));
});

test('mcp tools: the site\'s settings, tags, fragments and templates, through the console\'s operations', async () => {
  const { run } = tools();
  const outline = await run('get_site');
  assert.strictEqual(outline.settings.name, 'Agrocatanho');
  assert.ok(outline.policies.sidebar, 'the policies a container may take');
  await run('set_site_settings', { values: { name: 'Agro Catanho' } });
  assert.strictEqual((await run('get_site')).settings.name, 'Agro Catanho');
  await assert.rejects(run('set_site_settings', { values: { color: 'red' } }), { code: 'invalid_setting' });
  await run('save_tag', { key: 'hiking', title: 'Hiking', titles: { 'pt-BR': 'Trilhas' }, created: true });
  assert.deepStrictEqual((await run('get_site')).tags, [{ key: 'hiking', title: 'Hiking' }]);
  await assert.rejects(run('save_tag', { key: 'hiking', created: true }), { code: 'exists' });
  await run('delete_tag', { key: 'hiking' });
  assert.deepStrictEqual((await run('get_site')).tags, []);
  assert.deepStrictEqual(await run('create_fragment', { name: 'Contact' }), { key: 'contact' });
  assert.ok((await run('get_site')).fragments.some((f) => (f.key || f) === 'contact'));
  await run('save_policy', { name: 'cards', allowed: ['teaser', 'hero'] });
  assert.deepStrictEqual((await run('get_site')).policies.cards, ['teaser', 'hero']);
  await run('set_template_container', { name: 'product', container: 'main', policy: 'cards' });
  assert.strictEqual((await run('get_template', { name: 'product' })).structure.find((n) => n.id === 'main').policy, 'cards');
  await run('set_template_container', { name: 'product', container: 'main', policy: 'sidebar', variants: ['wide'] });
  const main = (await run('get_template', { name: 'product' })).structure.find((n) => n.id === 'main');
  assert.deepStrictEqual([main.policy, main.variants], ['sidebar', ['wide']]);
  await run('set_template_container', { name: 'product', container: 'main', policy: '' });
  assert.strictEqual((await run('get_template', { name: 'product' })).structure.find((n) => n.id === 'main').policy, null, 'any component again');
  await assert.rejects(run('set_template_container', { name: 'product', container: 'header' }), { code: 'not_found' }, 'only an editable container');
  await assert.rejects(run('set_template_container', { name: 'product', container: 'main', policy: 'nope' }), { code: 'unknown_policy' });
  await run('set_template_layout', { name: 'product', id: 'aside', spans: { md: 4 } });
  assert.ok(JSON.stringify((await run('get_template', { name: 'product' })).layout).includes('4'));
  await run('create_page', { parent: '/', name: 'Old', template: 'page' });
  await run('move_page', { address: '/old/', parent: '/produtos/', name: 'New' });
  assert.strictEqual((await run('get_page', { address: '/produtos/new/' })).address, '/produtos/new/');
});

test('mcp tools: a site\'s content types and items, and an item by its fields', async () => {
  const { run } = tools({ events: true });
  const site = await run('get_site');
  const event = site.models.find((m) => m.name === 'event');
  assert.strictEqual(event.label, 'Evento');
  assert.deepStrictEqual(event.parents, ['/eventos/']);
  assert.deepStrictEqual(event.fields.find((f) => f.name === 'start'), { name: 'start', type: 'datetime', label: 'Início', required: true });
  const jazz = site.items.find((i) => i.id === items.ID.JAZZ);
  assert.deepStrictEqual(jazz, { id: items.ID.JAZZ, key: 'event/2027/jazz-festival', title: 'Festival de Jazz', model: 'event', folder: '2027', language: jazz.language, address: '/eventos/jazz-festival/' });
  const read = await run('get_item', { id: items.ID.JAZZ });
  assert.deepStrictEqual([read.title, read.address, read.values.title, read.values.description, read.values.cover.image], ['Festival de Jazz', '/eventos/jazz-festival/', 'Festival de Jazz', 'Três noites com bandas da região.', 'https://lh3.googleusercontent.com/palco']);
  await assert.rejects(run('get_item', { id: 'nope' }), { code: 'not_found' });
});

test('mcp tools: an item made, changed, moved and deleted with the console\'s checks', async () => {
  const { run } = tools({ events: true });
  const made = await run('create_item', { model: 'event', folder: '2027', name: 'Noite de Rock', values: { title: 'Noite de Rock', start: '2027-06-01T21:00', price: 30, description: '## Guitarras\nMuito barulho.', tags: ['música'] } });
  assert.strictEqual(made.path, 'event/2027/noite-de-rock');
  let read = await run('get_item', { id: made.id });
  assert.deepStrictEqual([read.address, read.values.price, read.values.description], ['/eventos/noite-de-rock/', '30', '## Guitarras\nMuito barulho.']);
  await run('update_item', { id: made.id, values: { price: 40 } });
  read = await run('get_item', { id: made.id });
  assert.deepStrictEqual([read.values.price, read.values.title], ['40', 'Noite de Rock'], 'the fields not sent keep their values');
  await assert.rejects(run('update_item', { id: made.id, values: { start: 'next friday' } }), { code: 'invalid_item_value', field: 'start' });
  await assert.rejects(run('update_item', { id: made.id, values: { title: '' } }), { code: 'item_missing_required', field: 'title' });
  await assert.rejects(run('update_item', { id: made.id, values: { colour: 'red' } }), { code: 'unknown_field', field: 'colour' });
  await assert.rejects(run('create_item', { model: 'event', folder: '2027', name: 'Noite de Rock', values: { title: 'X', start: '2027-06-01' } }), { code: 'exists' });
  await assert.rejects(run('create_item', { model: 'news', name: 'X', values: {} }), { code: 'not_found' });
  await run('move_item', { id: made.id, folder: '2028' });
  assert.strictEqual((await run('get_site')).items.find((i) => i.id === made.id).folder, '2028');
  await assert.rejects(run('translate_item', { id: made.id, language: 'en' }), { code: 'not_found' }, 'a site in one language');
  await run('delete_item', { id: made.id });
  assert.ok(!(await run('get_site')).items.some((i) => i.id === made.id));
});

test('mcp tools: an agent adds a volunteer day to the NGO starter and it is listed on the volunteer page after a build', async () => {
  const pkg = loadStarter('ngo');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-mcp-items-'));
  let n = 0;
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => `s${(n += 1)}` }));
  const store = createFilesStore({ dir });
  const routes = createAuthorRoutes({ makeStore: async () => store, loadThemeOf: async () => loadTheme, render: async () => null, files: {}, texts: () => ({}), newId: () => `n${(n += 1)}` });
  const byName = Object.fromEntries(createMcpTools({ sites: () => [SITE], operations: routes.operations, t }).map((x) => [x.name, x]));
  const run = (name, args = {}) => byName[name].run({ site: 'demo', ...args });
  const site = await run('get_site');
  const lake = site.assets.find((a) => /lake/.test(a));
  const made = await run('create_item', { model: 'event', name: 'Island clean-up', language: 'en', values: { title: 'Island clean-up', summary: 'The sandbank by the old bridge.', image: { asset: lake }, start: '2027-02-06', place: 'Old bridge', meeting: 'Boat ramp, 8:30', activity: 'clean-up', description: 'Boots needed.\n- Gloves are given' } });
  const read = await run('get_item', { id: made.id });
  assert.deepStrictEqual([read.language, read.values.image, read.values.description], ['en', { asset: lake }, 'Boots needed.\n- Gloves are given']);
  const copy = await run('translate_item', { id: made.id, language: 'pt-BR' });
  await run('update_item', { id: copy.id, values: { title: 'Mutirão da ilha' } });
  assert.strictEqual((await run('get_site')).items.find((i) => i.id === copy.id).language.toLowerCase(), 'pt-br');
  const out = await build({ store, images: { enabled: false } });
  const volunteer = out.files.find((f) => f.path === '/volunteer/index.html' || f.path === '/en/volunteer/index.html');
  assert.match(volunteer.content, /Island clean-up/);
  assert.ok(out.files.some((f) => /\/volunteer\/island-clean-up\/index\.html$/.test(f.path)));
  assert.ok(out.files.some((f) => /Mutirão da ilha/.test(f.content || '')));
});
