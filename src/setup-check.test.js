'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { setupCheck } = require('./setup-check');

const ok = { nodeVersion: '22.4.0', engines: '>=20', lockTime: 100, installedTime: 200, missing: [] };

test('setupCheck: ready when Node is recent enough and the dependencies are installed as locked', () => {
  assert.deepStrictEqual(setupCheck(ok), { ready: true, nodeTooOld: false, install: null });
});

test('setupCheck: an older Node is said, with the version wanted', () => {
  assert.deepStrictEqual(setupCheck({ ...ok, nodeVersion: '18.19.0' }), { ready: false, nodeTooOld: { have: '18.19.0', want: 20 }, install: null });
});

test('setupCheck: npm install is due when nothing is installed, a dependency is missing, or the lock changed since', () => {
  assert.strictEqual(setupCheck({ ...ok, installedTime: null }).install, 'not_installed');
  assert.strictEqual(setupCheck({ ...ok, missing: ['googleapis'] }).install, 'missing');
  assert.strictEqual(setupCheck({ ...ok, lockTime: 300 }).install, 'outdated');
  assert.strictEqual(setupCheck({ ...ok, lockTime: 300 }).ready, false);
});

test('checkHere: this checkout, as its Node and node_modules are', () => {
  const out = require('./setup-check').checkHere(require('path').join(__dirname, '..'));
  assert.deepStrictEqual(Object.keys(out), ['ready', 'nodeTooOld', 'install']);
  assert.strictEqual(out.nodeTooOld, false);
});
