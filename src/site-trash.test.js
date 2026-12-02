'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSiteTrash } = require('./site-trash');
const { createSiteRegistry } = require('./site-registry');
const { createWizardActions, KEEP_DAYS } = require('./wizard-actions');
const { createFakeDrive } = require('./drive-client');
const { createGitHub } = require('./github');
const { signInWithCode } = require('./github-device');
const { githubOnce } = require('./online-setup');

const DAY = 24 * 60 * 60 * 1000;

/** A SeedPage home with a GitHub site in a folder and a Drive site, the wizard's actions over them. */
function home() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-trash-'));
  const folder = path.join(dir, 'sites', 'bistro');
  fs.mkdirSync(path.join(folder, 'content'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'content', 'page.json'), '{}');
  fs.mkdirSync(path.join(dir, 'workspace', 'bistro'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'history'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'history', 'bistro.jsonl'), '{}\n');
  const registry = createSiteRegistry(path.join(dir, 'sites.json'));
  registry.add({ name: 'Bistro', root: folder, folder, github: { owner: 'ana', repo: 'bistro' }, folderUrl: 'https://github.com/ana/bistro' });
  registry.add({ name: 'Cafe', root: 'R1' });
  const drive = createFakeDrive({ files: { TOP: [{ id: 'R1', name: 'Cafe', mimeType: 'application/vnd.google-apps.folder' }] } });
  const deleted = [];
  const said = [];
  let clock = 1000 * DAY;
  const setupOf = () => ({ trashFolder: (root) => drive.trashFile(root), restoreFolder: (root) => drive.untrashFile(root), deleteFolder: (root) => drive.deleteFile(root) });
  const trash = createSiteTrash({ home: dir, registry, setupOf, githubOnce: ({ scope }) => async (say, work) => { say('githubCode', { code: 'AB-12', scope }); return work({ deleteRepo: async (o, r) => deleted.push(`${o}/${r}`) }); }, clock: () => clock });
  const actions = createWizardActions({ setup: () => ({ account: () => null }), starters: { list: () => [] }, registry, trash, now: () => clock });
  return { dir, folder, registry, drive, deleted, said, actions, say: (code, params) => said.push([code, params]), later: (days) => (clock += days * DAY) };
}

test('site trash: a site out of the list only keeps its files and leaves no trace here', async () => {
  const { dir, folder, registry, actions } = home();
  assert.deepStrictEqual(await actions.remove(folder, 'list'), { name: 'Bistro' });
  assert.ok(fs.existsSync(folder));
  assert.deepStrictEqual(registry.list().map((s) => s.name), ['Cafe']);
  assert.deepStrictEqual(actions.removed(), []);
  assert.ok(!fs.existsSync(path.join(dir, 'workspace', 'bistro')) && !fs.existsSync(path.join(dir, 'history', 'bistro.jsonl')));
  await assert.rejects(actions.remove(folder, 'list'), { code: 'unknown_site' });
  await assert.rejects(actions.remove('R1', 'burn'), { code: 'bad_request' });
});

test('site trash: a GitHub site deleted waits in the trash, is restored, and deleted for good with its repository', async () => {
  const { dir, folder, registry, deleted, said, actions, say, later } = home();
  await actions.remove(folder, 'delete', say);
  assert.ok(!fs.existsSync(folder));
  const [kept] = registry.removed();
  assert.ok(fs.existsSync(path.join(kept.trashedFolder, 'content', 'page.json')), 'its folder in the trash');
  later(3);
  assert.deepStrictEqual(actions.removed(), [{ root: folder, name: 'Bistro', storage: 'git', removedAt: kept.removedAt, daysLeft: KEEP_DAYS - 3 }]);
  await actions.restore(folder);
  assert.ok(fs.existsSync(path.join(folder, 'content', 'page.json')));
  assert.deepStrictEqual(registry.list().map((s) => s.name).sort(), ['Bistro', 'Cafe']);
  assert.strictEqual(registry.list().find((s) => s.name === 'Bistro').trashedFolder, undefined);
  await actions.remove(folder, 'delete');
  fs.mkdirSync(folder, { recursive: true });
  await assert.rejects(actions.restore(folder), { code: 'folder_taken' });
  await actions.purge(folder, say);
  assert.deepStrictEqual(deleted, ['ana/bistro']);
  assert.deepStrictEqual(said.map(([code]) => code), ['trashingFolder', 'deletingRepo', 'githubCode']);
  assert.strictEqual(said[2][1].scope, 'delete_repo');
  assert.deepStrictEqual([registry.removed(), fs.readdirSync(path.join(dir, 'trash'))], [[], []]);
  await assert.rejects(actions.purge(folder), { code: 'unknown_site' });
});

test('site trash: a Drive site goes to Drive\'s trash, comes back, or is deleted there; old ones expire', async () => {
  const { drive, registry, actions, folder, later } = home();
  const inDrive = async () => (await drive.listFolder('TOP')).map((f) => f.id);
  await actions.remove('R1', 'delete');
  assert.deepStrictEqual(await inDrive(), []);
  await actions.restore('R1');
  assert.deepStrictEqual(await inDrive(), ['R1']);
  await actions.remove('R1', 'delete');
  await actions.purge('R1');
  await assert.rejects(drive.untrashFile('R1'), /not in the trash/);
  await actions.remove(folder, 'delete');
  later(KEEP_DAYS - 1);
  await actions.expire();
  assert.strictEqual(registry.removed().length, 1, 'still within its days');
  later(2);
  assert.strictEqual(actions.removed()[0].daysLeft, 0);
  await actions.expire();
  assert.deepStrictEqual(registry.removed(), []);
});

test('site trash: a repository deleted through GitHub\'s API, with a sign-in asked for that alone', async () => {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push([init.method || 'GET', String(url), init.body ? String(init.body) : '']);
    if (String(url).includes('device/code')) return { json: async () => ({ device_code: 'D', user_code: 'AB-12', verification_uri: 'https://github.com/login/device', interval: 0 }) };
    if (String(url).includes('access_token')) return { json: async () => ({ access_token: 'T' }) };
    return { ok: init.method === 'DELETE' && String(url).endsWith('/gone') ? false : true, status: String(url).endsWith('/gone') ? 404 : 204, json: async () => ({}) };
  };
  const once = githubOnce({ clientId: 'CID', openUrl: () => {}, scope: 'delete_repo', signIn: (args) => signInWithCode({ ...args, fetch, sleep: async () => {} }), makeGitHub: ({ token }) => createGitHub({ token, fetch }) });
  await once(() => {}, (github) => github.deleteRepo('ana', 'bistro'));
  await once(() => {}, (github) => github.deleteRepo('ana', 'gone'));
  assert.ok(calls.some(([m, u, b]) => m === 'POST' && u.includes('device/code') && b.includes('scope=delete_repo')));
  assert.ok(calls.some(([m, u]) => m === 'DELETE' && u.endsWith('/repos/ana/bistro')));
  await assert.rejects(githubOnce({ clientId: null, openUrl: () => {} })(() => {}, async () => {}), { code: 'no_github_client' });
});
