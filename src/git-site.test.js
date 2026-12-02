'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const git = require('isomorphic-git');
const http = require('isomorphic-git/http/node');
const { createGitSite, createLocalSite, moveToGitHub, setFolderAddress, folderAddress, withAddress } = require('./git-site');
const { loadStarter } = require('./starter-files');
const { createFilesStore } = require('./files-store');
const { createGitRepo } = require('./git-repo');
const { build } = require('./pipeline');
const { startGitServer } = require('../fixtures/git-server');

/** GitHub as the wizard uses it, its repositories on the test server, made with a first commit. */
function fakeGitHub(server, { failOn = null, taken = {} } = {}) {
  const made = [];
  const kinds = {};
  const bares = {};
  return {
    made,
    kinds,
    login: async () => 'ana',
    repo: async (owner, name) => (made.includes(name) || made.includes(`${owner}/${name}`) || name === 'bistro-verde' ? { name, description: 'A site made with SeedPage' } : taken[name] || null),
    async isEmpty(owner, name) {
      if (taken[name]) return taken[name].empty;
      return (await git.log({ fs, gitdir: bares[name] }).catch(() => [])).length <= 1;
    },
    async createRepo(name, description, org, options = {}) {
      if (org && org !== 'acme') throw Object.assign(new Error('GitHub 404: Not Found'), { status: 404 });
      if (name === failOn) throw Object.assign(new Error('GitHub 500: boom'), { status: 500 });
      made.push(org ? `${org}/${name}` : name);
      kinds[name] = options.private ? 'private' : 'public';
      const bare = server.bare(name);
      bares[name] = bare;
      if (options.init === false) return bare;
      const seed = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-seed-'));
      await git.init({ fs, dir: seed, defaultBranch: 'main' });
      fs.writeFileSync(path.join(seed, 'README.md'), `# ${name}\n`);
      await git.add({ fs, dir: seed, filepath: 'README.md' });
      await git.commit({ fs, dir: seed, message: 'Initial commit', author: { name: 'GitHub', email: 'g@h' } });
      await git.push({ fs, http, dir: seed, url: server.url(name), ref: 'main', onAuth: () => ({ username: 'x', password: 'tok' }) });
      bares[name] = bare;
      return bare;
    },
  };
}

test('git site: a starter made as a new repository, its files sent, a folder of its own in SeedPage home', async (t) => {
  const server = await startGitServer();
  t.after(() => server.close());
  const github = fakeGitHub(server);
  const sitesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-sites-'));
  fs.mkdirSync(path.join(sitesDir, 'bistro-verde-2'));
  const pkg = loadStarter('restaurant');
  const steps = [];
  const site = await createGitSite({ github, token: 'tok', pkg, values: { name: 'Bistro Verde' }, images: pkg.photos, sitesDir, say: (code, params) => steps.push([code, params]), remoteOf: (owner, repo) => server.url(repo) });
  assert.deepStrictEqual(github.made, ['bistro-verde-2']);
  assert.deepStrictEqual(site, { dir: path.join(sitesDir, 'bistro-verde-2-2'), owner: 'ana', repo: 'bistro-verde-2', url: 'https://github.com/ana/bistro-verde-2' });
  assert.deepStrictEqual(steps.map(([code]) => code), ['creatingRepo', 'sendingSite']);
  assert.deepStrictEqual(steps[0][1], { repo: 'ana/bistro-verde-2', private: false });
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-copy-'));
  await git.clone({ fs, http, dir: copy, url: server.url('bistro-verde-2'), onAuth: () => ({ username: 'x', password: 'tok' }) });
  assert.ok(fs.existsSync(path.join(copy, 'content/pages/en/index.json')));
  assert.ok(fs.existsSync(path.join(copy, 'README.md')), 'on top of GitHub\'s first commit');
  const { report } = await build({ store: createFilesStore({ dir: site.dir }), images: { enabled: false } });
  assert.deepStrictEqual(report.warnings, []);

  await setFolderAddress({ dir: site.dir, token: 'tok', url: 'https://ana.github.io/bistro-verde-2' });
  fs.writeFileSync(path.join(site.dir, 'content/pages/en/index.json'), '{"title":"Changed","content":[]}\n');
  await createGitRepo({ dir: site.dir }).commit('Edit /en/');
  await setFolderAddress({ dir: site.dir, token: 'tok', url: 'https://ana.github.io/bistro-verde-2' });
  assert.strictEqual(await createGitRepo({ dir: site.dir }).ahead(), 0, 'a change not sent yet goes before publishing');
  const [last, before] = await git.log({ fs, dir: site.dir, depth: 2 });
  assert.deepStrictEqual([last.commit.message, before.commit.message], ['Edit /en/\n', 'Site address\n']);
  const { siteSettings } = require('./site-settings');
  assert.strictEqual(siteSettings(JSON.parse(fs.readFileSync(path.join(site.dir, 'conf/site.json'), 'utf8'))).settings.domain, 'https://ana.github.io/bistro-verde-2');
});

