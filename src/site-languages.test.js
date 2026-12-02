'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { siteLanguages, nativeName, languageNames } = require('./site-languages');
const { siteSettings } = require('./site-settings');

const settingsOf = (rows) => siteSettings({ site: [['key', 'value'], ...rows] }).settings;
const page = (path, address) => ({ fileId: path, path, address });

test('a site without languages: every page and fragment in the default language, at the root', () => {
  const map = { pages: [page('index', '/'), page('en/index', '/en/')], fragments: { header: {} }, data: {} };
  const l = siteLanguages(settingsOf([['default_language', 'pt-BR']]), map);
  assert.strictEqual(l.multilingual, false);
  assert.deepStrictEqual(l.languages, [{ tag: 'pt-BR', folder: 'pt-br', prefix: '/', name: 'Português', main: true }]);
  assert.deepStrictEqual(l.pages.map((p) => [p.address, p.language, p.local]), [['/', 'pt-BR', '/'], ['/en/', 'pt-BR', '/en/']]);
  assert.strictEqual(l.fragmentKey('header', 'pt-BR'), 'header');
  assert.deepStrictEqual(l.warnings, []);
  assert.strictEqual(l.languageOf(l.pages[0]).tag, 'pt-BR');
});

test('a site with languages: each language in its folder; anything outside them warns and is left out', () => {
  const map = {
    pages: [page('en/index', '/en/'), page('en/about', '/en/about/'), page('pt-br/index', '/pt-br/'), page('index', '/'), page('fr/index', '/fr/'), page('en', '/en/')],
    fragments: { 'en/header': {}, footer: {} },
    data: { 'pt-br/menu': {}, 'es/menu': {} },
  };
  const l = siteLanguages(settingsOf([['default_language', 'en'], ['other_languages', 'pt-BR']]), map);
  assert.deepStrictEqual(l.languages.map((x) => [x.tag, x.prefix, x.name, x.main]), [['en', '/en/', 'English', true], ['pt-BR', '/pt-br/', 'Português', false]]);
  assert.deepStrictEqual(l.pages.map((p) => [p.address, p.language, p.local]), [['/en/', 'en', '/'], ['/en/about/', 'en', '/about/'], ['/pt-br/', 'pt-BR', '/']]);
  assert.deepStrictEqual(l.warnings, [
    { code: 'page_outside_language', path: 'index' },
    { code: 'page_outside_language', path: 'fr/index' },
    { code: 'page_outside_language', path: 'en' },
    { code: 'fragment_outside_language', path: 'footer' },
    { code: 'collection_outside_language', path: 'es/menu' },
  ]);
  assert.strictEqual(l.fragmentKey('header', 'pt-BR'), 'pt-br/header');
  assert.strictEqual(l.dataKey('menu', 'en'), 'en/menu');
  assert.deepStrictEqual(l.alternates(l.pages[0]).map((a) => [a.tag, a.path, a.current]), [['en', '/en/', true], ['pt-BR', '/pt-br/', false]]);
  assert.deepStrictEqual(l.alternates(l.pages[1]).map((a) => a.path), ['/en/about/', null]);
  assert.strictEqual(l.localize('/en/', 'pt-BR'), '/pt-br/');
  assert.strictEqual(l.localize('/en/about/', 'pt-BR'), '/en/about/');
  assert.strictEqual(l.localize('/en/', 'en'), '/en/');
  assert.strictEqual(l.localize('/nowhere/', 'en'), '/nowhere/');
});

test('a page whose parent page is missing warns and is left out, with every page under it: no page without its parents', () => {
  const map = {
    pages: [page('en/index', '/en/'), page('en/magazine/index', '/en/magazine/'), page('en/magazine/ski', '/en/magazine/ski/'), page('en/adventures/alps', '/en/adventures/alps/'), page('es/magazine/index', '/es/magazine/'), page('es/magazine/ski', '/es/magazine/ski/')],
    fragments: {},
    data: {},
  };
  const l = siteLanguages(settingsOf([['default_language', 'en'], ['other_languages', 'es']]), map);
  assert.deepStrictEqual(l.pages.map((p) => p.address), ['/en/', '/en/magazine/', '/en/magazine/ski/']);
  assert.deepStrictEqual(l.unplaced.map((p) => [p.address, p.language, p.missingParent]), [['/en/adventures/alps/', 'en', '/en/adventures/'], ['/es/magazine/', 'es', '/es/'], ['/es/magazine/ski/', 'es', '/es/']]);
  assert.deepStrictEqual(l.warnings, [
    { code: 'page_without_parent', path: 'en/adventures/alps', parent: '/en/adventures/' },
    { code: 'page_without_parent', path: 'es/magazine/index', parent: '/es/' },
    { code: 'page_without_parent', path: 'es/magazine/ski', parent: '/es/' },
  ]);
  const single = siteLanguages(settingsOf([['default_language', 'en']]), { pages: [page('index', '/'), page('a/b', '/a/b/')], fragments: {}, data: {} });
  assert.deepStrictEqual([single.pages.map((p) => p.address), single.warnings], [['/'], [{ code: 'page_without_parent', path: 'a/b', parent: '/a/' }]]);
});

test('nativeName: a language by its own name, the region only when asked', () => {
  assert.strictEqual(nativeName('pt-BR', 'pt'), 'Português');
  assert.strictEqual(nativeName('pt-BR'), 'Português (Brasil)');
  assert.strictEqual(nativeName('zz-not-a-tag!!'), 'zz-not-a-tag!!');
});

test('languageNames: each by its own name, with the region only when two share a language', () => {
  assert.deepStrictEqual(languageNames(['en', 'es', 'pt-BR']).map((l) => l.name), ['English', 'Español', 'Português']);
  const two = languageNames(['pt-BR', 'pt-PT', 'zh-CN', 'zh-TW']).map((l) => l.name);
  assert.strictEqual(new Set(two).size, 4, two.join(', '));
});
