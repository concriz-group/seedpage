'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { startLocalService, freePort } = require('./local-service');
const { writeSecret } = require('./local-secrets');

const settle = () => new Promise((resolve) => setImmediate(resolve));

function fakes() {
  const apps = [];
  let onChange = null;
  const deps = {
    findPort: async (wanted) => wanted,
    watch: (file, opts, fn) => (onChange = fn),
    unwatch: () => (onChange = null),
    createHistory: ({ dir }) => ({ dir }),
    createApp: (options) => {
      const app = { options, started: false, closed: false, server: { listen: (port, host, done) => ((app.listened = [port, host]), done()) } };
      app.start = async () => (app.started = true);
      app.close = async () => (app.closed = true);
      apps.push(app);
      return app;
    },
  };
  return { apps, deps, change: () => onChange() };
}

test('the local service previews the registry\'s sites from SeedPage home, and starts again when the registry changes', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-local-'));
  const files = { sites: path.join(home, 'sites.json') };
  writeSecret(files.sites, { sites: [{ name: 'Café Ana', root: 'R1' }] });
  const { apps, deps, change } = fakes();
  const made = [];
  const makeWizard = (where) => (made.push(where), { key: 'W' });
  const service = await startLocalService({ home, files, makeDrive: () => ({}), makeWizard, t: (k) => k, deps });
  const [first] = apps;
  assert.deepStrictEqual(made, [{ port: 8787, host: 'author.localhost:8787' }], 'one wizard, in the list of sites');
  assert.strictEqual(first.options.wizard, service.wizard);
  const hubKey = await service.hubUrl().then((u) => new URL(u).searchParams.get('key'));
  assert.strictEqual(await service.hubUrl(), `http://author.localhost:8787/seedpage/enter?key=${hubKey}&to=%2F`);
  assert.deepStrictEqual(first.listened, [8787, '127.0.0.1']);
  assert.ok(first.started);
  assert.deepStrictEqual(first.options.sites.map((s) => [s.name, s.local]), [['cafe-ana', true]]);
  assert.strictEqual(first.options.settings.previewUrl, 'http://{site}.localhost:8787');
  assert.strictEqual(first.options.settings.workspace, path.join(home, 'workspace'));
  assert.deepStrictEqual(first.options.history, { dir: path.join(home, 'history') });
  assert.strictEqual(first.options.feedKeyOf({ root: 'R1' }), 'R1');
  assert.strictEqual(first.options.gitToken(), null);
  files.github = path.join(home, 'github.json');
  assert.strictEqual(first.options.gitToken(), null, 'not signed in to GitHub yet');
  writeSecret(files.github, { token: 'gh-token' });
  assert.strictEqual(first.options.gitToken(), 'gh-token');
  const url = await service.previewUrl('R1');
  const key = fs.readFileSync(path.join(home, 'workspace', 'cafe-ana', 'key'), 'utf8');
  assert.strictEqual(url, `http://cafe-ana.localhost:8787/seedpage/enter?key=${key}&to=%2F`);
  assert.strictEqual(await service.previewUrl('nope'), null);
  assert.strictEqual(await service.authorUrl('R1'), `http://author.cafe-ana.localhost:8787/seedpage/enter?key=${key}&to=%2F`);
  assert.strictEqual(await service.authorUrl('nope'), null);
  assert.strictEqual(first.options.agents, service.agents, 'AI agents through the MCP server, as this computer allows');
  assert.deepStrictEqual(await service.agents.state(), { on: false, key: null });
  assert.strictEqual(await service.agents.port(), 8787, 'the port kept for the bridge');

  writeSecret(files.sites, { sites: [{ name: 'Café Ana', root: 'R1' }, { name: 'Bistro', root: 'R2' }] });
  change();
  await settle();
  await settle();
  assert.ok(first.closed);
  assert.deepStrictEqual(apps[1].options.sites.map((s) => s.name), ['cafe-ana', 'bistro']);
  assert.deepStrictEqual(service.sites().map((s) => s.root), ['R1', 'R2']);
  await service.close();
  assert.ok(apps[1].closed);
});

test('freePort: the port asked for when free, another one when taken', async () => {
  const taken = http.createServer();
  await new Promise((resolve) => taken.listen(0, '127.0.0.1', resolve));
  const busy = taken.address().port;
  const other = await freePort(busy);
  assert.ok(other > 0 && other !== busy);
  taken.close();
  assert.strictEqual(await freePort(other), other);
  // a service listening on every address (as `npm run serve:local` does) takes it too
  const everywhere = http.createServer();
  await new Promise((resolve) => everywhere.listen(0, resolve));
  const wide = everywhere.address().port;
  assert.notStrictEqual(await freePort(wide), wide);
  everywhere.close();
});
