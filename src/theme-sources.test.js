'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createThemeSources } = require('./theme-sources');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'theme-sources-'));
const writeTheme = (dir, name, manifest = {}) => {
  fs.mkdirSync(path.join(dir, name), { recursive: true });
  fs.writeFileSync(path.join(dir, name, 'theme.json'), JSON.stringify({ name, version: '1.0.0', ...manifest }));
};

test('themeSources: a git source is cloned once per address and version, into the cache; paths are used as they are', async () => {
  const cacheDir = tmp();
  const local = tmp();
  const calls = [];
  const exec = async (cmd, args) => {
    calls.push([cmd, ...args]);
    writeTheme(args[args.length - 1], 'acme-commons', { extends: 'base' });
  };
  const sources = createThemeSources({ cacheDir, exec });
  const spec = [{ git: 'https://github.com/acme/cms-commons.git', ref: 'v1.2.0' }, { path: local }];
  const [a, b] = await Promise.all([sources.dirsOf(spec), sources.dirsOf(spec)]);
  assert.deepStrictEqual(a, b);
  assert.strictEqual(calls.length, 1, 'cloned once');
  assert.deepStrictEqual(calls[0].slice(0, 6), ['git', 'clone', '--depth', '1', '--branch', 'v1.2.0']);
  assert.strictEqual(a[1], local);
  assert.ok(a[0].startsWith(cacheDir));
  await createThemeSources({ cacheDir, exec }).dirsOf(spec);
  assert.strictEqual(calls.length, 1, 'already in the cache');
});

test('themeSources: a site theme extends a commons from another repository, which extends the built-in base', async () => {
  const commons = tmp();
  writeTheme(commons, 'acme-commons', { extends: 'base', tokens: { 'color-primary': '#ff0000' } });
  writeTheme(commons, 'acme-site', { extends: 'acme-commons' });
  const sources = createThemeSources({ cacheDir: tmp(), exec: async () => {} });
  const loadTheme = await sources.loaderFor([{ path: commons }]);
  const { resolveTheme } = require('./theme-manifest');
  const theme = resolveTheme('acme-site', loadTheme);
  assert.deepStrictEqual(theme.chain, ['base', 'acme-commons', 'acme-site']);
  assert.strictEqual(theme.tokens['color-primary'], '#ff0000');
  assert.throws(() => loadTheme('nope'), (err) => err.code === 'unknown_theme' && /acme-commons/.test(err.params.installed));
});

test('themeSources: a failed clone is an error naming the repository, and is tried again next time', async () => {
  let attempts = 0;
  const sources = createThemeSources({ cacheDir: tmp(), exec: async () => { attempts += 1; throw new Error('no access'); } });
  const spec = [{ git: 'https://github.com/acme/private.git', ref: 'main' }];
  await assert.rejects(sources.dirsOf(spec), /https:\/\/github.com\/acme\/private.git/);
  await assert.rejects(sources.dirsOf(spec));
  assert.strictEqual(attempts, 2);
});
