'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { missingPages, untranslated } = require('./author-read');
const { siteLanguages } = require('./site-languages');
const { siteSettings } = require('./site-settings');

const settingsOf = (rows) => siteSettings({ site: [['key', 'value'], ...rows] }).settings;
const page = (path, address) => ({ fileId: path, path, address, slug: path.split('/').pop() });

test('missingPages: a language with no home and every page above one left out, like the main language\'s page', () => {
  const pages = [page('en/index', '/en/'), page('en/magazine/index', '/en/magazine/'), page('es/magazine/ski/index', '/es/magazine/ski/'), page('pt-br/index', '/pt-br/')];
  const languages = siteLanguages(settingsOf([['default_language', 'en'], ['other_languages', 'es, pt-BR']]), { pages, fragments: {}, data: {} });
  assert.deepStrictEqual(missingPages({ languages }), [
    { address: '/es/', language: 'es', like: '/en/' },
    { address: '/es/magazine/', language: 'es', like: '/en/magazine/' },
  ]);
});

test('missingPages: a site in one language misses only what is above a page left out', () => {
  const languages = siteLanguages(settingsOf([['default_language', 'en']]), { pages: [page('index', '/'), page('a/b/c', '/a/b/c/')], fragments: {}, data: {} });
  assert.deepStrictEqual(missingPages({ languages }), [{ address: '/a/', language: 'en', like: null }, { address: '/a/b/', language: 'en', like: null }]);
});

test('untranslated: a page not yet in a language whose home is there, from the main language\'s page', () => {
  const pages = [page('en/index', '/en/'), page('en/about', '/en/about/'), page('en/magazine/index', '/en/magazine/'), page('en/magazine/ski', '/en/magazine/ski/'), page('es/index', '/es/'), page('es/about', '/es/about/'), page('es/only', '/es/only/')];
  const languages = siteLanguages(settingsOf([['default_language', 'en'], ['other_languages', 'es, pt-BR']]), { pages, fragments: {}, data: {} });
  assert.deepStrictEqual(untranslated({ languages }), [
    { address: '/en/only/', language: 'en', from: '/es/only/' },
    { address: '/es/magazine/', language: 'es', from: '/en/magazine/' },
    { address: '/es/magazine/ski/', language: 'es', from: '/en/magazine/ski/' },
  ], 'pt-BR has no home yet: that is a hole, not a page to translate');
  const one = siteLanguages(settingsOf([['default_language', 'en']]), { pages: [page('index', '/')], fragments: {}, data: {} });
  assert.deepStrictEqual(untranslated({ languages: one }), []);
});
