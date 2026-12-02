'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createHubRoutes } = require('./hub-routes');

const files = { 'sites.html': '<title>sites</title>', 'author.css': 'a{}', 'index.html': 'console', 'logo.svg': '<svg/>' };
const sites = () => [{ name: 'senda', title: 'Senda', root: 'R1' }, { name: 'cafe', root: 'R2', folderUrl: 'https://drive/R2', url: 'https://cafe.pages.dev/', host: 'cloudflare-pages' }, { name: 'bistro', root: '/s/b', folder: '/s/b', folderUrl: 'https://github.com/ana/bistro' }, { name: 'local', root: '/s/l', folder: '/s/l' }];
const get = (r, path, query = {}) => r.handle({ method: 'GET', path, query, headers: {}, body: '' });

test('hub routes: the list of sites, its files and texts; each site opens through the service', async () => {
  const r = createHubRoutes({ sites, files, texts: (lang) => ({ lang }) });
  assert.strictEqual((await get(r, '/')).body, '<title>sites</title>');
  assert.strictEqual((await get(r, '/seedpage/author.css')).headers['content-type'], 'text/css; charset=utf-8');
  assert.strictEqual((await get(r, '/seedpage/logo.svg')).headers['content-type'], 'image/svg+xml');
  assert.strictEqual((await get(r, '/seedpage/missing.js')).status, 404);
  assert.deepStrictEqual(JSON.parse((await get(r, '/seedpage/api/texts', { lang: 'pt-BR' })).body), { lang: 'pt-BR' });
  assert.deepStrictEqual(JSON.parse((await get(r, '/seedpage/api/sites')).body), [
    { name: 'senda', root: 'R1', title: 'Senda', open: '/seedpage/open?site=senda', storage: 'drive', folderUrl: 'https://drive.google.com/drive/folders/R1', url: null, host: null },
    { name: 'cafe', root: 'R2', title: 'cafe', open: '/seedpage/open?site=cafe', storage: 'drive', folderUrl: 'https://drive/R2', url: 'https://cafe.pages.dev/', host: 'cloudflare-pages' },
    { name: 'bistro', root: '/s/b', title: 'bistro', open: '/seedpage/open?site=bistro', storage: 'git', folderUrl: 'https://github.com/ana/bistro', url: null, host: null },
    { name: 'local', root: '/s/l', title: 'local', open: '/seedpage/open?site=local', storage: 'folder', folderUrl: null, url: null, host: null },
  ]);
  assert.strictEqual(await get(r, '/editor.html/x/'), null, 'no site\'s editor here');
  assert.strictEqual((await get(r, '/seedpage/edit', { root: '/s/b' })).headers.location, '/seedpage/open?site=bistro');
  assert.strictEqual((await get(r, '/seedpage/edit', { root: 'nope' })).headers.location, '/', 'the list, until the site is in it');
  assert.strictEqual((await r.handle({ method: 'POST', path: '/', query: {}, headers: {}, body: '' })).status, 404);
});

test('hub routes: creating a site is the wizard\'s, behind the list\'s key and its own; none without one', async () => {
  const seen = [];
  const wizard = { key: 'K', routes: { handle: async (req) => (seen.push([req.path, req.host, req.method]), { status: 200, headers: {}, body: req.path }) } };
  const r = createHubRoutes({ sites, files, texts: () => ({}), wizard });
  assert.deepStrictEqual(JSON.parse((await get(r, '/seedpage/api/create')).body), { url: '/create?k=K' });
  const at = (method, path) => r.handle({ method, path, query: {}, headers: { host: 'author.localhost:8787' }, body: '{}' });
  assert.strictEqual((await at('GET', '/create')).body, '/');
  await at('GET', '/wizard.js');
  await at('POST', '/api/jobs');
  await at('GET', '/thumbs/barber/pt-br.webp');
  await at('GET', '/logo.svg');
  assert.deepStrictEqual(seen, [['/', 'author.localhost:8787', 'GET'], ['/wizard.js', 'author.localhost:8787', 'GET'], ['/api/jobs', 'author.localhost:8787', 'POST'], ['/thumbs/barber/pt-br.webp', 'author.localhost:8787', 'GET'], ['/logo.svg', 'author.localhost:8787', 'GET']]);
  assert.strictEqual((await get(createHubRoutes({ sites, files, texts: () => ({}) }), '/seedpage/api/create')).status, 404);
  assert.strictEqual(await get(createHubRoutes({ sites, files, texts: () => ({}) }), '/create'), null);
});

