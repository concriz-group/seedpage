'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { startStaticHost } = require('./static-host');

async function withHost(files, run, options) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-host-'));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  const host = await startStaticHost(dir, options);
  try {
    await run(host.origin);
  } finally {
    await host.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('startStaticHost: serves a folder index compressed, as a static host does', async () => {
  await withHost({ 'shop/en/index.html': '<h1>Shop</h1>' }, async (origin) => {
    const res = await fetch(`${origin}/shop/en/`, { headers: { 'accept-encoding': 'gzip' }, decompress: false });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.strictEqual(await res.text(), '<h1>Shop</h1>');
  });
});

test('startStaticHost: compresses text with gzip and leaves images as they are', async () => {
  await withHost({ 'a.css': 'body{}'.repeat(50), 'a.webp': 'RIFF' }, async (origin) => {
    const raw = (url) => new Promise((resolve) => require('node:http').get(url, { headers: { 'accept-encoding': 'gzip' } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ headers: res.headers, body: Buffer.concat(chunks) }));
    }));
    const css = await raw(`${origin}/a.css`);
    assert.strictEqual(css.headers['content-encoding'], 'gzip');
    assert.strictEqual(zlib.gunzipSync(css.body).toString(), 'body{}'.repeat(50));
    const img = await raw(`${origin}/a.webp`);
    assert.strictEqual(img.headers['content-encoding'], undefined);
    assert.strictEqual(img.body.toString(), 'RIFF');
  });
});

test('startStaticHost: a missing file is a 404, and a path out of the folder is refused', async () => {
  await withHost({ 'index.html': 'home' }, async (origin) => {
    assert.strictEqual((await fetch(`${origin}/nope/`)).status, 404);
    assert.strictEqual((await fetch(`${origin}/%2e%2e/etc/passwd`)).status, 404);
  });
});

test('startStaticHost: answers after the latency given, as a host across the network does', async () => {
  await withHost({ 'index.html': 'home' }, async (origin) => {
    const start = Date.now();
    await (await fetch(`${origin}/`)).text();
    assert.ok(Date.now() - start >= 60);
  }, { latency: 60 });
});
