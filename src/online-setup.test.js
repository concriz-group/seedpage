'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { githubSession, createOnline } = require('./online-setup');
const { readSecret, writeSecret } = require('./local-secrets');

test('githubSession: signs in with a code once, keeps the token, drops one GitHub refuses', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gh-')), 'github.json');
  const said = [];
  const opened = [];
  let signIns = 0;
  const signIn = async ({ clientId, show }) => (signIns += 1, show({ code: 'ABCD-1234', url: 'https://github.com/login/device' }), `TOKEN-${clientId}`);
  const session = githubSession({ clientId: 'CID', file, openUrl: (u) => opened.push(u), signIn, makeGitHub: ({ token }) => ({ token }) });
  const say = (code, params) => said.push([code, params]);
  assert.strictEqual(await session(say, async (gh) => gh.token), 'TOKEN-CID');
  assert.strictEqual(await session(say, async (gh) => gh.token), 'TOKEN-CID');
  assert.strictEqual(signIns, 1, 'the token is kept');
  assert.deepStrictEqual([said, opened], [[['githubCode', { code: 'ABCD-1234', url: 'https://github.com/login/device' }]], ['https://github.com/login/device']]);
  await assert.rejects(() => session(say, async () => { throw Object.assign(new Error('Bad credentials'), { status: 401 }); }), /Bad credentials/);
  assert.strictEqual(signIns, 2, 'a kept token refused: signed in again once, in the same step');
  assert.deepStrictEqual(readSecret(file), {}, 'a refused token is dropped');
  writeSecret(file, { token: 'OLD' });
  const used = [];
  assert.strictEqual(await session(say, async (gh) => { used.push(gh.token); if (gh.token === 'OLD') throw Object.assign(new Error('Bad credentials'), { status: 401 }); return 'done'; }), 'done');
  assert.deepStrictEqual(used, ['OLD', 'TOKEN-CID']);
  assert.strictEqual(readSecret(file).token, 'TOKEN-CID');
  await assert.rejects(() => session(say, async () => { throw Object.assign(new Error('boom'), { status: 500 }); }));
  assert.strictEqual(readSecret(file).token, 'TOKEN-CID', 'other errors keep the token');
  writeSecret(file, {});
  await assert.rejects(() => githubSession({ clientId: null, file, openUrl: () => {} })(say, async () => {}), { code: 'no_github_client' });
});

test('createOnline: the site goes online with the address written through the Google setup', async () => {
  const addresses = [];
  const github = { login: async () => 'ana', repo: async () => null, createRepo: async () => {}, publish: async () => 'C', enablePages: async () => '', setPagesDomain: async () => {}, pagesBuild: async () => 'built' };
  const online = createOnline({
    files: {},
    setupOf: () => ({ getSetting: async () => current, setSetting: async (root, key, value) => addresses.push([root, key, value]) }),
    buildDrive: async () => [],
    session: async (say, work) => work(github),
  });
  let current = '';
  const out = await online({ root: 'ROOT', name: 'Bistro' });
  assert.deepStrictEqual([out.url, addresses], ['https://ana.github.io/bistro/', [['ROOT', 'domain', 'https://ana.github.io/bistro']]]);
  // the site's own domain, read from its settings, is kept
  current = 'https://bistro.com';
  const own = await online({ root: 'ROOT', name: 'Bistro', github: { owner: 'ana', repo: 'bistro' } });
  assert.deepStrictEqual([own.url, own.dns.length, addresses.at(-1)], ['https://bistro.com/', 5, ['ROOT', 'domain', 'https://bistro.com']]);
});

test('createOnline: a site kept on GitHub writes its address in its folder and is published into its own repository', async () => {
  const set = [];
  const built = [];
  const published = [];
  const github = { login: async () => 'ana', repo: async () => null, createRepo: async () => { throw new Error('not again'); }, publish: async (args) => (published.push(args.repo), 'C'), enablePages: async () => '', setPagesDomain: async () => {}, pagesBuild: async () => 'built' };
  const online = createOnline({
    files: {},
    setupOf: () => { throw new Error('no Google'); },
    buildFolder: async (dir) => (built.push(dir), []),
    session: async (say, work) => work(github, 'tok'),
    setFolder: async (args) => set.push(args),
    readFolder: (dir) => (dir === '/home/sites/bistro' ? '' : 'wrong'),
  });
  const out = await online({ root: '/home/sites/bistro', folder: '/home/sites/bistro', name: 'Bistro', github: { owner: 'ana', repo: 'bistro' } });
  assert.strictEqual(out.url, 'https://ana.github.io/bistro/');
  assert.deepStrictEqual(set, [{ dir: '/home/sites/bistro', token: 'tok', url: 'https://ana.github.io/bistro' }]);
  assert.deepStrictEqual([built, published], [['/home/sites/bistro'], ['bistro']]);
});

