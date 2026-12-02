'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createFileStore } = require('./file-store');

test('file store: an entry per id in a folder, read back by a new store; deleted; a broken file is no entry', () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'store-')), 'cache');
  const store = createFileStore(dir);
  assert.strictEqual(store.get('A'), null);
  store.set('A', { kind: 'doc', modified: 't1', value: { title: 'x' } });
  assert.deepStrictEqual(createFileStore(dir).get('A'), { kind: 'doc', modified: 't1', value: { title: 'x' } });
  store.delete('A');
  store.delete('A');
  assert.strictEqual(store.get('A'), null);
  fs.writeFileSync(path.join(dir, 'B.json'), '{');
  assert.strictEqual(store.get('B'), null);
  assert.strictEqual(store.get('../etc/passwd'), null, 'ids are Drive ids, nothing else');
});
