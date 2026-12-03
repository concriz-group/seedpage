'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { createServiceApp } = require('./serve');

const SITES = [{ name: 'senda', root: 'R1', origins: ['https://senda.example'], targets: { live: { url: 'https://senda.example', repo: 'https://g/x.git', branch: 'main' } } }];

test('serve: a path no route answers is not found, over a real socket that closes cleanly', async () => {
  const app = createServiceApp({
    settings: { deployToken: 't', gitEnv: {}, workspace: require('path').join(require('os').tmpdir(), `cms-ws-${process.pid}`) },
    sites: SITES,
    makeDrive: async () => null,
    history: { append: async () => {}, latest: async () => [] },
    exec: async () => ({ stdout: '' }),
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const res = await fetch(`http://127.0.0.1:${app.server.address().port}/v1/sites`);
  assert.deepStrictEqual([res.status, await res.json()], [404, { error: { code: 'not_found' } }]);
  await app.close();
});

test('serve: a route that fails answers 500 and the service keeps running', async () => {
  const said = [];
  const app = createServiceApp({
    settings: { deployToken: 't', gitEnv: {}, workspace: require('path').join(require('os').tmpdir(), `cms-ws-fail-${process.pid}`) },
    sites: SITES,
    makeDrive: async () => null,
    history: { append: async () => {}, latest: async () => [] },
    exec: async () => ({ stdout: '' }),
    wizard: { routes: { handle: async () => { throw new Error('broken repository'); } }, actions: {} },
    onRequestError: (err) => said.push(err.message),
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const port = app.server.address().port;
  const ask = () => new Promise((resolve) => require('http').get({ port, path: '/', headers: { host: `b-1a.localhost:${port}` } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); }));
  assert.strictEqual(await ask(), 500);
  const res = await fetch(`http://127.0.0.1:${port}/v1/sites`);
  assert.strictEqual(res.status, 404, 'still answering');
  assert.deepStrictEqual(said, ['broken repository']);
  await app.close();
});

test('serve: a built preview opens on the site address from its key and is served at the root', async () => {
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const http = require('http');
  const { createWorkspace } = require('./workspace-fs');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-serve-'));
  const site = createWorkspace({ dir }).forSite('senda');
  await site.applyRelease({ files: [{ path: '/index.html', content: '<html><head></head><body>Home</body></html>' }], state: {}, meta: { id: 'r1', basePath: '/senda-site' } });
  const key = await site.key();
  const app = createServiceApp({
    settings: { deployToken: 't', gitEnv: {}, workspace: dir, previewUrl: 'http://{site}.cms.test' },
    sites: SITES,
    fetchJson: async () => ({ status: 200, json: {} }),
    makeDrive: async () => null,
    discoverSite: async () => ({ pages: [], byId: {} }),
    history: { append: async () => {}, latest: async () => [] },
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const port = app.server.address().port;
  // fetch() does not let a test set Host, so plain requests with that header
  const get = (pathname, headers = {}) =>
    new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: pathname, headers: { host: 'senda.cms.test', ...headers } }, (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      }).on('error', reject);
    });
  const entry = await get(`/seedpage/enter?key=${key}&to=%2F`);
  const cookie = entry.headers['set-cookie'][0].split(';')[0];
  const page = await get('/', { cookie });
  const without = await get('/');
  await app.close();
  assert.deepStrictEqual([entry.status, entry.headers.location], [302, '/']);
  assert.strictEqual(page.status, 200);
  assert.match(page.body, /noindex[\s\S]*Home/);
  assert.strictEqual(without.status, 404);
});

test('serve: with watching on, a Drive change to a site queues a preview built for it', async () => {
  const fake = require('../fixtures/site-fake');
  const { discoverSite: discover } = require('./discover-site');
  const changes = [];
  const entries = [];
  const drive = fake.makeDrive({ changes });
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-watch-'));
  const app = createServiceApp({
    settings: { deployToken: 't', gitEnv: {}, workspace: dir, watchSeconds: 0.05 },
    sites: SITES.map((site) => ({ ...site, root: fake.ID.ROOT, images: { enabled: false } })),
    fetchJson: async () => ({ status: 200, json: {} }),
    makeDrive: async () => drive,
    discoverSite: async () => discover(drive, fake.ID.ROOT),
    history: { append: async (e) => entries.push(e), latest: async () => [] },
  });
  await app.start();
  changes.push({ fileId: fake.ID.HOME, parents: [] });
  let release;
  try {
    release = await new Promise((resolve, reject) => {
      const giveUp = setTimeout(() => {
        clearInterval(poll);
        reject(new Error('no preview built'));
      }, 15000);
      const poll = setInterval(async () => {
        const meta = await require('./workspace-fs').createWorkspace({ dir }).forSite('senda').release();
        if (meta && entries.some((e) => JSON.stringify(e).includes('"drive"'))) {
          clearInterval(poll);
          clearTimeout(giveUp);
          resolve(meta);
        }
      }, 50);
    });
  } finally {
    await app.close();
  }
  assert.strictEqual(release.requester, null, 'built by the system, for the Drive change');
});

test('serve: on start, each site preview is checked and rebuilt when needed, without waiting for a click', async () => {
  const fake = require('../fixtures/site-fake');
  const { discoverSite: discover } = require('./discover-site');
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const { createWorkspace } = require('./workspace-fs');
  const drive = fake.makeDrive();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-start-'));
  const entries = [];
  const app = createServiceApp({
    settings: { deployToken: 't', gitEnv: {}, workspace: dir, watchSeconds: 0 },
    sites: SITES.map((site) => ({ ...site, root: fake.ID.ROOT, images: { enabled: false } })),
    fetchJson: async () => ({ status: 200, json: {} }),
    makeDrive: async () => drive,
    discoverSite: async () => discover(drive, fake.ID.ROOT),
    history: { append: async (e) => entries.push(e), latest: async () => [] },
  });
  await app.start();
  let release;
  try {
    release = await new Promise((resolve, reject) => {
      const poll = setInterval(async () => {
        const meta = await createWorkspace({ dir }).forSite('senda').release();
        if (meta) {
          clearInterval(poll);
          clearTimeout(giveUp);
          resolve(meta);
        }
      }, 50);
      const giveUp = setTimeout(() => {
        clearInterval(poll);
        reject(new Error('no preview built on start'));
      }, 15000);
    });
  } finally {
    await app.close();
  }
  assert.strictEqual(release.requester, null);
  await new Promise((r) => setTimeout(r, 50));
  assert.deepStrictEqual(entries.map((e) => [e.target, e.requester.trigger]), [['preview', 'start']]);
  // builds read through the author interface's kept copies: the next build reads only what Drive shows changed
  const kept = await fs.readdir(path.join(dir, 'drive-cache', 'senda'));
  assert.ok(kept.length > 0, 'the Docs and Sheets the build read are kept');
});

test('serve: while the start build runs, preview pages show the building screen', async () => {
  const fake = require('../fixtures/site-fake');
  const { discoverSite: discover } = require('./discover-site');
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const http = require('http');
  const { createWorkspace } = require('./workspace-fs');
  const drive = fake.makeDrive();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-building-'));
  const key = await createWorkspace({ dir }).forSite('senda').key();
  const app = createServiceApp({
    settings: { deployToken: 't', gitEnv: {}, workspace: dir, previewUrl: 'http://{site}.cms.test', watchSeconds: 0 },
    sites: SITES.map((site) => ({ ...site, root: fake.ID.ROOT, images: { enabled: false } })),
    fetchJson: async () => ({ status: 200, json: {} }),
    makeDrive: async () => drive,
    discoverSite: async () => discover(drive, fake.ID.ROOT),
    history: { append: async () => {}, latest: async () => [] },
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  await app.start();
  const page = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: app.server.address().port, path: '/', headers: { host: 'senda.cms.test', cookie: `seedpage_preview=${key}` } }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
  await app.close();
  assert.strictEqual(page.status, 200);
  assert.match(page.body, /Building the preview/);
});

test('service: the wizard answers in the list of sites, behind its key, and serves its previews on their own addresses', async () => {
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const http = require('http');
  const { createWorkspace } = require('./workspace-fs');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-hub-'));
  const hubKey = await createWorkspace({ dir }).forSite('.hub').key();
  const seen = [];
  const wizard = { key: 'W', routes: { handle: async (req) => (seen.push([req.host, req.path, req.body.length]), { status: 200, headers: { 'content-type': 'text/plain' }, body: 'wizard' }) } };
  const app = createServiceApp({
    settings: { deployToken: null, gitEnv: {}, workspace: dir, previewUrl: 'http://{site}.localhost:1', watchSeconds: 0 },
    sites: [],
    makeDrive: async () => null,
    discoverSite: async () => null,
    history: { append: async () => {}, latest: async () => [] },
    wizard,
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const call = (host, method, urlPath, { cookie = '', body = '' } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: app.server.address().port, method, path: urlPath, headers: { host, cookie, 'content-type': 'application/json' } }, (res) => {
      let text = '';
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: text }));
    });
    req.on('error', reject);
    req.end(body);
  });
  const logo = JSON.stringify({ logo: 'x'.repeat(500 * 1024) });
  assert.strictEqual((await call('b-ab12.localhost:1', 'GET', '/')).body, 'wizard');
  assert.strictEqual((await call('author.localhost:1', 'GET', '/create')).status, 404, 'no key, no wizard');
  assert.strictEqual((await call('author.localhost:1', 'POST', '/api/preview', { cookie: `seedpage_preview=${hubKey}`, body: logo })).body, 'wizard');
  await app.close();
  assert.deepStrictEqual(seen.map(([host, p]) => [host, p]), [['b-ab12.localhost:1', '/'], ['author.localhost:1', '/api/preview']]);
  assert.strictEqual(seen[1][2], logo.length, 'a logo is not too large');
});