test('createOnline: a site only on this computer is moved first, nothing sent anywhere', async () => {
  let used = false;
  const online = createOnline({ files: {}, setupOf: () => ({}), buildDrive: async () => [], githubClient: 'c', openUrl: () => {}, session: () => ((used = true), null) });
  await assert.rejects(() => online({ name: 'Local', root: '/s/l', folder: '/s/l' }), { code: 'move_first' });
  assert.strictEqual(used, false);
});

test('githubSession: work that needs private repositories asks a wider sign-in once, saying why, and keeps it', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gh-')), 'github.json');
  writeSecret(file, { token: 'PUBLIC' });
  const said = [];
  const scopes = [];
  const signIn = async ({ scope, show }) => (scopes.push(scope), show({ code: 'C', url: 'u' }), `TOKEN-${scope}`);
  const session = githubSession({ clientId: 'CID', file, openUrl: () => {}, signIn, makeGitHub: ({ token }) => ({ token }) });
  const say = (code, params) => said.push(code);
  assert.strictEqual(await session(say, async (gh) => gh.token), 'PUBLIC', 'a token kept from before serves public work');
  assert.strictEqual(await session(say, async (gh) => gh.token, { scope: 'repo' }), 'TOKEN-repo');
  assert.deepStrictEqual([scopes, said], [['repo'], ['githubPrivate', 'githubCode']]);
  assert.deepStrictEqual(readSecret(file), { token: 'TOKEN-repo', scope: 'repo' });
  assert.strictEqual(await session(say, async (gh) => gh.token, { scope: 'repo' }), 'TOKEN-repo');
  assert.strictEqual(await session(say, async (gh) => gh.token), 'TOKEN-repo', 'the wider sign-in serves public work too');
  assert.strictEqual(scopes.length, 1);
});

test('createOnline: a site with private sources is published into its public pages repository only', async () => {
  const set = [];
  const published = [];
  const scopes = [];
  const github = { login: async () => 'ana', repo: async () => null, createRepo: async () => { throw new Error('made with the site'); }, publish: async (args) => (published.push(`${args.owner}/${args.repo}`), 'C'), enablePages: async () => '', setPagesDomain: async () => {}, pagesBuild: async () => 'built' };
  const online = createOnline({
    files: {},
    setupOf: () => { throw new Error('no Google'); },
    buildFolder: async () => [],
    session: async (say, work, options) => (scopes.push(options?.scope || null), work(github, 'tok')),
    setFolder: async (args) => set.push(args),
  });
  const site = { root: '/s/m', folder: '/s/m', name: 'Menu', folderUrl: 'https://github.com/ana/menu-source', sources: { owner: 'ana', repo: 'menu-source', private: true }, pages: { owner: 'ana', repo: 'menu' } };
  const out = await online(site);
  assert.deepStrictEqual([out.owner, out.repo, out.url], ['ana', 'menu', 'https://ana.github.io/menu/']);
  assert.deepStrictEqual(published, ['ana/menu'], 'never the sources repository');
  assert.deepStrictEqual(set.map((s) => s.url), ['https://ana.github.io/menu'], 'the address written in the sources, sent to their private repository');
  assert.deepStrictEqual(scopes, ['repo']);
});

const { createCloudflare } = require('./cloudflare');
const { cloudflareSession } = require('./cloudflare-session');
const { createFakeCloudflare } = require('../fixtures/cloudflare-fake');

async function cloudflareFor(token = 'test-token') {
  const fake = createFakeCloudflare();
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cf-')), 'cloudflare.json');
  const cloudflare = cloudflareSession({ file, makeCloudflare: ({ token: t }) => createCloudflare({ token: t, fetch: fake.fetch }) });
  if (token) await cloudflare.connect(token);
  return { fake, cloudflare };
}
const noGitHub = async () => {
  throw new Error('no GitHub');
};

test('createOnline: a Drive site goes online on Cloudflare Pages without GitHub', async () => {
  const { fake, cloudflare } = await cloudflareFor();
  const addresses = [];
  const online = createOnline({ files: {}, setupOf: () => ({ setSetting: async (root, key, value) => addresses.push([root, key, value]) }), buildDrive: async () => [{ path: '/index.html', content: 'hi' }], session: noGitHub, cloudflare });
  const out = await online({ root: 'ROOT', name: 'Bistro' }, () => {}, { host: 'cloudflare-pages' });
  assert.deepStrictEqual(out, { host: 'cloudflare-pages', project: 'bistro', account: 'acc1', url: 'https://bistro.pages.dev/' });
  assert.deepStrictEqual(addresses, [['ROOT', 'domain', 'https://bistro.pages.dev']]);
  assert.strictEqual(fake.served('acc1', 'bistro')['/index.html'], 'hi');
});

