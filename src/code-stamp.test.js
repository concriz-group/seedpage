'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { codeStamp } = require('./code-stamp');

test('codeStamp: changes when a file of SeedPage changes, and only then', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'cms-code-'));
  await fs.mkdir(path.join(root, 'src', 'components'), { recursive: true });
  await fs.writeFile(path.join(root, 'src', 'a.js'), 'a');
  await fs.writeFile(path.join(root, 'src', 'components', 'b.js'), 'b');
  const first = await codeStamp(root, ['src', 'missing']);
  assert.match(first, /^[0-9a-f]{40}$/);
  assert.strictEqual(await codeStamp(root, ['src']), first);
  await fs.writeFile(path.join(root, 'src', 'components', 'b.js'), 'b2');
  assert.notStrictEqual(await codeStamp(root, ['src']), first);
});