test('git site: the repository in an organization, or a clear error when GitHub refuses it', async (t) => {
  const server = await startGitServer();
  t.after(() => server.close());
  const github = fakeGitHub(server);
  const sitesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-sites-'));
  const pkg = loadStarter('restaurant');
  const steps = [];
  const site = await createGitSite({ github, token: 'tok', pkg, values: { name: 'Menu' }, owner: 'acme', images: pkg.photos, sitesDir, say: (code, params) => steps.push([code, params]), remoteOf: (owner, repo) => server.url(repo) });
  assert.deepStrictEqual(github.made, ['acme/menu']);
  assert.deepStrictEqual([site.owner, site.url], ['acme', 'https://github.com/acme/menu']);
  assert.deepStrictEqual(steps[0], ['creatingRepo', { repo: 'acme/menu', private: false }]);

  const own = await createGitSite({ github, token: 'tok', pkg, values: { name: 'Mine' }, owner: 'Ana', images: pkg.photos, sitesDir, remoteOf: (owner, repo) => server.url(repo) });
  assert.strictEqual(own.owner, 'ana', 'the account itself is not an organization');
  assert.strictEqual(github.made.at(-1), 'mine');

  await assert.rejects(
    () => createGitSite({ github, token: 'tok', pkg, values: { name: 'X' }, owner: 'other', images: pkg.photos, sitesDir, remoteOf: (owner, repo) => server.url(repo) }),
    (err) => err.code === 'github_owner' && err.details.owner === 'other'
  );
});

test('git site: the address row set, added, or left when it is already so', () => {
  assert.deepStrictEqual(withAddress({ site: [['key', 'value'], ['domain', 'a']] }, 'b').site, [['key', 'value'], ['domain', 'b']]);
  assert.deepStrictEqual(withAddress({}, 'b'), { site: [['key', 'value'], ['domain', 'b']] });
  assert.strictEqual(withAddress({ site: [['domain', 'b']] }, 'b'), null);
});

test('local site: a starter in a folder of its own with its first commit, nothing on GitHub', async () => {
  const sitesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-sites-'));
  fs.mkdirSync(path.join(sitesDir, 'bistro-verde'));
  const pkg = loadStarter('restaurant');
  const steps = [];
  const site = await createLocalSite({ pkg, values: { name: 'Bistro Verde' }, images: pkg.photos, sitesDir, say: (code) => steps.push(code) });
  assert.deepStrictEqual(site, { dir: path.join(sitesDir, 'bistro-verde-2') });
  assert.deepStrictEqual(steps, ['creatingFolder']);
  const repo = createGitRepo({ dir: site.dir });
  assert.strictEqual(await repo.hasRemote(), false);
  const log = await git.log({ fs, dir: site.dir });
  assert.deepStrictEqual(log.map((c) => c.commit.message.trim()), ['Start the site']);
  const { report } = await build({ store: createFilesStore({ dir: site.dir }), images: { enabled: false } });
  assert.deepStrictEqual(report.warnings, []);
});

test('git site, private sources: the pages repository public and empty of sources, the sources private', async (t) => {
  const server = await startGitServer();
  t.after(() => server.close());
  const github = fakeGitHub(server);
  const sitesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-sites-'));
  const pkg = loadStarter('restaurant');
  const steps = [];
  const site = await createGitSite({ github, token: 'tok', pkg, values: { name: 'Menu' }, visibility: 'private', images: pkg.photos, sitesDir, say: (code, params) => steps.push([code, params]), remoteOf: (owner, repo) => server.url(repo) });
  assert.deepStrictEqual(github.made, ['menu', 'menu-source'], 'the public one first: an organization that refuses SeedPage refuses before anything private is made');
  assert.deepStrictEqual(github.kinds, { menu: 'public', 'menu-source': 'private' });
  assert.deepStrictEqual(site, { dir: path.join(sitesDir, 'menu'), owner: 'ana', repo: 'menu-source', url: 'https://github.com/ana/menu-source', pages: 'menu', private: true });
  assert.deepStrictEqual(steps.map(([c, p]) => [c, p?.private]), [['creatingRepo', false], ['creatingRepo', true], ['sendingSite', undefined]]);
  const copy = (repo) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-copy-'));
    return git.clone({ fs, http, dir, url: server.url(repo), onAuth: () => ({ username: 'x', password: 'tok' }) }).then(() => fs.readdirSync(dir).sort());
  };
  assert.ok((await copy('menu-source')).includes('content'));
  assert.deepStrictEqual(await copy('menu'), ['.git', 'README.md'], 'no sources in the public repository');
});

