'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createGitHub, GitHubError, blobSha } = require('./github');
const { createFakeGitHub } = require('../fixtures/github-fake');

test('blobSha: the id git gives the content', () => {
  assert.strictEqual(blobSha('hello\n'), 'ce013625030ba8dba906f756967f9e9ca394464a');
  assert.strictEqual(blobSha(Buffer.from('hello\n')), 'ce013625030ba8dba906f756967f9e9ca394464a');
});

test('createGitHub: the account, a repository, its site in docs/ as one commit, Pages', async () => {
  const gh = createFakeGitHub();
  const api = createGitHub({ token: 'TOKEN', fetch: gh.fetch });
  assert.strictEqual(await api.login(), 'ana');
  assert.strictEqual(await api.repo('ana', 'bistro'), null);
  await api.createRepo('bistro', 'made by SeedPage');
  assert.strictEqual((await api.repo('ana', 'bistro')).description, 'made by SeedPage');

  const first = await api.publish({ owner: 'ana', repo: 'bistro', files: [{ path: '/index.html', content: '<h1>Hi</h1>' }, { path: '/img/a.png', content: Buffer.from([1, 2]), binary: true }], message: 'Publish' });
  assert.ok(first);
  assert.deepStrictEqual(Object.keys(gh.filesOf('ana/bistro')).sort(), ['README.md', 'docs/img/a.png', 'docs/index.html']);
  assert.strictEqual(gh.filesOf('ana/bistro')['docs/index.html'], '<h1>Hi</h1>');

  gh.calls.length = 0;
  const second = await api.publish({ owner: 'ana', repo: 'bistro', files: [{ path: '/index.html', content: '<h1>Hi</h1>' }, { path: '/about/index.html', content: 'About' }], message: 'Publish' });
  assert.ok(second && second !== first);
  assert.strictEqual(gh.calls.filter((c) => c.endsWith('/git/blobs')).length, 1, 'only the new file is uploaded');
  assert.deepStrictEqual(Object.keys(gh.filesOf('ana/bistro')).sort(), ['README.md', 'docs/about/index.html', 'docs/index.html'], 'a file the site no longer has goes');
  assert.strictEqual(await api.publish({ owner: 'ana', repo: 'bistro', files: [{ path: '/index.html', content: '<h1>Hi</h1>' }, { path: '/about/index.html', content: 'About' }], message: 'Publish' }), null, 'nothing changed');

  assert.strictEqual(await api.pagesBuild('ana', 'bistro'), null);
  assert.strictEqual(await api.enablePages({ owner: 'ana', repo: 'bistro' }), 'https://ana.github.io/bistro/');
  assert.strictEqual(await api.enablePages({ owner: 'ana', repo: 'bistro' }), 'https://ana.github.io/bistro/', 'already on');
  assert.strictEqual(await api.pagesBuild('ana', 'bistro'), 'built');
  await api.rebuildPages('ana', 'bistro');
  assert.ok(gh.calls.includes('POST /repos/ana/bistro/pages/builds'), 'a new Pages build asked for');

  await api.setPagesDomain({ owner: 'ana', repo: 'bistro', domain: 'bistro.com' });
  assert.deepStrictEqual([gh.repos.get('ana/bistro').pages.cname, gh.repos.get('ana/bistro').pages.https_enforced], ['bistro.com', undefined], 'HTTPS waits for the certificate');
  gh.repos.get('ana/bistro').pages.certified = true;
  await api.setPagesDomain({ owner: 'ana', repo: 'bistro', domain: 'bistro.com' });
  assert.strictEqual(gh.repos.get('ana/bistro').pages.https_enforced, true);
  await api.setPagesDomain({ owner: 'ana', repo: 'bistro', domain: null });
  assert.strictEqual(gh.repos.get('ana/bistro').pages.cname, null);
  await assert.rejects(() => api.setPagesDomain({ owner: 'ana', repo: 'none', domain: 'x.com' }), { status: 404 });
});

test('createGitHub: errors carry GitHub\'s status and message', async () => {
  const gh = createFakeGitHub();
  const api = createGitHub({ token: 'WRONG', fetch: gh.fetch });
  await assert.rejects(() => api.login(), (err) => err instanceof GitHubError && err.status === 401 && /Bad credentials/.test(err.message));
  const good = createGitHub({ token: 'TOKEN', fetch: gh.fetch });
  await good.createRepo('x', '');
  await assert.rejects(() => good.createRepo('x', ''), { status: 422 });
  const odd = createGitHub({ token: 'T', fetch: async () => ({ ok: false, status: 500, statusText: 'Server Error', json: async () => { throw new Error('not json'); } }) });
  await assert.rejects(() => odd.login(), /GitHub 500: Server Error/);
  const empty = createGitHub({ token: 'T', fetch: async () => ({ ok: true, status: 204, json: async () => ({}) }) });
  assert.deepStrictEqual(await empty.request('DELETE', '/x'), {});
});

test('createGitHub: a repository in an organization the account belongs to', async () => {
  const gh = createFakeGitHub({ orgs: ['acme'] });
  const api = createGitHub({ token: 'TOKEN', fetch: gh.fetch });
  await api.createRepo('site', 'made by SeedPage', 'acme');
  assert.strictEqual((await api.repo('acme', 'site')).description, 'made by SeedPage');
  assert.strictEqual(await api.repo('ana', 'site'), null);
  await assert.rejects(() => api.createRepo('site', '', 'other'), { status: 404 });
});

test('createGitHub: a private or empty repository on request; whether one is still empty', async () => {
  const gh = createFakeGitHub({ orgs: ['acme'] });
  const api = createGitHub({ token: 'TOKEN', fetch: gh.fetch });
  await api.createRepo('site', 'made by SeedPage');
  await api.createRepo('site-source', 'made by SeedPage', 'acme', { private: true, init: false });
  assert.strictEqual((await api.repo('ana', 'site')).private, false);
  assert.strictEqual((await api.repo('acme', 'site-source')).private, true);
  assert.strictEqual(await api.isEmpty('acme', 'site-source'), true, 'no commit at all');
  assert.strictEqual(await api.isEmpty('ana', 'site'), true, 'only GitHub\'s first commit');
  await api.publish({ owner: 'ana', repo: 'site', files: [{ path: '/index.html', content: 'x' }], message: 'Publish' });
  assert.strictEqual(await api.isEmpty('ana', 'site'), false);
  await assert.rejects(() => api.isEmpty('ana', 'nope'), { status: 404 });
});