test('serve: AI agents reach the MCP server on this computer\'s address with their key, once turned on', async () => {
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const { createAgentAccess } = require('./agent-access');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-mcp-'));
  const agents = createAgentAccess({ dir });
  const app = createServiceApp({
    settings: { deployToken: 't', gitEnv: {}, workspace: dir },
    sites: [{ name: 'local-site', title: 'Local', root: 'R2', local: true }],
    fetchJson: async () => ({ status: 200, json: {} }),
    makeDrive: async () => null,
    discoverSite: async () => ({ pages: [], byId: {} }),
    history: { append: async () => {}, latest: async () => [] },
    agents,
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${app.server.address().port}/seedpage/mcp`;
  const post = (key, message) => fetch(url, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(message) });
  const off = await post('x', { jsonrpc: '2.0', id: 1, method: 'ping' });
  const { key } = await agents.turnOn();
  const init = await (await post(key, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })).json();
  const sites = await (await post(key, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_sites', arguments: {} } })).json();
  await app.close();
  assert.strictEqual(off.status, 401);
  assert.match(init.result.instructions, /get_site/, 'the instructions in English, whatever SeedPage\'s own language');
  assert.deepStrictEqual(JSON.parse(sites.result.content[0].text), [{ name: 'local-site', title: 'Local' }]);
});

test('serve: the console chat answers on the site\'s author address, streaming its events', async () => {
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const http = require('http');
  const { createWorkspace } = require('./workspace-fs');
  const { createAiSettings } = require('./ai-settings');
  const { createChatStore } = require('./chat-store');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-chat-'));
  const key = await createWorkspace({ dir }).forSite('local-site').key();
  const provider = { id: 'anthropic', label: 'A', keyPage: 'https://k', needsKey: true, models: [{ id: 'm', label: 'M' }], cost: () => 0, test: async () => ({}), turn: async ({ onText }) => (onText('Hello'), { content: [{ type: 'text', text: 'Hello' }], stopReason: 'end_turn', usage: {} }) };
  const settings = createAiSettings({ dir, providers: [provider] });
  await settings.saveKey('anthropic', 'sk-x');
  const app = createServiceApp({
    settings: { deployToken: null, gitEnv: {}, workspace: dir, previewUrl: 'http://{site}.localhost:1', watchSeconds: 0 },
    sites: [{ name: 'local-site', title: 'Local', root: 'R2', local: true }],
    makeDrive: async () => null,
    discoverSite: async () => ({ pages: [], byId: {} }),
    history: { append: async () => {}, latest: async () => [] },
    ai: { settings, store: createChatStore({ dir }), providers: [provider] },
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const host = 'author.local-site.localhost:1';
  const call = (method, urlPath, body = '') => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: app.server.address().port, method, path: urlPath, headers: { host, origin: `http://${host}`, cookie: `seedpage_preview=${key}`, 'content-type': 'application/json' } }, (res) => {
      let text = '';
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body: text }));
    });
    req.on('error', reject);
    req.end(body);
  });
  const state = await call('GET', '/seedpage/api/ai');
  const chat = await call('POST', '/seedpage/api/chat', JSON.stringify({ message: 'Hi' }));
  await app.close();
  assert.strictEqual(JSON.parse(state.body).key.last4, 'sk-x');
  assert.match(chat.type, /ndjson/);
  assert.deepStrictEqual(chat.body.trim().split('\n').map((line) => JSON.parse(line).type), ['text', 'usage', 'done']);
});

