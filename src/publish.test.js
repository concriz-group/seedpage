'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs/promises');
const path = require('path');

const { buildSearchIndex, pageEntry, htmlToText } = require('./search-index');
const { platformFiles, createGitPublisher } = require('./publish');
const { createWatcher } = require('./watch');
const { build } = require('./pipeline');
const { ID, makeDrive } = require('../fixtures/site-fake');

test('index stores text, not HTML', () => {
  assert.strictEqual(htmlToText('<p>Ração <strong>Premium</strong></p>'), 'Ração Premium');
  assert.strictEqual(htmlToText('<p>5 &lt; 10</p>'), '5 < 10');
});

test('entry joins text from blocks, cells and fragments', () => {
  const tree = {
    metadata: { title: 'Produtos', description: 'Nossa linha' },
    regions: [
      {
        name: 'main',
        blocks: [
          { type: 'text', html: '<h1>Produtos</h1><p>Linha completa.</p>' },
          { type: 'cards', rows: [[{ kind: 'richtext', html: '<p>Filhotes</p>', text: 'Filhotes' }]] },
          {
            type: 'fragment',
            resolved: { blocks: [{ type: 'text', html: '<p>Peça pelo WhatsApp</p>' }] },
          },
        ],
      },
    ],
  };

  const e = pageEntry(tree, { path: '/produtos/', slug: 'index' });
  assert.match(e.text, /Linha completa/);
  assert.match(e.text, /Filhotes/);
  assert.match(e.text, /WhatsApp/, 'fragment text must be indexed');
  assert.strictEqual(e.excerpt, 'Nossa linha');
});

test('without a description the excerpt comes from the body', () => {
  const tree = { metadata: { title: 'X' }, regions: [{ name: 'main', blocks: [{ type: 'text', html: '<p>abc def</p>' }] }] };
  const e = pageEntry(tree, { path: '/x/', slug: 'x' });
  assert.strictEqual(e.excerpt, 'abc def');
});

test('index is valid JSON with a count', () => {
  const json = buildSearchIndex([
    { path: '/', title: 'Início', text: 'a', excerpt: 'a' },
    { path: '/b/', title: 'B', text: 'b', excerpt: 'b' },
  ]);
  const parsed = JSON.parse(json);
  assert.strictEqual(parsed.count, 2);
  assert.strictEqual(parsed.docs[1].path, '/b/');
});

test('_headers: hashed assets are immutable, HTML is not', () => {
  const headers = platformFiles().find((f) => f.path === '/_headers').content;
  assert.match(platformFiles({ scripts: ['https://cdn.example'], styles: [] })[0].content, /script-src 'self' https:\/\/cdn\.example;/);
  assert.match(headers, /\/assets\/\*\n  Cache-Control: public, max-age=31536000, immutable/);
  assert.match(headers, /Content-Security-Policy: default-src 'self'; .*frame-ancestors 'self'\n/);
  assert.match(headers, /Permissions-Policy: camera=\(\), microphone=\(\)/);
  assert.match(headers, /\/\*\.html\n  Cache-Control: public, max-age=0, must-revalidate/);
  assert.match(headers, /X-Content-Type-Options: nosniff/);
});

function fakeExec(responses = {}) {
  const calls = [];
  return {
    calls,
    exec: async (cmd, args) => {
      calls.push(args.join(' '));
      const key = args[0];
      if (key === 'status') return { stdout: responses.status ?? ' M index.html\n' };
      return { stdout: '' };
    },
  };
}

test('publisher: commits and pushes when there are changes', async () => {
  const { exec, calls } = fakeExec();
  const p = createGitPublisher({ cwd: '/tmp', exec, branch: 'gh-pages' });
  const r = await p.publish();

  assert.strictEqual(r.published, true);
  assert.ok(calls.some((c) => c.startsWith('add -A')));
  assert.ok(calls.some((c) => c.startsWith('commit')));
  assert.ok(calls.some((c) => c === 'push origin gh-pages'));
});

test('publisher: nothing to publish creates no empty commit', async () => {
  const { exec, calls } = fakeExec({ status: '' });
  const r = await createGitPublisher({ cwd: '/tmp', exec }).publish();

  assert.strictEqual(r.published, false);
  assert.ok(!calls.some((c) => c.startsWith('commit')));
});

test('publisher: dry-run does not touch the repository', async () => {
  const { exec, calls } = fakeExec();
  const r = await createGitPublisher({ cwd: '/tmp', exec, dryRun: true }).publish();

  assert.strictEqual(r.published, false);
  assert.strictEqual(r.reason, 'dry-run');
  assert.ok(!calls.some((c) => c.startsWith('add')));
});

test('publisher: a directory that is not a repo fails explicitly', async () => {
  const exec = async () => {
    throw new Error('not a git repository');
  };
  await assert.rejects(() => createGitPublisher({ cwd: '/tmp', exec }).publish(), /not a git/);
});

async function tmpDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'cms-watch-'));
}

test('watcher: first cycle builds, second does not', async () => {
  const outDir = await tmpDir();
  const logs = [];
  const w = createWatcher({
    drive: makeDrive(),
    rootFolderId: ID.ROOT,
    outDir,
    images: { enabled: false },
    log: (m) => logs.push(m),
  });

  const first = await w.runOnce();
  assert.strictEqual(first.changed, true);

  const second = await w.runOnce();
  assert.strictEqual(second.changed, false);
});

test('watcher: publishes only when something changed', async () => {
  const outDir = await tmpDir();
  let publishCount = 0;
  const publisher = { publish: async () => { publishCount += 1; return { published: true, branch: 'main' }; } };

  const w = createWatcher({
    drive: makeDrive(),
    rootFolderId: ID.ROOT,
    outDir,
    publisher,
    images: { enabled: false },
    log: () => {},
  });

  await w.runOnce();
  await w.runOnce();
  assert.strictEqual(publishCount, 1);
});

test('watcher: a network error does not stop the loop', async () => {
  const drive = makeDrive();
  drive.listFolder = async () => {
    throw new Error('ECONNRESET');
  };

  const logs = [];
  const w = createWatcher({
    drive,
    rootFolderId: ID.ROOT,
    outDir: await tmpDir(),
    log: (m) => logs.push(m),
  });

  const r = await w.runOnce();
  assert.ok(r.error);
  assert.strictEqual(w.errors, 1);
  assert.match(logs.join(' '), /ECONNRESET/);

  // keeps accepting new cycles
  const r2 = await w.runOnce();
  assert.ok(r2.error);
  assert.strictEqual(w.errors, 2);
});

test('full build emits the search index and _headers, and no _redirects', async () => {
  const { files } = await build({ store: createDriveStore({ drive: makeDrive(), rootFolderId: ID.ROOT }),
    images: { enabled: false },
  });
  const paths = files.map((f) => f.path);

  assert.ok(paths.includes('/search-index.json'));
  assert.ok(paths.includes('/_headers'));
  assert.ok(!paths.includes('/_redirects'));

  const index = JSON.parse(files.find((f) => f.path === '/search-index.json').content);
  assert.strictEqual(index.count, 4);
  assert.ok(index.docs.some((d) => d.title === 'Ração Premium 15kg'));
});
