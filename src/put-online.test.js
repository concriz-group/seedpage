'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { putOnline, freeName } = require('./put-online');
const { createGitHub } = require('./github');
const { createFakeGitHub } = require('../fixtures/github-fake');

const setup = () => {
  const gh = createFakeGitHub({ login: 'Ana' });
  return { gh, github: createGitHub({ token: 'TOKEN', fetch: gh.fetch }) };
};

test('freeName: the site name as a repository name, numbered when taken', async () => {
  const { github } = setup();
  assert.strictEqual(await freeName(github, 'Ana', 'Bistrô Verde'), 'bistro-verde');
  await github.createRepo('bistro-verde', '');
  await github.createRepo('bistro-verde-2', '');
  assert.strictEqual(await freeName(github, 'Ana', 'Bistrô Verde'), 'bistro-verde-3');
  assert.strictEqual(await freeName(github, 'Ana', '!!!'), 'site');
});

test('putOnline: a repository, the address in site.config, the build, Pages, then the address', async () => {
  const { gh, github } = setup();
  const said = [];
  const addresses = [];
  const out = await putOnline({
    site: { root: 'ROOT', name: 'Bistrô Verde' },
    github,
    setAddress: async (url) => addresses.push(url),
    buildSite: async (root) => [{ path: '/index.html', content: `site of ${root}` }],
    say: (code, params) => said.push(params ? [code, params] : code),
    sleep: async () => {},
  });
  assert.deepStrictEqual({ ...out, commit: typeof out.commit }, { owner: 'Ana', repo: 'bistro-verde', url: 'https://ana.github.io/bistro-verde/', commit: 'string' });
  assert.deepStrictEqual(addresses, ['https://ana.github.io/bistro-verde']);
  assert.deepStrictEqual(gh.filesOf('Ana/bistro-verde')['docs/index.html'], 'site of ROOT');
  assert.ok('docs/.nojekyll' in gh.filesOf('Ana/bistro-verde'));
  assert.deepStrictEqual(gh.repos.get('Ana/bistro-verde').pages.source, { branch: 'main', path: '/docs' });
  assert.deepStrictEqual(said, [['creatingRepo', { repo: 'Ana/bistro-verde' }], ['settingAddress', { url: 'https://ana.github.io/bistro-verde/' }], 'building', ['uploading', { count: 1 }], 'enablingPages', 'waitingPages']);

  const again = await putOnline({ site: { root: 'ROOT', name: 'Bistrô Verde', github: { owner: 'Ana', repo: 'bistro-verde' } }, github, setAddress: async () => {}, buildSite: async () => [{ path: '/index.html', content: 'new' }], sleep: async () => {} });
  assert.strictEqual(again.repo, 'bistro-verde', 'the same repository the next time');
  assert.strictEqual(gh.filesOf('Ana/bistro-verde')['docs/index.html'], 'new');
});

test('putOnline: waits while Pages builds, stops when it fails', async () => {
  const states = ['building', null, 'built'];
  const waits = [];
  const github = { login: async () => 'ana', repo: async () => null, createRepo: async () => {}, publish: async () => 'C', enablePages: async () => '', setPagesDomain: async () => {}, pagesBuild: async () => states.shift() };
  await putOnline({ site: { root: 'R', name: 'x' }, github, setAddress: async () => {}, buildSite: async () => [], sleep: async (ms) => waits.push(ms) });
  assert.deepStrictEqual(waits, [5000, 5000]);
  // a build GitHub failed (one of several pushed close together fails at once): built again, twice at most
  const rebuilds = [];
  const failing = { ...github, pagesBuild: async () => 'errored', rebuildPages: async (owner, repo) => rebuilds.push(`${owner}/${repo}`) };
  await assert.rejects(() => putOnline({ site: { root: 'R', name: 'x' }, github: failing, setAddress: async () => {}, buildSite: async () => [], sleep: async () => {} }), { code: 'pages_failed' });
  assert.deepStrictEqual(rebuilds, ['ana/x', 'ana/x']);
  const once = ['errored', 'building', 'built'];
  const recovering = { ...failing, pagesBuild: async () => once.shift() };
  const back = await putOnline({ site: { root: 'R', name: 'x' }, github: recovering, setAddress: async () => {}, buildSite: async () => [], sleep: async () => {} });
  assert.strictEqual(back.url, 'https://ana.github.io/x/', 'published after a build again');
  assert.strictEqual(rebuilds.length, 3);
  const slow = { ...github, pagesBuild: async () => 'building' };
  const out = await putOnline({ site: { root: 'R', name: 'x' }, github: slow, setAddress: async () => {}, buildSite: async () => [], sleep: async () => {}, attempts: 2 });
  assert.strictEqual(out.url, 'https://ana.github.io/x/', 'gives up waiting but the site is on its way');
});

