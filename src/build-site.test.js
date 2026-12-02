'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('build-site: builds the demo site into a folder', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'build-site-'));
  try {
    const run = spawnSync(process.execPath, [path.join(__dirname, 'build-site.js'), '--demo', '--out', out], { encoding: 'utf8' });
    assert.strictEqual(run.status, 0, run.stderr);
    assert.ok(fs.readdirSync(out, { recursive: true }).some((f) => f.endsWith('index.html')));
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('build-site: --cache keeps the Docs and Sheets read, for the next build to read only what changed', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'build-site-'));
  const cache = path.join(out, 'kept');
  try {
    const run = spawnSync(process.execPath, [path.join(__dirname, 'build-site.js'), '--demo', '--no-images', '--out', path.join(out, 'dist'), '--cache', cache], { encoding: 'utf8' });
    assert.strictEqual(run.status, 0, run.stderr);
    assert.ok(fs.readdirSync(cache).length > 0);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
