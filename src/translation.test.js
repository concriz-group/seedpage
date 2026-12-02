'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { translationRows, checkTranslation, toCatalog, valuesOf } = require('./translation');

const catalogs = {
  en: { messages: { 'site.nav.menu': 'Menu', 'site.search.results': { one: '{count} result', other: '{count} results' }, 'wizard.hello': 'Hello {name}' }, keywords: { yes: [], from: [] } },
  'pt-BR': { messages: { 'site.nav.menu': 'Menu', 'site.search.results': { one: '{count} resultado', other: '{count} resultados' }, 'wizard.hello': 'Olá {name}' }, keywords: { yes: ['sim'], from: ['de'] } },
};

test('translationRows: a row per text, the shipped languages beside it, plural forms by the language\'s own rules, the config words last', () => {
  const view = translationRows(catalogs, 'ru', {});
  assert.deepStrictEqual(view.languages, ['en', 'pt-BR']);
  assert.deepStrictEqual(view.rows.map((r) => r.id), ['site.nav.menu', 'site.search.results#one', 'site.search.results#few', 'site.search.results#many', 'site.search.results#other', 'wizard.hello', 'keywords.yes', 'keywords.from']);
  const few = view.rows.find((r) => r.id === 'site.search.results#few');
  assert.deepStrictEqual(few.source, { en: '{count} results', 'pt-BR': '{count} resultados' }, 'a form English lacks shows its "other"');
  assert.deepStrictEqual(view.rows.find((r) => r.id === 'keywords.from').source, { en: '', 'pt-BR': 'de' });
  assert.deepStrictEqual(view.rows.filter((r) => r.optional).map((r) => r.id), ['site.search.results#few', 'site.search.results#many', 'keywords.yes', 'keywords.from'], 'a form English has not falls back to "other"; the config words are extra');
  assert.deepStrictEqual([view.done, view.total], [0, 4]);
});

test('translationRows: a language already shipped starts from its texts; the draft wins', () => {
  const view = translationRows(catalogs, 'pt-BR', { 'site.nav.menu': 'Cardápio' });
  assert.deepStrictEqual(view.languages, ['en']);
  assert.strictEqual(view.rows.find((r) => r.id === 'site.nav.menu').value, 'Cardápio');
  assert.strictEqual(view.rows.find((r) => r.id === 'wizard.hello').value, 'Olá {name}');
  assert.strictEqual(view.rows.find((r) => r.id === 'keywords.yes').value, 'sim');
  assert.strictEqual(view.done, view.total);
});

test('checkTranslation: what is missing, and a text whose {placeholders} are not English\'s', () => {
  assert.deepStrictEqual(checkTranslation(catalogs, 'de', {}).missing, ['site.nav.menu', 'site.search.results#one', 'site.search.results#other', 'wizard.hello']);
  const values = { 'site.nav.menu': 'Menu', 'site.search.results#one': '{count} Ergebnis', 'site.search.results#other': 'Ergebnisse', 'wizard.hello': 'Hallo {nom}' };
  assert.deepStrictEqual(checkTranslation(catalogs, 'de', values), {
    missing: [],
    problems: ['site.search.results#other', 'wizard.hello'],
  });
});

test('toCatalog: the language\'s file, a plural by its forms, the config words as lists; valuesOf reads it back', () => {
  const values = { 'site.nav.menu': 'Menü', 'site.search.results#one': '{count} Ergebnis', 'site.search.results#other': '{count} Ergebnisse', 'wizard.hello': 'Hallo {name}', 'keywords.yes': 'ja, j', 'keywords.from': 'von' };
  const catalog = toCatalog(catalogs, 'de', values);
  assert.deepStrictEqual(catalog, {
    messages: { 'site.nav.menu': 'Menü', 'site.search.results': { one: '{count} Ergebnis', other: '{count} Ergebnisse' }, 'wizard.hello': 'Hallo {name}' },
    keywords: { yes: ['ja', 'j'], from: ['von'] },
  });
  assert.deepStrictEqual(valuesOf(catalogs, 'de', catalog), values);
});

test('the shipped languages go through the page unchanged, complete and without problems', () => {
  const { CATALOGS } = require('./locales');
  for (const tag of Object.keys(CATALOGS).filter((t) => t !== 'en')) {
    const values = valuesOf(CATALOGS, tag, CATALOGS[tag]);
    assert.deepStrictEqual(checkTranslation(CATALOGS, tag, values), { missing: [], problems: [] }, tag);
    assert.deepStrictEqual(toCatalog(CATALOGS, tag, values), { messages: CATALOGS[tag].messages, keywords: CATALOGS[tag].keywords }, tag);
  }
});