test('hub routes: the Google account, and signing in again through the wizard\'s job, only from the list itself', async () => {
  const seen = [];
  let state = 'ok';
  const wizard = {
    key: 'K',
    account: () => ({ email: 'ana@example.com' }),
    signIn: async () => state,
    routes: { handle: async (req) => (seen.push([req.method, req.path, req.headers['x-wizard-key'], req.body]), { status: 202, headers: {}, body: '{"id":"j1"}' }) },
  };
  const r = createHubRoutes({ sites, files, texts: () => ({}), wizard });
  const HOST = 'author.localhost:8787';
  const call = (method, path, origin = `http://${HOST}`) => r.handle({ method, path, query: {}, headers: { host: HOST, origin }, body: '' });
  assert.deepStrictEqual(JSON.parse((await call('GET', '/seedpage/api/account')).body), { email: 'ana@example.com', canSignIn: true, signedOut: false });
  state = 'signed_out';
  assert.strictEqual(JSON.parse((await call('GET', '/seedpage/api/account')).body).signedOut, true, 'Google refuses the stored sign-in: the list says so at once');
  state = 'unknown';
  assert.strictEqual(JSON.parse((await call('GET', '/seedpage/api/account')).body).signedOut, false, 'offline: not said');
  assert.strictEqual((await call('POST', '/seedpage/api/login', 'https://evil.example')).status, 403);
  assert.strictEqual((await call('POST', '/seedpage/api/login')).body, '{"id":"j1"}');
  await call('GET', '/seedpage/api/login/j1');
  assert.deepStrictEqual(seen, [['POST', '/api/jobs', 'K', '{"type":"login"}'], ['GET', '/api/jobs/j1', 'K', '']]);
  const alone = createHubRoutes({ sites, files, texts: () => ({}) });
  assert.deepStrictEqual(JSON.parse((await get(alone, '/seedpage/api/account')).body), { email: null, canSignIn: false, signedOut: false });
  assert.strictEqual((await alone.handle({ method: 'POST', path: '/seedpage/api/login', query: {}, headers: { host: HOST, origin: `http://${HOST}` }, body: '' })).status, 404);
});

test('hub routes: a site already in Drive added by its folder\'s link, only from the list itself; none without a way to add', async () => {
  const asked = [];
  const addSite = async (text) => {
    asked.push(text);
    if (text === 'bad') throw Object.assign(new Error('x'), { code: 'not_a_site' });
    if (text === 'expired') throw new Error('invalid_grant');
    if (text === 'boom') throw new Error('boom');
    return { name: 'Senda' };
  };
  const r = createHubRoutes({ sites, files, texts: () => ({}), addSite });
  const HOST = 'author.localhost:8787';
  const post = (folder, origin = `http://${HOST}`) => r.handle({ method: 'POST', path: '/seedpage/api/add', query: {}, headers: { host: HOST, origin }, body: JSON.stringify({ folder }) });
  assert.strictEqual((await get(r, '/seedpage/api/add')).status, 200, 'the list offers it');
  assert.deepStrictEqual(JSON.parse((await post('https://drive.google.com/drive/folders/F')).body), { name: 'Senda' });
  const answer = async (folder) => { const out = await post(folder); return [out.status, JSON.parse(out.body).error.code]; };
  assert.deepStrictEqual(await answer('bad'), [400, 'not_a_site']);
  assert.deepStrictEqual(await answer('expired'), [401, 'signed_out']);
  assert.deepStrictEqual(await answer('boom'), [500, 'failed']);
  assert.strictEqual((await post('x', 'https://evil.example')).status, 403);
  assert.deepStrictEqual(asked, ['https://drive.google.com/drive/folders/F', 'bad', 'expired', 'boom']);
  assert.strictEqual((await get(createHubRoutes({ sites, files, texts: () => ({}) }), '/seedpage/api/add')).status, 404);
});

test('hub routes: SeedPage shut down from the list, when it was started to be, only from the list itself', async () => {
  let down = 0;
  const r = createHubRoutes({ sites, files, texts: () => ({}), shutdown: () => { down += 1; } });
  const at = (method, origin) => r.handle({ method, path: '/seedpage/api/shutdown', query: {}, headers: { host: 'author.localhost:8787', origin }, body: '' });
  assert.deepStrictEqual(JSON.parse((await at('GET')).body), { can: true });
  assert.strictEqual((await at('POST', 'http://evil.example')).status, 403);
  assert.strictEqual(down, 0);
  assert.strictEqual((await at('POST', 'http://author.localhost:8787')).status, 200);
  assert.strictEqual(down, 1);
  const none = createHubRoutes({ sites, files, texts: () => ({}) });
  assert.deepStrictEqual(JSON.parse((await none.handle({ method: 'GET', path: '/seedpage/api/shutdown', headers: {} })).body), { can: false });
  assert.strictEqual((await none.handle({ method: 'POST', path: '/seedpage/api/shutdown', headers: { host: 'h', origin: 'http://h' } })).status, 404);
});