test('serve: the console publishes the site on its author address, as the list of sites does', async () => {
  const fs = require('fs/promises');
  const os = require('os');
  const path = require('path');
  const http = require('http');
  const { createWorkspace } = require('./workspace-fs');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-publish-'));
  const key = await createWorkspace({ dir }).forSite('local-site').key();
  const published = [];
  const wizard = { key: 'W', routes: { handle: async () => ({ status: 404, headers: {}, body: '' }) }, actions: { publishState: () => ({ url: null }), online: async (root, say) => (published.push(root), say('building'), { url: 'https://ana.github.io/local/' }) } };
  const app = createServiceApp({
    settings: { deployToken: null, gitEnv: {}, workspace: dir, previewUrl: 'http://{site}.localhost:1', watchSeconds: 0 },
    sites: [{ name: 'local-site', title: 'Local', root: 'R2', local: true }],
    makeDrive: async () => null,
    discoverSite: async () => ({ pages: [], byId: {} }),
    history: { append: async () => {}, latest: async () => [] },
    wizard,
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const host = 'author.local-site.localhost:1';
  const call = (method, urlPath) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: app.server.address().port, method, path: urlPath, headers: { host, origin: `http://${host}`, cookie: `seedpage_preview=${key}` } }, (res) => {
      let text = '';
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: text }));
    });
    req.on('error', reject);
    req.end();
  });
  const before = await call('GET', '/seedpage/api/publish');
  const out = await call('POST', '/seedpage/api/publish');
  await app.close();
  assert.deepStrictEqual(JSON.parse(before.body), { url: null });
  assert.deepStrictEqual(out.body.trim().split('\n').map((line) => JSON.parse(line)), [{ type: 'step', code: 'building', params: {} }, { type: 'done', url: 'https://ana.github.io/local/' }]);
  assert.deepStrictEqual(published, ['R2']);
});

