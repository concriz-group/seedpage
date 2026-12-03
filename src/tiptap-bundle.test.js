'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { bundleHeader, TIPTAP_PACKAGES } = require('./tiptap-bundle');

const root = path.join(__dirname, '..');

test('tiptap bundle: made from the versions package.json pins (run npm run vendor:tiptap after changing them)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  for (const name of TIPTAP_PACKAGES) assert.match(pkg.devDependencies[name] || '', /^\d+\.\d+\.\d+$/, `${name} pinned`);
  const bundle = fs.readFileSync(path.join(root, 'author', 'tiptap.js'), 'utf8');
  assert.ok(bundle.startsWith(bundleHeader(pkg.devDependencies)), 'the bundle is the pinned versions\' one');
  assert.match(bundle, /SeedPageTiptap/);
});
