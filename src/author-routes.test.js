'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { createAuthorRoutes } = require('./author-routes');
const { createFakeDrive } = require('./drive-client');
const { authorFiles, authorTexts } = require('./author-files');
const { loadTheme } = require('./themes');
const fake = require('../fixtures/site-fake');

const SITE = { name: 'demo', root: fake.ID.ROOT };
const HOST = 'author.demo.localhost:8787';

function routes({ drive = createFakeDrive({ files: structuredClone(fake.files), docs: structuredClone(fake.docs), sheets: structuredClone(fake.sheets), bytes: fake.bytes }), clock = () => 0 } = {}) {
  const changed = [];
  const r = createAuthorRoutes({
    makeStore: async (site) => createDriveStore({ drive, rootFolderId: site.root }),
    loadThemeOf: async () => loadTheme,
    render: async (site, address) => (address === '/' ? '<html>home</html>' : null),
    renderTemplate: async (site, name) => (name === 'page' ? '<html>template</html>' : Promise.reject(Object.assign(new Error('no'), { code: 'not_found' }))),
    files: { 'index.html': '<!doctype html>', 'editor.html': '<!doctype html><title>editor</title>', 'template.html': '<title>template</title>', 'author.js': 'x', 'notes.txt': 'no' },
    texts: (lang) => ({ lang, messages: {} }),
    onChange: (site) => changed.push(site.name),
    newId: (() => { let n = 0; return () => `n${(n += 1)}`; })(),
    clock,
  });
  const call = (method, path, { body, origin = `http://${HOST}`, type = 'application/json', query = {} } = {}) =>
    r.handle(SITE, { method, path, query, headers: { host: HOST, origin, 'content-type': type }, body: body === undefined ? '' : JSON.stringify(body) });
  return { call, changed, r };
}
const json = (res) => JSON.parse(res.body);

test('author routes: the interface\'s files; other paths are not theirs', async () => {
  const { call } = routes();
  assert.strictEqual((await call('GET', '/')).body, '<!doctype html>');
  assert.strictEqual((await call('GET', '/seedpage/author.js')).headers['content-type'], 'text/javascript; charset=utf-8');
  assert.strictEqual((await call('GET', '/seedpage/notes.txt')).status, 404);
  assert.match((await call('GET', '/editor.html/pt-br/about-us/')).body, /editor/, 'an editor with its page after it, as a path');
  assert.match((await call('GET', '/fragment.html/pt-br/header')).body, /editor/, 'a fragment\'s editor is the page editor');
  assert.match((await call('GET', '/template.html')).body, /template/);
  assert.strictEqual((await call('GET', '/seedpage/missing.js')).status, 404);
  assert.strictEqual((await call('POST', '/seedpage/author.js')).status, 404);
  assert.strictEqual(await call('GET', '/styles.css'), null, 'the site\'s files are not the interface\'s');
  assert.strictEqual(await call('GET', '/about/'), null);
});

test('author routes: reads of the site, a page, a template, the texts and the marked render', async () => {
  const { call } = routes();
  assert.strictEqual(json(await call('GET', '/seedpage/api/site')).name, 'Agrocatanho');
  assert.deepStrictEqual(Object.keys(json(await call('GET', '/seedpage/api/page', { query: { address: '/produtos/racao-premium/' } })).containers), ['main', 'aside']);
  assert.strictEqual(json(await call('GET', '/seedpage/api/template', { query: { name: 'product' } })).label, 'Product');
  assert.deepStrictEqual(json(await call('GET', '/seedpage/api/texts', { query: { lang: 'pt-BR' } })), { lang: 'pt-BR', messages: {} });
  assert.strictEqual(json(await call('GET', '/seedpage/api/texts')).lang, 'en');
  const render = await call('GET', '/seedpage/api/render', { query: { address: '/' } });
  assert.deepStrictEqual([render.body, /script-src 'self';.*frame-ancestors 'self'/.test(render.headers['content-security-policy'])], ['<html>home</html>', true]);
  assert.strictEqual((await call('GET', '/seedpage/api/render', { query: { address: '/x/' } })).status, 404);
  assert.strictEqual((await call('GET', '/seedpage/api/template-render', { query: { name: 'page' } })).body, '<html>template</html>');
  assert.strictEqual((await call('GET', '/seedpage/api/template-render', { query: { name: 'nope' } })).status, 404);
  const missing = await call('GET', '/seedpage/api/page', { query: { address: '/nope/' } });
  assert.deepStrictEqual([missing.status, json(missing).error.code], [404, 'not_found']);
  assert.strictEqual((await call('GET', '/seedpage/api/nope')).status, 404);
});

