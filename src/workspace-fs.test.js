'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { createWorkspace } = require('./workspace-fs');
const { NOINDEX } = require('./preview-stamp');

async function setup() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-ws-'));
  let n = 0;
  const workspace = createWorkspace({ dir, randomBytes: (size) => Buffer.alloc(size, (n += 1)) });
  return { dir, workspace, site: workspace.forSite('senda') };
}

const PAGE = (text) => ({ path: '/magazine/ski/index.html', content: `<html><head></head><body>${text}</body></html>` });

test('workspace: a first release writes the release, its preview, the state and the meta', async () => {
  const { site } = await setup();
  assert.strictEqual(await site.readState(), null);
  assert.strictEqual(await site.release(), null);
  await site.applyRelease({
    files: [PAGE('Ski'), { path: '/sitemap.xml', content: '<urlset/>' }, { path: '/robots.txt', content: 'User-agent: *\nAllow: /\n' }, { path: '/a.png', content: Buffer.from([7]), binary: true }],
    state: { deps: { SKI: [] } },
    meta: { id: 'r1', builtAt: '2026-10-12T10:00:00Z', requester: 'ana@example.com' },
  });
  assert.deepStrictEqual(await site.readState(), { deps: { SKI: [] } });
  assert.deepStrictEqual(await site.release(), { id: 'r1', builtAt: '2026-10-12T10:00:00Z', requester: 'ana@example.com' });
  assert.deepStrictEqual((await site.releaseFiles()).sort(), ['/a.png', '/magazine/ski/index.html', '/robots.txt', '/sitemap.xml']);
  assert.match(String(await site.readPreviewFile('magazine/ski/index.html')), new RegExp(NOINDEX));
  assert.strictEqual(String(await site.readPreviewFile('robots.txt')), 'User-agent: *\nDisallow: /\n');
  assert.strictEqual(await site.readPreviewFile('sitemap.xml'), null);
  assert.deepStrictEqual([...(await site.readPreviewFile('a.png'))], [7]);
});

test('workspace: a later release keeps unchanged files, replaces changed ones and drops removed pages', async () => {
  const { site } = await setup();
  await site.applyRelease({ files: [PAGE('Ski'), { path: '/old/index.html', content: '<html><head></head></html>' }], state: {}, meta: { id: 'r1' } });
  await site.applyRelease({ files: [PAGE('Ski 2')], removed: ['/old/'], state: { v: 2 }, meta: { id: 'r2' } });
  assert.deepStrictEqual(await site.releaseFiles(), ['/magazine/ski/index.html']);
  assert.match(String(await site.readPreviewFile('magazine/ski/index.html')), /Ski 2/);
  assert.strictEqual(await site.readPreviewFile('old/index.html'), null);
  assert.deepStrictEqual(await site.readState(), { v: 2 });
  assert.deepStrictEqual((await site.release()).id, 'r2');
});

test('workspace: a full build\'s release holds only what it wrote', async () => {
  const { site } = await setup();
  await site.applyRelease({ files: [PAGE('Ski'), { path: '/search-index.json', content: '{}' }], state: {}, meta: { id: 'r1' } });
  await site.applyRelease({ files: [{ path: '/en/index.html', content: '<html><head></head></html>' }], state: {}, meta: { id: 'r2' }, full: true });
  assert.deepStrictEqual(await site.releaseFiles(), ['/en/index.html']);
});

test('workspace: a preview key per site, created once', async () => {
  const { workspace, site } = await setup();
  const key = await site.key();
  assert.match(key, /^[0-9a-f]{32}$/);
  assert.strictEqual(await site.key(), key);
  assert.notStrictEqual(await workspace.forSite('other').key(), key);
});

test('workspace: preview reads never leave the preview folder', async () => {
  const { site } = await setup();
  await site.applyRelease({ files: [PAGE('Ski')], state: {}, meta: { id: 'r1' } });
  assert.strictEqual(await site.readPreviewFile('../state.json'), null);
  assert.strictEqual(await site.readPreviewFile('magazine'), null);
});

// start.bat runs where cmd.exe has no HOME, so SeedPage home and its workspace are relative there
test('workspace: a workspace given as a relative folder still serves its preview', async () => {
  const { dir } = await setup();
  const site = createWorkspace({ dir: path.relative(process.cwd(), dir) }).forSite('senda');
  await site.applyRelease({ files: [{ path: '/styles.css', content: 'body{}' }], state: {}, meta: { id: 'r1' } });
  assert.strictEqual(String(await site.readPreviewFile('styles.css')), 'body{}');
  assert.strictEqual(await site.readPreviewFile('../state.json'), null);
});

test('workspace: the release text files, for rewriting the live base path when publishing', async () => {
  const { site } = await setup();
  await site.applyRelease({
    files: [PAGE('Ski'), { path: '/search-index.json', content: '[]' }, { path: '/_redirects', content: '/a /b 301\n' }, { path: '/a.css', content: 'x{}' }, { path: '/a.png', content: Buffer.from([1]), binary: true }],
    state: {},
    meta: { id: 'r1' },
  });
  const texts = await site.releaseTextFiles();
  assert.deepStrictEqual(texts.map((f) => f.path), ['/_redirects', '/magazine/ski/index.html', '/search-index.json']);
  assert.strictEqual(texts[2].content, '[]');
});