test('serve: a folder site in Git makes a commit of each change from the console and tells its sync state', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const http = require('http');
  const git = require('isomorphic-git');
  const { createWorkspace } = require('./workspace-fs');
  const { loadStarter } = require('./starter-files');
  const { starterFolder, writeFolder } = require('./files-site');
  const { createGitRepo } = require('./git-repo');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-git-serve-'));
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-git-site-'));
  const pkg = loadStarter('restaurant');
  let n = 0;
  await writeFolder(folder, starterFolder(pkg, { images: pkg.photos, newId: () => `s${(n += 1)}` }));
  await createGitRepo({ dir: folder }).init({ url: 'http://127.0.0.1:9/bistro.git' });
  const key = await createWorkspace({ dir }).forSite('bistro').key();
  const app = createServiceApp({
    settings: { deployToken: null, gitEnv: {}, workspace: dir, previewUrl: 'http://{site}.localhost:1', watchSeconds: 0 },
    sites: [{ name: 'bistro', title: 'Bistro', root: folder, folder, local: true }],
    makeDrive: async () => null,
    history: { append: async () => {}, latest: async () => [] },
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const host = 'author.bistro.localhost:1';
  const call = (method, urlPath, body = '') => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: app.server.address().port, method, path: urlPath, headers: { host, origin: `http://${host}`, cookie: `seedpage_preview=${key}`, 'content-type': 'application/json' } }, (res) => {
      let text = '';
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: text }));
    });
    req.on('error', reject);
    req.end(body);
  });
  const inserted = await call('POST', '/seedpage/api/insert', JSON.stringify({ address: '/en/', container: 'main', index: 0, type: 'cta' }));
  const state = await call('GET', '/seedpage/api/sync');
  await app.close();
  assert.strictEqual(inserted.status, 200, inserted.body);
  assert.deepStrictEqual(JSON.parse(state.body).state, { ahead: 2, conflicts: 0, busy: false, error: null, at: null });
  const [last] = await git.log({ fs, dir: folder, depth: 1 });
  assert.strictEqual(last.commit.message, 'Insert /en/\n');
});