test('author routes: a change from this address, as JSON, is written and the preview told', async () => {
  const { call, changed } = routes();
  const out = await call('POST', '/seedpage/api/insert', { body: { address: '/contato/', container: 'main', index: 0, type: 'separator' } });
  assert.strictEqual(out.status, 200);
  assert.match(json(out).id, /^n\d+$/);
  assert.deepStrictEqual(changed, ['demo']);
  const page = json(await call('GET', '/seedpage/api/page', { query: { address: '/contato/' } }));
  assert.ok(page.containers.main.some((b) => b.type === 'separator'), 'read again after the change');
  for (const [name, body] of [
    ['identify', { address: '/' }],
    ['properties', { address: '/contato/', values: { description: 'x' } }],
    ['layout', { address: '/produtos/racao-premium/', id: 'kix.hero', spans: { md: 6 } }],
    ['update', { address: '/produtos/racao-premium/', id: 'kix.hero', rows: [[null, 'Hi']] }],
    ['pages', { parent: '/', name: 'Sobre', template: 'page' }],
    ['template-layout', { name: 'page', id: 'main', spans: { md: 8 } }],
    ['template-structure', { name: 'page', nodes: [{ id: 'main', type: 'container', editable: true }] }],
    ['remove', { address: '/produtos/racao-premium/', id: 'kix.hero' }],
  ]) assert.strictEqual((await call('POST', `/seedpage/api/${name}`, { body })).status, 200, name);
  assert.strictEqual((await call('POST', '/seedpage/api/move', { body: { address: '/contato/', id: 'nope', container: 'main' } })).status, 404);
});