test('putOnline: a site\'s own domain is kept: CNAME, the domain on Pages, the DNS records to create', async () => {
  const { gh, github } = setup();
  await github.createRepo('seedpage-site', '');
  const said = [];
  const addresses = [];
  const site = { root: 'ROOT', name: 'SeedPage', github: { owner: 'Ana', repo: 'seedpage-site' } };
  const publish = (currentAddress) => putOnline({ site, github, currentAddress, setAddress: async (url) => addresses.push(url), buildSite: async () => [{ path: '/index.html', content: 'hi' }], say: (code, params) => said.push([code, params]), sleep: async () => {} });

  const out = await publish('https://seedpage.uk/');
  assert.strictEqual(out.url, 'https://seedpage.uk/');
  assert.strictEqual(out.dns.length, 5);
  assert.deepStrictEqual(out.dnsNote, { code: said.at(-1)[0], params: said.at(-1)[1] });
  assert.deepStrictEqual(addresses, ['https://seedpage.uk']);
  assert.strictEqual(gh.filesOf('Ana/seedpage-site')['docs/CNAME'], 'seedpage.uk\n');
  assert.strictEqual(gh.repos.get('Ana/seedpage-site').pages.cname, 'seedpage.uk');
  assert.deepStrictEqual(said.at(-1), ['dnsApex', { domain: 'seedpage.uk', addresses: '185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153', account: 'ana.github.io' }]);

  said.length = 0;
  await publish('https://www.seedpage.uk');
  assert.deepStrictEqual(said.at(-1), ['dnsSub', { domain: 'www.seedpage.uk', account: 'ana.github.io' }]);

  // back to GitHub's address: no CNAME, no domain on Pages
  const back = await publish('');
  assert.strictEqual(back.url, 'https://ana.github.io/seedpage-site/');
  assert.strictEqual(back.dns, undefined);
  assert.ok(!('docs/CNAME' in gh.filesOf('Ana/seedpage-site')));
  assert.strictEqual(gh.repos.get('Ana/seedpage-site').pages.cname, null);
});

test('putOnline: an address with a path cannot be an own domain on GitHub Pages: nothing is sent', async () => {
  const { gh, github } = setup();
  const sent = [];
  await assert.rejects(() => putOnline({ site: { root: 'R', name: 'x' }, github, currentAddress: 'https://example.com/site', setAddress: async (u) => sent.push(u), buildSite: async () => [], sleep: async () => {} }), { code: 'own_domain_path' });
  assert.deepStrictEqual([sent, gh.repos.size], [[], 0]);
});

test('putOnline: a domain GitHub refuses (taken by another repository) is said with GitHub\'s reason', async () => {
  const github = { login: async () => 'ana', repo: async () => ({}), createRepo: async () => {}, publish: async () => 'C', enablePages: async () => '', pagesBuild: async () => 'built', setPagesDomain: async () => { throw Object.assign(new Error('The CNAME is already taken'), { status: 400 }); } };
  await assert.rejects(() => putOnline({ site: { root: 'R', name: 'x', github: { owner: 'ana', repo: 'x' } }, github, currentAddress: 'https://x.com', setAddress: async () => {}, buildSite: async () => [], sleep: async () => {} }), (err) => err.code === 'pages_domain_refused' && err.details.domain === 'x.com' && /already taken/.test(err.details.message));
});
