'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { loadCatalogs, CATALOGS } = require('./locales');

test('loads every json file in the directory, keyed by locale', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'locales-'));
  fs.writeFileSync(path.join(dir, 'en.json'), '{"messages":{"a":"A"},"keywords":{}}');
  fs.writeFileSync(path.join(dir, 'fr.json'), '{"messages":{"a":"Á"},"keywords":{}}');
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'ignored');
  const catalogs = loadCatalogs(dir);
  assert.deepStrictEqual(Object.keys(catalogs), ['en', 'fr']);
  assert.strictEqual(catalogs.fr.messages.a, 'Á');
});

test('ships English and Brazilian Portuguese', () => {
  assert.ok(CATALOGS.en);
  assert.ok(CATALOGS['pt-BR']);
});