test('author routes: changes from elsewhere, not JSON, malformed or refused answer with a code', async () => {
  const { call } = routes();
  assert.strictEqual((await call('POST', '/seedpage/api/insert', { body: {}, origin: 'https://evil.example' })).status, 403);
  assert.strictEqual((await call('POST', '/seedpage/api/insert', { body: {}, type: 'text/plain' })).status, 403);
  const r = routes();
  const malformed = await r.r.handle(SITE, { method: 'POST', path: '/seedpage/api/insert', query: {}, headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json' }, body: '{' });
  assert.deepStrictEqual([malformed.status, json(malformed).error.code], [400, 'bad_request']);
  const refused = await call('POST', '/seedpage/api/insert', { body: { address: '/produtos/racao-premium/', container: 'aside', type: 'hero' } });
  assert.deepStrictEqual([refused.status, json(refused).error.code], [403, 'not_allowed']);
  const unknown = await call('POST', '/seedpage/api/insert', { body: { address: '/produtos/racao-premium/', container: 'main', type: 'banner' } });
  assert.deepStrictEqual([unknown.status, json(unknown).error.code], [400, 'unknown_component']);
  const crash = routes({ drive: Object.assign(createFakeDrive(structuredClone({ files: fake.files, docs: fake.docs, sheets: fake.sheets })), { updateDoc: async () => { throw new Error('boom'); } }) });
  const failed = await crash.call('POST', '/seedpage/api/identify', { body: { address: '/' } });
  assert.deepStrictEqual([failed.status, json(failed).error.code], [500, 'failed']);
});

test('author routes: a drive that only reads answers read_only to changes', async () => {
  const drive = createFakeDrive(structuredClone({ files: fake.files, docs: fake.docs, sheets: fake.sheets }));
  delete drive.updateDoc;
  const { call } = routes({ drive });
  const out = await call('POST', '/seedpage/api/remove', { body: { address: '/', id: 'x' } });
  assert.deepStrictEqual([out.status, json(out).error.code], [409, 'read_only']);
});

test('author routes: the site is read again after ten seconds, or after a change', async () => {
  let now = 0;
  const drive = createFakeDrive({ files: structuredClone(fake.files), docs: structuredClone(fake.docs), sheets: structuredClone(fake.sheets) });
  const { call } = routes({ drive, clock: () => now });
  await call('GET', '/seedpage/api/site');
  const lists = drive.calls.listFolder;
  await call('GET', '/seedpage/api/site');
  assert.strictEqual(drive.calls.listFolder, lists, 'kept');
  now = 11000;
  await call('GET', '/seedpage/api/site');
  assert.ok(drive.calls.listFolder > lists, 'read again');
  const failing = routes({ drive: { listFolder: async () => { throw new Error('down'); } } });
  assert.strictEqual((await failing.call('GET', '/seedpage/api/site')).status, 500);
});

test('author routes: a sign-in Google refuses answers signed_out, and the drive is made again after it', async () => {
  let refused = true;
  const forgotten = [];
  const drive = createFakeDrive({ files: structuredClone(fake.files), docs: structuredClone(fake.docs), sheets: structuredClone(fake.sheets) });
  const made = [];
  const r = createAuthorRoutes({
    makeStore: async (site) => (made.push(1), createDriveStore({ drive: refused ? { listFolder: async () => { throw new Error('invalid_grant'); } } : drive, rootFolderId: site.root })),
    loadThemeOf: async () => loadTheme,
    render: async () => null,
    files: {},
    texts: () => ({}),
    onSignedOut: (site) => forgotten.push(site.name),
  });
  const get = () => r.handle(SITE, { method: 'GET', path: '/seedpage/api/site', query: {}, headers: { host: HOST }, body: '' });
  const out = await get();
  assert.deepStrictEqual([out.status, json(out).error.code], [401, 'signed_out']);
  assert.deepStrictEqual(forgotten, [SITE.name]);
  refused = false;
  assert.strictEqual((await get()).status, 200, 'signed in again: read with a new drive');
  assert.strictEqual(made.length, 2);
});

test('authorFiles and authorTexts: the interface\'s files; its texts in a language, with fallbacks', () => {
  const files = authorFiles();
  assert.ok(files['index.html'] && files['author.js'] && files['model.js'] && files['author.css'] && files['logo.svg']);
  const pt = authorTexts('pt-BR');
  assert.strictEqual(pt.messages['author.mode.edit'], 'Editar');
  assert.ok(pt.messages['component.teaser.purpose']);
  assert.match(pt.messages['editor.warning.missing_alt'], /imagem/, 'the warnings of a page, in words');
  assert.ok(!('site.search.label' in pt.messages));
  assert.strictEqual(authorTexts('de').messages['author.mode.edit'], 'Edit');
  assert.deepStrictEqual(authorTexts('en', { 'pt-BR': { messages: {} }, en: { messages: {} }, es: { messages: {} } }).languages, [{ tag: 'en', name: 'English' }, { tag: 'es', name: 'Español' }, { tag: 'pt-BR', name: 'Português' }], 'the interface in every language SeedPage is translated into');
});

test('author routes: a Doc\'s images in the render go through the service, which fetches them through the site\'s drive', async () => {
  const drive = createFakeDrive({ files: structuredClone(fake.files), docs: structuredClone(fake.docs), sheets: structuredClone(fake.sheets), bytes: fake.bytes });
  const asked = [];
  drive.getImageBytes = async (url) => (asked.push(url), Buffer.from([0xff, 0xd8, 0xff, 0x00]));
  const image = 'https://docs.google.com/docs-images-rt/ABC=s2048?key=k&amp;x=1';
  const r = createAuthorRoutes({ makeStore: async (site) => createDriveStore({ drive, rootFolderId: site.root }), render: async () => `<img src="${image}" alt=""><img src="https://example.com/a.png">`, files: {}, texts: () => ({}) });
  const call = (path, query) => r.handle(SITE, { method: 'GET', path, query, headers: { host: HOST }, body: '' });
  const html = (await call('/seedpage/api/render', { address: '/' })).body;
  assert.strictEqual(html, `<img src="/seedpage/api/image?url=${encodeURIComponent('https://docs.google.com/docs-images-rt/ABC=s2048?key=k&x=1')}" alt=""><img src="https://example.com/a.png">`);
  const got = await call('/seedpage/api/image', { url: 'https://docs.google.com/docs-images-rt/ABC=s2048?key=k&x=1' });
  assert.deepStrictEqual([got.status, got.headers['content-type'], got.body.length], [200, 'image/jpeg', 4]);
  assert.deepStrictEqual(asked, ['https://docs.google.com/docs-images-rt/ABC=s2048?key=k&x=1']);
  assert.strictEqual((await call('/seedpage/api/image', { url: 'https://evil.example/x.png' })).status, 404);
});

test('author routes: the site\'s assets listed with the site, each served from Drive; a Drive file shown in the render goes through the service too', async () => {
  const drive = createFakeDrive({ files: structuredClone(fake.files), docs: structuredClone(fake.docs), sheets: structuredClone(fake.sheets), bytes: { ...fake.bytes, [fake.ID.LOGO]: Buffer.from([0x89, 0x50, 0x4e, 0x47]) } });
  const r = createAuthorRoutes({ makeStore: async (site) => createDriveStore({ drive, rootFolderId: site.root }), loadThemeOf: async () => loadTheme, render: async () => `<img src="https://drive.google.com/file/d/${fake.ID.LOGO}/view" alt=""><img src="https://drive.google.com/open?id=${fake.ID.LOGO}" alt="">`, files: {}, texts: () => ({}) });
  const call = (path, query) => r.handle(SITE, { method: 'GET', path, query, headers: { host: HOST }, body: '' });
  const site = JSON.parse((await call('/seedpage/api/site')).body);
  assert.deepStrictEqual(site.assets.map((a) => [a.path, a.name, a.fileId, a.image]), [['logo', 'logo.png', fake.ID.LOGO, true]]);
  assert.strictEqual((await call('/seedpage/api/render', { address: '/' })).body, `<img src="/seedpage/api/asset?id=${fake.ID.LOGO}" alt=""><img src="/seedpage/api/asset?id=${fake.ID.LOGO}" alt="">`, 'a Drive file\'s view and open links alike');
  const got = await call('/seedpage/api/asset', { id: fake.ID.LOGO });
  assert.deepStrictEqual([got.status, got.headers['content-type'], got.body.length], [200, 'image/png', 4]);
  assert.strictEqual((await call('/seedpage/api/asset', { id: fake.ID.HOME })).status, 404, 'only files of content/assets');
});

test('author routes: content models made, their impact read, refusals naming what is wrong', async () => {
  const { call } = routes();
  const model = { label: 'News', template: 'page', fields: [{ name: 'title', type: 'text', required: true }], channels: [{ site: '', parent: 'contato', canonical: true }] };
  const bad = await call('POST', '/seedpage/api/model', { body: { name: 'news', created: true, model: { ...model, fields: [{ name: 'Big Title' }] } } });
  assert.deepStrictEqual([bad.status, json(bad).error], [400, { code: 'invalid_field_name', field: 'big title' }]);
  const made = await call('POST', '/seedpage/api/model', { body: { name: 'news', created: true, model } });
  assert.deepStrictEqual(json(made), { name: 'news', template: 'page', allowed: ['page'] });
  const impact = await call('GET', '/seedpage/api/model-impact', { query: { name: 'news', model: JSON.stringify(model) } });
  assert.deepStrictEqual(json(impact), { items: 0, fields: [] });
  const item = await call('POST', '/seedpage/api/items', { body: { model: 'news', name: 'X', values: { title: '' } } });
  assert.deepStrictEqual([item.status, json(item).error.code, json(item).error.field], [400, 'item_missing_required', 'title']);
  await call('POST', '/seedpage/api/items', { body: { model: 'news', name: 'X', values: { title: 'X' } } });
  const kept = await call('POST', '/seedpage/api/model-delete', { body: { name: 'news' } });
  assert.deepStrictEqual([kept.status, json(kept).error], [409, { code: 'model_has_items', model: 'news', count: 1 }]);
});

test('author routes: pages moved, copied and deleted; asset folders made and files uploaded, refusals with their status', async () => {
  const { call } = routes();
  // how many changes the site has had: the console reads the site again when it moved (an agent wrote)
  assert.deepStrictEqual(json(await call('GET', '/seedpage/api/version')), { version: 0 });
  const moved = await call('POST', '/seedpage/api/page-move', { body: { address: '/contato/', parent: '/produtos/', name: 'Fale' } });
  assert.deepStrictEqual([moved.status, json(moved).address], [200, '/produtos/fale/']);
  assert.strictEqual(json(await call('POST', '/seedpage/api/page-copy', { body: { address: '/produtos/fale/', parent: '/', name: 'Fale 2' } })).address, '/fale-2/');
  assert.strictEqual((await call('POST', '/seedpage/api/page-delete', { body: { address: '/fale-2/' } })).status, 200);
  assert.deepStrictEqual(json(await call('GET', '/seedpage/api/version')), { version: 3 }, 'moved, copied, deleted');
  assert.strictEqual((await call('POST', '/seedpage/api/page-delete', { body: { address: '/' } })).status, 409);
  assert.strictEqual((await call('POST', '/seedpage/api/page-missing', { body: { address: '/nada/' } })).status, 404);
  assert.strictEqual((await call('POST', '/seedpage/api/page-translate', { body: { address: '/', language: 'en' } })).status, 404, 'a site in one language');
  assert.strictEqual((await call('POST', '/seedpage/api/site-settings', { body: { values: { colour: 'red' } } })).status, 400);
  assert.deepStrictEqual(json(await call('POST', '/seedpage/api/asset-folders', { body: { parent: '', name: 'Fotos' } })), { path: 'fotos' });
  const site = json(await call('GET', '/seedpage/api/site'));
  assert.deepStrictEqual(site.assetFolders, [{ path: 'fotos', name: 'Fotos' }]);
  const up = await call('POST', '/seedpage/api/assets', { body: { folder: 'fotos', name: 'a.png', mimeType: 'image/png', data: Buffer.from('png').toString('base64') } });
  assert.deepStrictEqual([up.status, json(up).path], [200, 'fotos/a']);
  const big = await call('POST', '/seedpage/api/assets', { body: { folder: '', name: 'b.png', mimeType: 'image/png', data: Buffer.alloc(11 * 1024 * 1024).toString('base64') } });
  assert.strictEqual(big.status, 413);
  assert.strictEqual((await call('POST', '/seedpage/api/asset-delete', { body: { path: 'fotos/a' } })).status, 200);
  assert.strictEqual((await call('POST', '/seedpage/api/asset-delete', { body: { path: 'fotos/a' } })).status, 404);
  assert.strictEqual((await call('POST', '/seedpage/api/collection-delete', { body: { key: 'nope' } })).status, 404);
});

test('author routes: the console\'s operations, for other callers (the MCP tools): same reads, writes and refusals', async () => {
  const { r, changed } = routes();
  assert.strictEqual((await r.operations.read(SITE, 'site')).name, 'Agrocatanho');
  assert.deepStrictEqual(await r.operations.write(SITE, 'pages', { parent: '/', name: 'Novo', template: 'page' }), { address: '/novo/' });
  assert.deepStrictEqual(changed, ['demo'], 'the preview is told, as for the console');
  assert.ok((await r.operations.read(SITE, 'site')).pages.some((p) => p.address === '/novo/'), 'read again after the change');
  await assert.rejects(r.operations.write(SITE, 'pages', { parent: '/', name: 'Novo', template: 'page' }), { code: 'exists' });
  await assert.rejects(r.operations.read(SITE, 'nothing'), { code: 'not_found' });
  await assert.rejects(r.operations.write(SITE, 'nothing', {}), { code: 'not_found' });
});

test('author routes: AI agents\' access, read and changed from the console with the address and bridge to connect', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { createAgentAccess } = require('./agent-access');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-agents-'));
  const access = createAgentAccess({ dir });
  await access.setPort(8787);
  const r = createAuthorRoutes({ makeStore: async () => null, render: async () => null, files: {}, texts: () => ({}), agents: { access, bridge: { command: 'node', script: '/cms/src/mcp-bridge.js', home: '/home/ana/.cms' } } });
  const call = (method, body, origin = `http://${HOST}`) => r.handle(SITE, { method, path: '/seedpage/api/agents', query: {}, headers: { host: HOST, origin, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : '' });
  const bridge = { command: 'node', args: ['/cms/src/mcp-bridge.js'], env: { SEEDPAGE_HOME: '/home/ana/.cms' } };
  assert.deepStrictEqual(json(await call('GET')), { on: false, key: null, url: 'http://127.0.0.1:8787/seedpage/mcp', bridge });
  const on = json(await call('POST', { action: 'on' }));
  assert.deepStrictEqual([on.on, /^[0-9a-f]{32}$/.test(on.key)], [true, true]);
  const renewed = json(await call('POST', { action: 'new_key' }));
  assert.notStrictEqual(renewed.key, on.key);
  assert.strictEqual(json(await call('POST', { action: 'off' })).on, false);
  assert.strictEqual((await call('POST', { action: 'on' }, 'https://evil.example')).status, 403);
  assert.strictEqual((await call('POST', { action: 'dance' })).status, 400);
  assert.strictEqual((await routes().call('GET', '/seedpage/api/agents')).status, 404, 'not offered without it');
});
