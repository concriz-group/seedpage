'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { putOnCloudflare, pagesLimits, LIMITS } = require('./cloudflare-online');
const { createCloudflare } = require('./cloudflare');
const { createFakeCloudflare } = require('../fixtures/cloudflare-fake');

const built = (extra = []) => [{ path: '/index.html', content: '<h1>Bistro</h1>' }, { path: '/_headers', content: '/*\n  X-Frame-Options: DENY\n' }, ...extra];

function setup(options) {
  const fake = createFakeCloudflare(options);
  const cloudflare = createCloudflare({ token: 'test-token', fetch: fake.fetch });
  const said = [];
  const addresses = [];
  return { fake, cloudflare, said, addresses, say: (code, params) => said.push([code, params]), setAddress: async (url) => addresses.push(url) };
}

test('pagesLimits: too many files or a file too big stop; header rules over the limit warn', () => {
  assert.deepStrictEqual(pagesLimits(built()), { problems: [], warnings: [] });
  const many = Array.from({ length: LIMITS.files + 1 }, (_, i) => ({ path: `/p${i}.html`, content: '' }));
  assert.deepStrictEqual(pagesLimits(many).problems, [{ code: 'cloudflare_too_many_files', count: LIMITS.files + 1, max: LIMITS.files }]);
  const big = { path: '/video.mp4', content: Buffer.alloc(LIMITS.fileBytes + 1), binary: true };
  assert.deepStrictEqual(pagesLimits(built([big])).problems, [{ code: 'cloudflare_file_too_big', path: '/video.mp4', max: '25 MiB' }]);
  const rules = Array.from({ length: LIMITS.headerRules + 1 }, (_, i) => `/p${i}/*\n  X-Robots-Tag: noindex`).join('\n');
  assert.deepStrictEqual(pagesLimits([{ path: '/_headers', content: `# rules\n${rules}\n` }]).warnings, [{ code: 'cloudflare_headers_rules', count: LIMITS.headerRules + 1, max: LIMITS.headerRules }]);
  const long = `/*\n  Content-Security-Policy: ${'a'.repeat(LIMITS.headerLine)}\n`;
  assert.deepStrictEqual(pagesLimits([{ path: '/_headers', content: long }]).warnings, [{ code: 'cloudflare_headers_line', max: LIMITS.headerLine }]);
});

test('the first time: a project under the site name, its address written, the site built and sent', async () => {
  const s = setup();
  const out = await putOnCloudflare({ site: { root: 'R1', name: 'Bistrô Verde' }, cloudflare: s.cloudflare, account: 'acc1', setAddress: s.setAddress, buildSite: async (root) => (assert.strictEqual(root, 'R1'), built()), say: s.say });
  assert.deepStrictEqual(out, { project: 'bistro-verde', account: 'acc1', url: 'https://bistro-verde.pages.dev/' });
  assert.deepStrictEqual(s.addresses, ['https://bistro-verde.pages.dev'], 'written before building, as on GitHub');
  assert.strictEqual(s.fake.served('acc1', 'bistro-verde')['/index.html'], '<h1>Bistro</h1>');
  assert.deepStrictEqual(s.said.map(([c]) => c), ['cloudflareProject', 'settingAddress', 'building', 'cloudflareChecking', 'cloudflareUploading', 'cloudflareDeploying']);
});

test('a name used in the account by something else is never published into', async () => {
  const s = setup({ taken: ['bistro-2'] });
  await s.cloudflare.createProject('acc1', 'bistro');
  const out = await putOnCloudflare({ site: { root: 'R1', name: 'Bistro' }, cloudflare: s.cloudflare, account: 'acc1', setAddress: s.setAddress, buildSite: async () => built(), say: s.say });
  assert.strictEqual(out.project, 'bistro-2');
  assert.match(out.url, /^https:\/\/bistro-2-[0-9a-f]{4}\.pages\.dev\/$/, 'the address Cloudflare gave, not the name');
  assert.strictEqual(s.fake.served('acc1', 'bistro'), null);
});

test('again: the recorded project, the same address, only what changed', async () => {
  const s = setup();
  const site = { root: 'R1', name: 'Bistro' };
  const first = await putOnCloudflare({ site, cloudflare: s.cloudflare, account: 'acc1', setAddress: s.setAddress, buildSite: async () => built(), say: s.say });
  s.said.length = 0;
  const again = await putOnCloudflare({ site: { ...site, cloudflare: { project: first.project, account: first.account } }, cloudflare: s.cloudflare, account: 'other', setAddress: s.setAddress, buildSite: async () => built([{ path: '/menu/index.html', content: 'menu' }]), say: s.say });
  assert.deepStrictEqual(again, first, 'its own account, not the connection\'s');
  assert.ok(!s.said.some(([c]) => c === 'cloudflareProject'));
  assert.deepStrictEqual(s.said.find(([c]) => c === 'cloudflareUploading')[1], { count: 1, total: 2 });
});

test('a site over the limits: stopped before sending', async () => {
  const s = setup();
  const big = { path: '/v.mp4', content: Buffer.alloc(LIMITS.fileBytes + 1) };
  await assert.rejects(putOnCloudflare({ site: { root: 'R1', name: 'B' }, cloudflare: s.cloudflare, account: 'acc1', setAddress: s.setAddress, buildSite: async () => built([big]), say: s.say }), { code: 'cloudflare_file_too_big', details: { path: '/v.mp4', max: '25 MiB' } });
  assert.ok(!s.fake.calls.some((c) => c.includes('upload-token')), 'nothing sent');
});

test('header warnings are said and the site still goes online', async () => {
  const s = setup();
  const long = { path: '/_headers', content: `/*\n  A: ${'a'.repeat(LIMITS.headerLine)}\n` };
  await putOnCloudflare({ site: { root: 'R1', name: 'B' }, cloudflare: s.cloudflare, account: 'acc1', setAddress: s.setAddress, buildSite: async () => [{ path: '/index.html', content: 'x' }, long], say: s.say });
  assert.deepStrictEqual(s.said.find(([c]) => c === 'cloudflare_headers_line'), ['cloudflare_headers_line', { max: LIMITS.headerLine }]);
});

test('a recorded project deleted on Cloudflare by hand is made again under the same name', async () => {
  const s = setup();
  const out = await putOnCloudflare({ site: { root: 'R1', name: 'B', cloudflare: { project: 'bistro', account: 'acc1' } }, cloudflare: s.cloudflare, account: 'acc1', setAddress: s.setAddress, buildSite: async () => built(), say: s.say });
  assert.strictEqual(out.url, 'https://bistro.pages.dev/');
  assert.deepStrictEqual(s.said[0], ['cloudflareProjectAgain', { project: 'bistro' }]);
});
