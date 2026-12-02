'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createTranslationFiles } = require('./translation-files');

const catalogs = {
  en: { messages: { 'site.nav.menu': 'Menu', 'wizard.hello': 'Hello {name}' }, keywords: { yes: [] } },
  'pt-BR': { messages: { 'site.nav.menu': 'Menu', 'wizard.hello': 'Olá {name}' }, keywords: { yes: ['sim'] } },
};

function make() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'translate-'));
  const localesDir = path.join(dir, 'locales');
  fs.mkdirSync(localesDir);
  return { dir, localesDir, files: createTranslationFiles({ draftsDir: path.join(dir, 'translations'), localesDir, catalogs }) };
}

test('translation files: a draft saved in SeedPage home, listed by its name, read back into the rows', () => {
  const { files, dir } = make();
  assert.deepStrictEqual(files.languages(), { shipped: [{ tag: 'en', name: 'English' }, { tag: 'pt-BR', name: 'Português' }], drafts: [] });
  assert.deepStrictEqual(files.save('fr', { 'site.nav.menu': 'Menu', 'wizard.hello': 'Bonjour {nom}', 'not.a.key': 'x' }), { done: 2, total: 2, missing: [], problems: ['wizard.hello'] });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'translations', 'fr.json'), 'utf8')), { 'site.nav.menu': 'Menu', 'wizard.hello': 'Bonjour {nom}' });
  assert.deepStrictEqual(files.languages().drafts, [{ tag: 'fr', name: 'Français' }]);
  const view = files.view('fr');
  assert.deepStrictEqual([view.name, view.languages, view.rows[1].value, view.problems], ['Français', ['en', 'pt-BR'], 'Bonjour {nom}', ['wizard.hello']]);
});

test('translation files: installed only complete and right, into this copy\'s locales; the file to send at any time', () => {
  const { files, localesDir } = make();
  files.save('fr', { 'site.nav.menu': 'Menu' });
  assert.throws(() => files.install('fr'), { code: 'incomplete' });
  assert.strictEqual(JSON.parse(files.file('fr').body).messages['wizard.hello'], '');
  files.save('fr', { 'wizard.hello': 'Bonjour {name}', 'keywords.yes': 'oui' });
  assert.deepStrictEqual(files.install('fr'), { file: path.join(localesDir, 'fr.json') });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(localesDir, 'fr.json'), 'utf8')), { messages: { 'site.nav.menu': 'Menu', 'wizard.hello': 'Bonjour {name}' }, keywords: { yes: ['oui'] } });
  assert.strictEqual(files.file('fr').name, 'fr.json');
});

test('translation files: a shipped language starts from its texts; English, the source, and a bad code are refused', () => {
  const { files } = make();
  assert.deepStrictEqual([files.view('pt-BR').done, files.view('pt-BR').total], [2, 2]);
  assert.throws(() => files.view('en'), { code: 'invalid_language' });
  assert.throws(() => files.save('not a tag!', {}), { code: 'invalid_language' });
});
