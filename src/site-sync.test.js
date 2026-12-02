'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const git = require('isomorphic-git');
const http = require('isomorphic-git/http/node');
const { createSiteSync, messageOf } = require('./site-sync');
const { createGitRepo } = require('./git-repo');
const { createOutbox } = require('./outbox');
const { startGitServer } = require('../fixtures/git-server');

const PAGE = 'content/pages/en/index.json';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cms-sync-'));
const writeJson = (dir, file, value) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), `${JSON.stringify(value, null, 2)}\n`);
};

async function syncedSite(t) {
  const server = await startGitServer();
  t.after(() => server.close());
  server.bare('site');
  const url = server.url('site');
  const folder = tmp();
  writeJson(folder, PAGE, { title: 'Home', content: [] });
  await createGitRepo({ dir: folder, token: 'tok' }).init({ url });
  const site = { name: 'folha', folder };
  const plain = { name: 'plain', folder: tmp() };
  const local = { name: 'local', folder: tmp() };
  await createGitRepo({ dir: local.folder }).init({});
  const pulled = [];
  const timers = [];
  const sync = createSiteSync({
    sites: () => [site, plain, local, { name: 'drive', root: 'r' }],
    makeOutbox: (run) => createOutbox({ file: path.join(tmp(), 'outbox.db'), run, wait: () => 0 }),
    repoOf: (s) => createGitRepo({ dir: s.folder, token: () => 'tok' }),
    onPulled: (s) => pulled.push(s.name),
    pushAfterMs: 0,
    every: (fn, ms) => (timers.push({ fn, ms }), 'timer'),
    stopEvery: (id) => timers.push(id),
  });
  const store = sync.store(site, { kind: 'files', writes: () => ({ concurrency: 1, insert: async (s, address) => writeJson(folder, PAGE, { title: address, content: [] }) }) });
  return { server, url, site, plain, local, sync, store, pulled, timers };
}

test('site sync: a change in the console is a commit, sent to GitHub a moment later', async (t) => {
  const { url, site, sync, store } = await syncedSite(t);
  const writes = store.writes();
  assert.strictEqual(writes.concurrency, 1);
  await writes.insert({}, '/en/');
  const [last] = await git.log({ fs, dir: site.folder, depth: 1 });
  assert.strictEqual(last.commit.message, 'Insert /en/\n');
  assert.strictEqual((await sync.state(site)).ahead, 2);
  await sync.now(site);
  assert.deepStrictEqual(await sync.state(site), { ahead: 0, conflicts: 0, busy: false, error: null, at: (await sync.state(site)).at });
  const copy = tmp();
  await git.clone({ fs, http, dir: copy, url, onAuth: () => ({ username: 'x', password: 'tok' }) });
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(copy, PAGE), 'utf8')).title, '/en/');
});

test('site sync: others\' changes come in on start and every few minutes, and refresh the preview', async (t) => {
  const { url, site, sync, pulled, timers } = await syncedSite(t);
  await sync.now(site);
  assert.deepStrictEqual(pulled, []);
  const other = tmp();
  await git.clone({ fs, http, dir: other, url, onAuth: () => ({ username: 'x', password: 'tok' }) });
  const theirs = createGitRepo({ dir: other, token: 'tok' });
  writeJson(other, PAGE, { title: 'From Bia', content: [] });
  await theirs.commit('Bia edits');
  await theirs.push();
  await sync.start();
  assert.deepStrictEqual(timers.map((x) => x.ms), [5 * 60 * 1000]);
  for (let i = 0; i < 100 && !pulled.length; i += 1) await new Promise((ok) => setTimeout(ok, 20));
  assert.deepStrictEqual(pulled, ['folha']);
  timers[0].fn();
  sync.stop();
  sync.stop();
  assert.strictEqual(timers[1], 'timer');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(site.folder, PAGE), 'utf8')).title, 'From Bia');
});

test('site sync: a conflict is listed and the version the person keeps is sent', async (t) => {
  const { url, site, sync, store, pulled } = await syncedSite(t);
  await sync.now(site);
  const other = tmp();
  await git.clone({ fs, http, dir: other, url, onAuth: () => ({ username: 'x', password: 'tok' }) });
  const theirs = createGitRepo({ dir: other, token: 'tok' });
  writeJson(other, PAGE, { title: 'Theirs', content: [] });
  await theirs.commit('Bia edits');
  await theirs.push();
  await store.writes().insert({}, 'Ours');
  await sync.now(site);
  const [conflict] = sync.conflicts(site);
  assert.deepStrictEqual([conflict.at, conflict.ours, conflict.theirs], [['title'], 'Ours', 'Theirs']);
  assert.strictEqual((await sync.state(site)).conflicts, 1);
  await sync.resolve(site, PAGE, ['title'], 'theirs');
  await sync.now(site);
  assert.deepStrictEqual(sync.conflicts(site), []);
  assert.ok(pulled.includes('folha'));
  await theirs.pull();
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(other, PAGE), 'utf8')).title, 'Theirs');
});

test('site sync: a site not in Git is left as it is', async (t) => {
  const { plain, local, sync } = await syncedSite(t);
  const store = { writes: () => ({}) };
  assert.strictEqual(sync.store(plain, store), store);
  assert.strictEqual(await sync.state(plain), null);
  assert.deepStrictEqual(sync.conflicts(plain), []);
  assert.strictEqual(await sync.state(local), null, 'a repository only on this computer');
  await sync.now(plain);
  const made = [];
  const none = createSiteSync({ sites: () => [plain], makeOutbox: () => made.push('outbox'), repoOf: () => null });
  await none.start();
  none.stop();
  assert.deepStrictEqual(made, [], 'no outbox file without a Git site');
  assert.strictEqual(messageOf('siteSettings', [{}, { name: 'x' }]), 'Site settings');
  assert.strictEqual(messageOf('movePage', [{}, '/en/a/']), 'Move page /en/a/');
});