test('hub routes: a site removed, restored, deleted for good or moved as the wizard\'s jobs, only from the list; the deleted ones listed', async () => {
  const seen = [];
  const wizard = {
    key: 'K',
    actions: { removed: () => [{ root: 'R2', name: 'Cafe', storage: 'drive', removedAt: 1, daysLeft: 29 }] },
    routes: { handle: async (req) => (seen.push([req.method, req.path, req.body]), { status: 202, headers: {}, body: '{"id":"j9"}' }) },
  };
  const r = createHubRoutes({ sites, files, texts: () => ({}), wizard });
  const host = 'author.localhost:8787';
  const call = (method, path, body = '', origin = `http://${host}`) => r.handle({ method, path, headers: { host, origin }, body });
  assert.deepStrictEqual(JSON.parse((await call('GET', '/seedpage/api/removed')).body)[0].daysLeft, 29);
  assert.strictEqual((await call('POST', '/seedpage/api/site-jobs', JSON.stringify({ type: 'remove', root: 'R2', mode: 'delete' }))).status, 202);
  await call('GET', '/seedpage/api/site-jobs/j9');
  assert.deepStrictEqual(seen, [['POST', '/api/jobs', '{"type":"remove","root":"R2","mode":"delete"}'], ['GET', '/api/jobs/j9', '']]);
  assert.strictEqual((await call('POST', '/seedpage/api/site-jobs', JSON.stringify({ type: 'remove', root: 'R2' }), 'http://evil')).status, 403);
  assert.strictEqual((await call('POST', '/seedpage/api/site-jobs', JSON.stringify({ type: 'format', root: 'R2' }))).status, 400);
  await call('POST', '/seedpage/api/site-jobs', JSON.stringify({ type: 'move', root: '/s/l', to: 'git', visibility: 'private', owner: 'acme', pagesRepo: 'l', sourcesRepo: '', extra: 'x' }));
  assert.deepStrictEqual(JSON.parse(seen.at(-1)[2]), { type: 'move', root: '/s/l', to: 'git', visibility: 'private', owner: 'acme', pagesRepo: 'l', sourcesRepo: '' }, 'a move to GitHub carries the repository choices, nothing else');
  assert.strictEqual((await call('POST', '/seedpage/api/site-jobs', '{')).status, 400);
  assert.strictEqual((await call('GET', '/seedpage/api/site-jobs/x/y')).status, 404);
});

test('hub routes: translating SeedPage, its page and the language\'s rows; saved and installed only from the page itself; the file to download', async () => {
  const calls = [];
  const translations = {
    languages: () => ({ shipped: [], drafts: [] }),
    view: (lang) => (lang === 'xx' ? (() => { throw Object.assign(new Error('x'), { code: 'invalid_language' }); })() : { tag: lang, rows: [] }),
    save: (lang, values) => (calls.push(['save', lang, values]), { done: 1 }),
    install: (lang) => (calls.push(['install', lang]), { file: '/x/fr.json' }),
    file: (lang) => ({ name: `${lang}.json`, body: '{}' }),
  };
  const r = createHubRoutes({ sites, files: { ...files, 'translate.html': '<title>translate</title>' }, texts: () => ({}), translations });
  assert.strictEqual((await get(r, '/translate')).body, '<title>translate</title>');
  assert.deepStrictEqual(JSON.parse((await get(r, '/seedpage/api/translation')).body), { shipped: [], drafts: [] });
  assert.deepStrictEqual(JSON.parse((await get(r, '/seedpage/api/translation', { lang: 'fr' })).body), { tag: 'fr', rows: [] });
  assert.deepStrictEqual(JSON.parse((await get(r, '/seedpage/api/translation', { lang: 'xx' })).body), { error: { code: 'invalid_language' } });
  const download = await get(r, '/seedpage/api/translation/file', { lang: 'fr' });
  assert.strictEqual(download.headers['content-disposition'], 'attachment; filename="fr.json"');
  const post = (p, body, origin = 'http://author.localhost:8787') => r.handle({ method: 'POST', path: p, query: {}, headers: { host: 'author.localhost:8787', origin }, body: JSON.stringify(body) });
  assert.deepStrictEqual(JSON.parse((await post('/seedpage/api/translation', { lang: 'fr', values: { a: 'b' } })).body), { done: 1 });
  assert.strictEqual((await post('/seedpage/api/translation/install', { lang: 'fr' }, 'http://evil.example')).status, 403);
  assert.deepStrictEqual(JSON.parse((await post('/seedpage/api/translation/install', { lang: 'fr' })).body), { file: '/x/fr.json' });
  assert.deepStrictEqual(calls, [['save', 'fr', { a: 'b' }], ['install', 'fr']]);
  assert.strictEqual((await get(createHubRoutes({ sites, files, texts: () => ({}) }), '/seedpage/api/translation')).status, 404);
});

test('hub routes: a GitHub site with private sources lists its public pages repository beside them', async () => {
  const r = createHubRoutes({ sites: () => [{ name: 'menu', root: '/s/m', title: 'Menu', folder: '/s/m', folderUrl: 'https://github.com/ana/menu-source', sources: { owner: 'ana', repo: 'menu-source', private: true }, pages: { owner: 'ana', repo: 'menu' } }], files, texts: () => ({}) });
  const listed = JSON.parse((await r.handle({ method: 'GET', path: '/seedpage/api/sites', headers: {} })).body);
  assert.deepStrictEqual([listed[0].storage, listed[0].private, listed[0].pagesUrl, listed[0].folderUrl], ['git', true, 'https://github.com/ana/menu', 'https://github.com/ana/menu-source']);
});
