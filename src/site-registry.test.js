'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createSiteRegistry } = require('./site-registry');

test('createSiteRegistry: empty at first, one entry per folder, owner-only file', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'reg-')), 'sites.json');
  const registry = createSiteRegistry(file);
  assert.deepStrictEqual(registry.list(), []);
  registry.add({ name: 'A', root: 'R1' });
  registry.add({ name: 'B', root: 'R2' });
  registry.add({ name: 'A2', root: 'R1' });
  assert.deepStrictEqual(registry.list(), [{ name: 'B', root: 'R2' }, { name: 'A2', root: 'R1' }]);
  if (process.platform !== 'win32') assert.strictEqual(fs.statSync(file).mode & 0o777, 0o600);
});

test('placeOf: where a site lives, for entries old and new', () => {
  const { placeOf } = require('./site-registry');
  assert.deepStrictEqual(placeOf({ root: '/s/l', folder: '/s/l' }), { storage: 'folder', sources: null, pages: null });
  assert.deepStrictEqual(placeOf({ root: '/s/l', folder: '/s/l', pages: { owner: 'ana', repo: 'l' } }), { storage: 'folder', sources: null, pages: { owner: 'ana', repo: 'l' } });
  const old = { owner: 'ana', repo: 'bistro' };
  assert.deepStrictEqual(placeOf({ root: '/s/b', folder: '/s/b', folderUrl: 'https://github.com/ana/bistro', github: old }), { storage: 'git', sources: { ...old, private: false }, pages: old });
  assert.deepStrictEqual(placeOf({ root: '/s/b', folder: '/s/b', folderUrl: 'https://github.com/ana/bistro' }), { storage: 'git', sources: { ...old, private: false }, pages: old }, 'as the list of sites knows it');
  const sources = { owner: 'ana', repo: 'bistro-source', private: true };
  assert.deepStrictEqual(placeOf({ root: '/s/b', folder: '/s/b', sources, pages: old }), { storage: 'git', sources, pages: old });
  assert.deepStrictEqual(placeOf({ root: 'R1' }), { storage: 'drive', sources: null, pages: null });
  assert.deepStrictEqual(placeOf({ root: 'R1', github: old }), { storage: 'drive', sources: null, pages: old });
  assert.deepStrictEqual(placeOf({ root: 'R1', pages: old }), { storage: 'drive', sources: null, pages: old });
});

test('hostOf: where a site is published, for entries old and new', () => {
  const { hostOf, HOSTS } = require('./site-registry');
  assert.deepStrictEqual(HOSTS, ['github-pages', 'cloudflare-pages']);
  assert.strictEqual(hostOf({ root: 'R1', host: 'cloudflare-pages', url: 'https://b.pages.dev/' }), 'cloudflare-pages');
  assert.strictEqual(hostOf({ root: 'R1', github: { owner: 'ana', repo: 'b' }, url: 'https://ana.github.io/b/' }), 'github-pages', 'published before hosts');
  assert.strictEqual(hostOf({ root: 'R1' }), null, 'never online');
});