test('createOnline: a site kept on GitHub goes on Cloudflare with its address sent to its sources', async () => {
  const { cloudflare } = await cloudflareFor();
  const set = [];
  const online = createOnline({ files: {}, setupOf: () => { throw new Error('no Google'); }, buildFolder: async () => [{ path: '/index.html', content: 'x' }], session: async (say, work, options) => work({ publish: () => { throw new Error('not GitHub Pages'); } }, `tok-${options?.scope || 'public'}`), setFolder: async (args) => set.push(args), cloudflare });
  const site = { root: '/s/m', folder: '/s/m', name: 'Menu', sources: { owner: 'ana', repo: 'menu-source', private: true } };
  const out = await online(site, () => {}, { host: 'cloudflare-pages' });
  assert.strictEqual(out.url, 'https://menu.pages.dev/');
  assert.deepStrictEqual(set, [{ dir: '/s/m', token: 'tok-repo', url: 'https://menu.pages.dev' }]);
});

test('createOnline: Cloudflare without a kept token asks for one before anything else', async () => {
  const { cloudflare } = await cloudflareFor(null);
  const online = createOnline({ files: {}, setupOf: () => { throw new Error('nothing written'); }, buildDrive: async () => [], session: noGitHub, cloudflare });
  await assert.rejects(online({ root: 'R', name: 'B' }, () => {}, { host: 'cloudflare-pages' }), { code: 'cloudflare_token_needed' });
  const none = createOnline({ files: {}, setupOf: () => ({}), buildDrive: async () => [], session: noGitHub });
  await assert.rejects(none({ root: 'R', name: 'B' }, () => {}, { host: 'cloudflare-pages' }), { code: 'cloudflare_token_needed' });
  await assert.rejects(none({ root: 'R', name: 'B' }, () => {}, { host: 'netlify' }), { code: 'unknown_host' });
});

test('createOnline: switching from GitHub Pages to Cloudflare publishes only there and says what was left', async () => {
  const { cloudflare } = await cloudflareFor();
  const said = [];
  const online = createOnline({ files: {}, setupOf: () => ({ setSetting: async () => {} }), buildDrive: async () => [{ path: '/index.html', content: 'x' }], session: noGitHub, cloudflare });
  const site = { root: 'R', name: 'Bistro', github: { owner: 'ana', repo: 'bistro' }, url: 'https://ana.github.io/bistro/' };
  const out = await online(site, (code, params) => said.push([code, params]), { host: 'cloudflare-pages' });
  assert.deepStrictEqual([out.host, out.url, out.left], ['cloudflare-pages', 'https://bistro.pages.dev/', 'https://ana.github.io/bistro/']);
  assert.deepStrictEqual(said.at(-1), ['switched', { from: 'github-pages', left: 'https://ana.github.io/bistro/' }]);
});

test('createOnline: a switch that fails on the new host puts the old address back', async () => {
  const { cloudflare, fake } = await cloudflareFor();
  fake.failing.add('/accounts/acc1/pages/projects/bistro/deployments');
  const addresses = [];
  const online = createOnline({ files: {}, setupOf: () => ({ setSetting: async (root, key, value) => addresses.push(value) }), buildDrive: async () => [{ path: '/index.html', content: 'x' }], session: noGitHub, cloudflare });
  const site = { root: 'R', name: 'Bistro', github: { owner: 'ana', repo: 'bistro' }, url: 'https://ana.github.io/bistro/' };
  await assert.rejects(online(site, () => {}, { host: 'cloudflare-pages' }), { code: 'cloudflare_failed' });
  assert.deepStrictEqual(addresses, ['https://bistro.pages.dev', 'https://ana.github.io/bistro']);
  // a first publish that fails has no old address to put back
  addresses.length = 0;
  fake.failing.add('/accounts/acc1/pages/projects/menu/deployments');
  await assert.rejects(online({ root: 'R2', name: 'Menu' }, () => {}, { host: 'cloudflare-pages' }), { code: 'cloudflare_failed' });
  assert.deepStrictEqual(addresses, ['https://menu.pages.dev']);
});

test('createOnline: a site on Cloudflare publishes there again without naming the host', async () => {
  const { cloudflare } = await cloudflareFor();
  const online = createOnline({ files: {}, setupOf: () => ({ setSetting: async () => {} }), buildDrive: async () => [{ path: '/index.html', content: 'x' }], session: noGitHub, cloudflare });
  const first = await online({ root: 'R', name: 'Bistro' }, () => {}, { host: 'cloudflare-pages' });
  const again = await online({ root: 'R', name: 'Bistro', host: 'cloudflare-pages', cloudflare: { project: first.project, account: first.account }, url: first.url });
  assert.deepStrictEqual([again.host, again.url, again.left], ['cloudflare-pages', first.url, undefined]);
});
