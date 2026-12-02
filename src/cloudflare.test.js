'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createCloudflare, fileHash, buckets } = require('./cloudflare');
const { createFakeCloudflare } = require('../fixtures/cloudflare-fake');

const site = () => [
  { path: '/index.html', content: '<h1>Home</h1>' },
  { path: '/about/index.html', content: '<h1>About</h1>' },
  { path: '/assets/logo.png', content: Buffer.from([1, 2, 3]), binary: true },
  { path: '/_headers', content: '/*\n  X-Content-Type-Options: nosniff\n' },
  { path: '/_redirects', content: '/old /new 301\n' },
];

test('fileHash: BLAKE3 of the base64 text and the extension, 32 hex characters', () => {
  // "abc" in base64 is "YWJj"; with no extension the key is BLAKE3("YWJj")
  assert.strictEqual(fileHash('/LICENSE', 'abc'), require('../fixtures/cloudflare-fake').createFakeCloudflare().hashOf('YWJj', '/LICENSE'));
  assert.match(fileHash('/index.html', '<h1>x</h1>'), /^[0-9a-f]{32}$/);
  assert.notStrictEqual(fileHash('/a.html', 'x'), fileHash('/a.css', 'x'), 'the extension counts');
  assert.strictEqual(fileHash('/a.txt', 'abc'), fileHash('/b/c.txt', Buffer.from('abc')), 'text and bytes alike');
});

test('the token, its accounts and a project', async () => {
  const fake = createFakeCloudflare();
  const cf = createCloudflare({ token: 'test-token', fetch: fake.fetch });
  assert.strictEqual(await cf.verify(), true);
  assert.deepStrictEqual(await cf.accounts(), [{ id: 'acc1', name: "Ana's account" }]);
  assert.strictEqual(await cf.project('acc1', 'bistro'), null);
  assert.deepStrictEqual(await cf.createProject('acc1', 'bistro'), { name: 'bistro', subdomain: 'bistro.pages.dev' });
  assert.deepStrictEqual(await cf.project('acc1', 'bistro'), { name: 'bistro', subdomain: 'bistro.pages.dev' });
});

test('refusals carry a code: a token not valid, one without Pages, anything else', async () => {
  const fake = createFakeCloudflare({ tokens: { weak: { accounts: [{ id: 'acc1', name: 'A' }], pages: false } } });
  await assert.rejects(createCloudflare({ token: 'nope', fetch: fake.fetch }).verify(), { code: 'cloudflare_token_invalid', status: 401 });
  await assert.rejects(createCloudflare({ token: 'weak', fetch: fake.fetch }).project('acc1', 'x'), { code: 'cloudflare_permission', status: 403 });
  fake.failing.add('/accounts/acc1/pages/projects');
  await assert.rejects(createCloudflare({ token: 'weak', fetch: fake.fetch }).createProject('acc1', 'x'), { code: 'cloudflare_failed', status: 500 });
});

test('deploy: every file the first time, then only what changed', async () => {
  const fake = createFakeCloudflare();
  const cf = createCloudflare({ token: 'test-token', fetch: fake.fetch });
  await cf.createProject('acc1', 'bistro');
  const progress = [];
  const first = await cf.deploy({ account: 'acc1', project: 'bistro', files: site(), say: (code, p) => progress.push([code, p]) });
  assert.deepStrictEqual({ sent: first.sent, total: first.total }, { sent: 3, total: 3 });
  const served = fake.served('acc1', 'bistro');
  assert.strictEqual(served['/index.html'], '<h1>Home</h1>', 'served: the hash is the one Cloudflare expects');
  assert.strictEqual(served['/about/index.html'], '<h1>About</h1>');
  assert.strictEqual(served['/_headers'], '/*\n  X-Content-Type-Options: nosniff\n', 'sent as a file, not an asset');
  assert.strictEqual(served['/_redirects'], '/old /new 301\n');
  assert.deepStrictEqual(progress.map(([c]) => c), ['cloudflareChecking', 'cloudflareUploading', 'cloudflareDeploying']);

  const changed = site().map((f) => (f.path === '/about/index.html' ? { ...f, content: '<h1>About us</h1>' } : f));
  const again = await cf.deploy({ account: 'acc1', project: 'bistro', files: changed });
  assert.deepStrictEqual({ sent: again.sent, total: again.total }, { sent: 1, total: 3 });
  assert.strictEqual(fake.served('acc1', 'bistro')['/about/index.html'], '<h1>About us</h1>');
  assert.strictEqual(fake.served('acc1', 'bistro')['/index.html'], '<h1>Home</h1>', 'kept from before');
});

test('deploy: a bucket that fails is tried again, three times at most', async () => {
  const fake = createFakeCloudflare();
  let fails = 2;
  const flaky = async (url, options) => {
    if (url.endsWith('/pages/assets/upload') && fails > 0) {
      fails -= 1;
      return { ok: false, status: 502, statusText: 'Bad Gateway', json: async () => ({}) };
    }
    return fake.fetch(url, options);
  };
  const cf = createCloudflare({ token: 'test-token', fetch: flaky });
  await cf.createProject('acc1', 'b');
  assert.strictEqual((await cf.deploy({ account: 'acc1', project: 'b', files: site() })).sent, 3);
  fails = 3;
  await assert.rejects(cf.deploy({ account: 'acc1', project: 'b', files: [{ path: '/new.html', content: 'n' }] }), { code: 'cloudflare_failed', status: 502 });
});

test('buckets: at most so many files and so many bytes in one upload', () => {
  const files = Array.from({ length: 5 }, (_, i) => ({ key: `k${i}`, size: 10 }));
  assert.deepStrictEqual(buckets(files, { files: 2, bytes: 100 }).map((b) => b.length), [2, 2, 1]);
  assert.deepStrictEqual(buckets(files, { files: 10, bytes: 25 }).map((b) => b.length), [2, 2, 1]);
  assert.deepStrictEqual(buckets([{ key: 'big', size: 500 }], { files: 10, bytes: 25 }).map((b) => b.length), [1], 'a file bigger than a bucket goes alone');
});
