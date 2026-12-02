'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { starterThumb } = require('./starter-files');

test('starter thumb: the picture kept for a starter in a language, or null', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'starters-'));
  fs.mkdirSync(path.join(dir, 'mini', 'thumbs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'mini', 'starter.json'), '{}');
  fs.writeFileSync(path.join(dir, 'mini', 'thumbs', 'pt-br.webp'), 'webp');
  assert.strictEqual(String(starterThumb('mini', 'pt-BR', dir)), 'webp');
  assert.strictEqual(starterThumb('mini', 'en', dir), null);
  // only a known starter and a language tag: nothing else of the disk is read
  assert.strictEqual(starterThumb('..', 'pt-BR', dir), null);
  assert.strictEqual(starterThumb('mini', '../../x', dir), null);
});