test('git site, private sources: names checked before anything is made; repositories of a failed attempt reused', async (t) => {
  const server = await startGitServer();
  t.after(() => server.close());
  const pkg = loadStarter('restaurant');
  const sitesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-sites-'));
  const args = (github, extra) => ({ github, token: 'tok', pkg, values: { name: 'Menu' }, visibility: 'private', images: pkg.photos, sitesDir, remoteOf: (owner, repo) => server.url(repo), ...extra });
  const busy = fakeGitHub(server, { taken: { menu: { name: 'menu', description: 'Someone else', empty: false } } });
  await assert.rejects(() => createGitSite(args(busy, { pagesRepo: 'menu' })), (err) => err.code === 'repo_taken' && err.details.repo === 'ana/menu');
  await assert.rejects(() => createGitSite(args(busy, { pagesRepo: 'same', sourcesRepo: 'same' })), { code: 'same_repo' });
  assert.deepStrictEqual(busy.made, []);
  await assert.rejects(() => createGitSite(args(fakeGitHub(server), { owner: 'other' })), { code: 'github_owner' });

  const failing = fakeGitHub(server, { failOn: 'menu-source' });
  await assert.rejects(() => createGitSite(args(failing)), (err) => err.code === 'partial' && err.details.repos.join() === 'ana/menu');
  const retry = fakeGitHub(server, { taken: { menu: { name: 'menu', description: 'A site made with SeedPage', empty: true } } });
  const site = await createGitSite(args(retry, { pagesRepo: 'menu', sourcesRepo: 'menu-source' }));
  assert.deepStrictEqual(retry.made, ['menu-source'], 'the empty public repository made before is used again');
  assert.strictEqual(site.pages, 'menu');
});


test('move to GitHub: a site only on this computer sent with its whole history, the folder kept', async (t) => {
  const server = await startGitServer();
  t.after(() => server.close());
  const github = fakeGitHub(server);
  const sitesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-sites-'));
  const pkg = loadStarter('restaurant');
  const { dir } = await createLocalSite({ pkg, values: { name: 'Menu' }, images: pkg.photos, sitesDir });
  fs.writeFileSync(path.join(dir, 'content/pages/en/index.json'), '{"title":"Changed","content":[]}\n');
  await createGitRepo({ dir }).commit('Edit /en/');
  const steps = [];
  const out = await moveToGitHub({ github, token: 'tok', dir, title: 'Menu', visibility: 'private', say: (code) => steps.push(code), remoteOf: (owner, repo) => server.url(repo) });
  assert.deepStrictEqual(out, { owner: 'ana', repo: 'menu-source', url: 'https://github.com/ana/menu-source', pages: 'menu', private: true });
  assert.deepStrictEqual(github.kinds, { menu: 'public', 'menu-source': 'private' });
  assert.deepStrictEqual(steps, ['creatingRepo', 'creatingRepo', 'movingHistory']);
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-copy-'));
  await git.clone({ fs, http, dir: copy, url: server.url('menu-source'), onAuth: () => ({ username: 'x', password: 'tok' }) });
  assert.deepStrictEqual((await git.log({ fs, dir: copy })).map((c) => c.commit.message.trim()), ['Edit /en/', 'Start the site']);
  assert.strictEqual(await createGitRepo({ dir }).ahead(), 0);
});

test('folderAddress: the domain in conf/site.json, empty without one or without the file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'addr-'));
  assert.strictEqual(folderAddress(dir), '');
  fs.mkdirSync(path.join(dir, 'conf'));
  fs.writeFileSync(path.join(dir, 'conf', 'site.json'), JSON.stringify({ site: [['key', 'value'], ['name', 'x']] }));
  assert.strictEqual(folderAddress(dir), '');
  fs.writeFileSync(path.join(dir, 'conf', 'site.json'), JSON.stringify({ site: [['key', 'value'], ['domain', 'https://seedpage.uk']] }));
  assert.strictEqual(folderAddress(dir), 'https://seedpage.uk');
});
