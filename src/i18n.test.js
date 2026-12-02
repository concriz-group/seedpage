'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert');

const { canonicalizeTag, resolveLocale, createTranslator } = require('./i18n');

const shipped = { en: { messages: {} }, 'pt-BR': { messages: {} } };

describe('canonicalizeTag', () => {
  test('applies canonical BCP 47 casing and separators', () => {
    assert.strictEqual(canonicalizeTag('PT'), 'pt');
    assert.strictEqual(canonicalizeTag('pt_PT'), 'pt-PT');
    assert.strictEqual(canonicalizeTag('pt_br'), 'pt-BR');
    assert.strictEqual(canonicalizeTag('pt_BR.UTF-8'), 'pt-BR');
    assert.strictEqual(canonicalizeTag('de_DE@euro'), 'de-DE');
    assert.strictEqual(canonicalizeTag('sr-latn'), 'sr-Latn');
    assert.strictEqual(canonicalizeTag('CA-es-VALENCIA'), 'ca-ES-valencia');
  });

  test('accepts variant, private-use and custom tags', () => {
    for (const tag of ['de-CH-1996', 'es-x-agro', 'qaa', 'ca-ES-valencia', 'es-419']) {
      assert.strictEqual(canonicalizeTag(tag), tag);
    }
  });

  test('rejects malformed input without throwing', () => {
    for (const input of ['', 'C', '---', '42', 'pt--BR', 'toolonglanguage', undefined, null, 42, {}]) {
      assert.strictEqual(canonicalizeTag(input), null, String(input));
    }
  });

  test('falls back to manual casing when Intl rejects a well-formed tag', () => {
    const intl = { getCanonicalLocales: () => { throw new RangeError('rejected'); } };
    assert.strictEqual(canonicalizeTag('SR-latn-RS-X-Private', { intl }), 'sr-Latn-RS-x-private');
    assert.strictEqual(canonicalizeTag('es-419', { intl }), 'es-419');
    assert.strictEqual(canonicalizeTag('not a tag', { intl }), null);
  });
});

describe('resolveLocale', () => {
  test('normalizes and matches exactly', () => {
    assert.deepStrictEqual(resolveLocale('pt_br', shipped), { tag: 'pt-BR', chain: ['pt-BR', 'en'], intlLocale: 'pt-BR' });
    assert.deepStrictEqual(resolveLocale('EN', shipped).chain, ['en']);
  });

  test('a two-letter language uses a shipped catalog of the same language and keeps its tag', () => {
    assert.deepStrictEqual(resolveLocale('pt', shipped), { tag: 'pt', chain: ['pt-BR', 'en'], intlLocale: 'pt' });
    assert.deepStrictEqual(resolveLocale('pt-PT', shipped).chain, ['pt-BR', 'en']);
    assert.strictEqual(resolveLocale('pt-PT', shipped).tag, 'pt-PT');
  });

  test('truncates progressively before anything else', () => {
    const catalogs = { ...shipped, pt: { messages: {} } };
    assert.deepStrictEqual(resolveLocale('pt-BR-x-loja', catalogs).chain, ['pt-BR', 'en']);
    assert.deepStrictEqual(resolveLocale('pt-PT', catalogs).chain, ['pt', 'en']);
    assert.deepStrictEqual(resolveLocale('pt-BR', { en: shipped.en, pt: {} }).chain, ['pt', 'en']);
    assert.deepStrictEqual(resolveLocale('en-GB', shipped).chain, ['en']);
  });

  test('a language with no catalog uses English but keeps its tag', () => {
    assert.deepStrictEqual(resolveLocale('es', shipped), { tag: 'es', chain: ['en'], intlLocale: 'es' });
    assert.deepStrictEqual(resolveLocale('ca-ES-valencia', shipped), {
      tag: 'ca-ES-valencia',
      chain: ['en'],
      intlLocale: 'ca-ES-valencia',
    });
  });

  test('Valencian falls back to Catalan by truncation', () => {
    const catalogs = { ...shipped, ca: { messages: {} } };
    assert.deepStrictEqual(resolveLocale('ca-ES-valencia', catalogs).chain, ['ca', 'en']);
  });

  test('declared fallbacks follow the matched catalog, without cycles', () => {
    const catalogs = {
      ...shipped,
      ca: { meta: { fallbacks: ['es'] }, messages: {} },
      es: { meta: { fallbacks: ['ca-ES-valencia'] }, messages: {} },
      'ca-ES-valencia': { meta: { fallbacks: ['ca', 'nope'] }, messages: {} },
    };
    assert.deepStrictEqual(resolveLocale('ca-ES-valencia', catalogs).chain, ['ca-ES-valencia', 'ca', 'es', 'en']);
  });

  test('malformed or missing input resolves to English', () => {
    for (const input of ['fr_FR.garbage!', 'C.UTF-8', '', undefined, null, 42, '---']) {
      const r = resolveLocale(input, shipped);
      assert.ok(r.tag === 'en' || r.chain.at(-1) === 'en', String(input));
    }
    assert.deepStrictEqual(resolveLocale(undefined, shipped), { tag: 'en', chain: ['en'], intlLocale: 'en' });
    assert.deepStrictEqual(resolveLocale('C.UTF-8', shipped).tag, 'en');
  });

  test('intlLocale comes from meta, else the tag if Intl knows it, else the chain', () => {
    const catalogs = { ...shipped, 'es-x-agro': { meta: { intlLocale: 'es-AR' }, messages: {} } };
    assert.strictEqual(resolveLocale('es-x-agro', catalogs).intlLocale, 'es-AR');
    assert.strictEqual(resolveLocale('qaa', shipped).intlLocale, 'en');
    const qaa = { ...shipped, qaa: { meta: { fallbacks: ['pt-BR'] }, messages: {} } };
    assert.strictEqual(resolveLocale('qaa', qaa).intlLocale, 'pt-BR');
  });
});

describe('createTranslator', () => {
  const catalogs = {
    en: {
      messages: {
        'site.greeting': 'Hello, {name}!',
        'site.results': { one: '{count} result', other: '{count} results' },
        'site.onlyEnglish': 'English only',
        'editor.note': 'Note {n}',
      },
    },
    'pt-BR': {
      messages: {
        'site.greeting': 'Olá, {name}!',
        'site.results': { one: '{count} resultado', other: '{count} resultados' },
        'editor.note': 'Nota {n}',
      },
    },
  };

  test('interpolates named placeholders', () => {
    const t = createTranslator({ catalogs, locale: 'pt-BR' });
    assert.strictEqual(t('site.greeting', { name: 'Ana' }), 'Olá, Ana!');
  });

  test('chooses the plural form with the locale rules', () => {
    const en = createTranslator({ catalogs, locale: 'en' });
    assert.strictEqual(en('site.results', { count: 1 }), '1 result');
    assert.strictEqual(en('site.results', { count: 5 }), '5 results');
    const pt = createTranslator({ catalogs, locale: 'pt-BR' });
    assert.strictEqual(pt('site.results', { count: 1 }), '1 resultado');
    assert.strictEqual(pt('site.results', { count: 2 }), '2 resultados');
  });

  test('formats numbers with the locale', () => {
    const pt = createTranslator({ catalogs, locale: 'pt-BR' });
    assert.strictEqual(pt('site.results', { count: 1500 }), '1.500 resultados');
    const en = createTranslator({ catalogs, locale: 'en' });
    assert.strictEqual(en('site.results', { count: 1500 }), '1,500 results');
  });

  test('a key missing in the locale falls back to English', () => {
    const t = createTranslator({ catalogs, locale: 'pt-BR' });
    assert.strictEqual(t('site.onlyEnglish'), 'English only');
  });

  test('a key missing everywhere returns the key itself', () => {
    const t = createTranslator({ catalogs, locale: 'pt-BR' });
    assert.strictEqual(t('site.nope'), 'site.nope');
  });

  test('a placeholder without a value is left visible', () => {
    const t = createTranslator({ catalogs, locale: 'en' });
    assert.strictEqual(t('site.greeting'), 'Hello, {name}!');
  });

  test('overrides win only for site keys', () => {
    const overrides = { 'site.greeting': 'Hi {name}', 'editor.note': 'ignored {n}' };
    const t = createTranslator({ catalogs, locale: 'en', overrides });
    assert.strictEqual(t('site.greeting', { name: 'Bo' }), 'Hi Bo');
    assert.strictEqual(t('editor.note', { n: 1 }), 'Note 1');
  });

  test('a plural key overridden by one text uses it for every count', () => {
    const t = createTranslator({
      catalogs,
      locale: 'en',
      overrides: { 'site.results': 'Found: {count}' },
    });
    assert.strictEqual(t('site.results', { count: 1 }), 'Found: 1');
    assert.strictEqual(t('site.results', { count: 3 }), 'Found: 3');
  });

  test('exposes its locale and the raw resolved message', () => {
    const t = createTranslator({ catalogs, locale: 'pt-BR' });
    assert.strictEqual(t.locale, 'pt-BR');
    assert.deepStrictEqual(t.raw('site.results'), {
      one: '{count} resultado',
      other: '{count} resultados',
    });
    assert.strictEqual(t.raw('site.nope'), 'site.nope');
  });
});

describe('shipped catalogs', () => {
  const { CATALOGS } = require('./locales');
  const { placeholdersOf } = require('./i18n');
  const CLDR = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);
  const KEYWORDS = ['yes', 'from', 'to', 'key', 'value', 'line'];
  const english = CATALOGS.en.messages;
  const others = Object.entries(CATALOGS).filter(([locale]) => locale !== 'en');
  const sorted = (set) => [...set].sort();

  test('every catalog has exactly the English message keys', () => {
    for (const [locale, catalog] of others) {
      assert.deepStrictEqual(Object.keys(catalog.messages).sort(), Object.keys(english).sort(), locale);
    }
  });

  test('every key uses the same placeholders in every catalog', () => {
    for (const [locale, catalog] of others) {
      for (const [key, message] of Object.entries(catalog.messages)) {
        assert.deepStrictEqual(sorted(placeholdersOf(message)), sorted(placeholdersOf(english[key])), `${locale} ${key}`);
      }
    }
  });

  test('plural messages have other, only CLDR categories and a count, consistently per form', () => {
    for (const [locale, catalog] of Object.entries(CATALOGS)) {
      for (const [key, message] of Object.entries(catalog.messages)) {
        if (typeof message === 'string') continue;
        const where = `${locale} ${key}`;
        assert.ok(message.other, where);
        for (const [category, form] of Object.entries(message)) {
          assert.ok(CLDR.has(category), `${where} ${category}`);
          assert.deepStrictEqual(sorted(placeholdersOf(form)), sorted(placeholdersOf(message)), `${where} ${category}`);
        }
        assert.ok(placeholdersOf(message).has('count'), where);
      }
    }
  });

  test('keywords use only canonical names and lowercase synonyms', () => {
    for (const [locale, catalog] of Object.entries(CATALOGS)) {
      for (const [name, words] of Object.entries(catalog.keywords || {})) {
        assert.ok(KEYWORDS.includes(name), `${locale} ${name}`);
        for (const w of words) assert.strictEqual(w, w.toLowerCase(), `${locale} ${w}`);
      }
    }
  });

  test('catalog meta declares well-formed fallbacks without cycles', () => {
    const { canonicalizeTag } = require('./i18n');
    const fallbacksOf = (locale) => CATALOGS[locale]?.meta?.fallbacks || [];
    for (const [locale, catalog] of Object.entries(CATALOGS)) {
      const meta = catalog.meta || {};
      for (const tag of meta.fallbacks || []) assert.ok(canonicalizeTag(tag), `${locale} fallback ${tag}`);
      if (meta.intlLocale) assert.ok(canonicalizeTag(meta.intlLocale), `${locale} intlLocale`);
      const seen = new Set();
      const walk = (name) => {
        assert.ok(!seen.has(name), `${locale}: fallback cycle through ${name}`);
        seen.add(name);
        for (const next of fallbacksOf(name)) if (CATALOGS[next]) walk(next);
        seen.delete(name);
      };
      walk(locale);
    }
  });

  test('every warning code emitted in src has an editor text', () => {
    const fs = require('fs');
    const path = require('path');
    const codes = new Set();
    for (const file of fs.readdirSync(__dirname).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'))) {
      const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
      for (const [, code] of source.matchAll(/code: '([a-z_]+)'/g)) codes.add(code);
    }
    assert.ok(codes.size > 10, 'found warning codes');
    for (const code of codes) assert.ok(english[`editor.warning.${code}`], `editor.warning.${code}`);
  });

  test('every build service error code has a service text', () => {
    const fs = require('fs');
    const path = require('path');
    const { ERROR_CODES } = require('./service-error');
    for (const file of fs.readdirSync(__dirname).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'))) {
      const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
      for (const [, code] of source.matchAll(/(?:new ServiceError|fail)\('([a-z_]+)'/g)) assert.ok(ERROR_CODES.includes(code), `${file}: ${code}`);
    }
    for (const code of ERROR_CODES) assert.ok(english[`service.error.${code}`], `service.error.${code}`);
  });

  test('placeholdersOf collects names from strings and plural forms', () => {
    assert.deepStrictEqual(sorted(placeholdersOf('a {x} b {y} {x}')), ['x', 'y']);
    assert.deepStrictEqual(sorted(placeholdersOf({ one: '{count} a', other: '{count} {z}' })), ['count', 'z']);
    assert.deepStrictEqual(sorted(placeholdersOf(undefined)), []);
  });
});

describe('validateOverrides', () => {
  const { validateOverrides } = require('./i18n');
  const catalogs = {
    en: {
      messages: {
        'site.search.placeholder': 'Search the site',
        'site.search.noResults': 'Nothing for "{query}".',
        'site.search.results': { one: '{count} result', other: '{count} results' },
        'editor.report.noWarnings': 'No warnings.',
      },
    },
  };

  test('keeps valid overrides of site keys', () => {
    const { overrides, warnings } = validateOverrides(
      [
        { key: 'site.search.placeholder', text: 'Buscar produtos' },
        { key: 'site.search.noResults', text: 'Sem resultados para {query}' },
        { key: 'site.search.results', text: 'Encontrados: {count}' },
      ],
      catalogs
    );
    assert.deepStrictEqual(overrides, {
      'site.search.placeholder': 'Buscar produtos',
      'site.search.noResults': 'Sem resultados para {query}',
      'site.search.results': 'Encontrados: {count}',
    });
    assert.deepStrictEqual(warnings, []);
  });

  test('unknown site keys and other SeedPage texts are ignored with a warning', () => {
    const { overrides, warnings } = validateOverrides(
      [
        { key: 'site.nope', text: 'x' },
        { key: 'editor.report.noWarnings', text: 'x' },
      ],
      catalogs
    );
    assert.deepStrictEqual(overrides, {});
    assert.deepStrictEqual(warnings, [
      { code: 'unknown_message_override', key: 'site.nope' },
      { code: 'unknown_message_override', key: 'editor.report.noWarnings' },
    ]);
  });

  test('texts with different placeholders are ignored with a warning', () => {
    const { overrides, warnings } = validateOverrides(
      [
        { key: 'site.search.noResults', text: 'Sem resultados' },
        { key: 'site.search.results', text: 'Muitos' },
        { key: 'site.search.placeholder', text: 'Busca {extra}' },
      ],
      catalogs
    );
    assert.deepStrictEqual(overrides, {});
    assert.deepStrictEqual(warnings.map((w) => w.code), [
      'invalid_message_override',
      'invalid_message_override',
      'invalid_message_override',
    ]);
  });

  test('siteMessages: a column per language; the site\'s own keys fall back to the main text', () => {
    const { siteMessages } = require('./i18n');
    const rows = [
      { key: 'site.search.placeholder', text: 'Search trips', 'pt-br': 'Buscar viagens' },
      { key: 'featured-trip', text: 'Featured trip', 'PT-BR': 'Viagem em destaque' },
      { key: 'book', text: 'Book' },
      { key: 'site.search.noResults', text: 'Nothing for "{query}".', 'pt-BR': 'Nada' },
    ];
    const { byLanguage, warnings } = siteMessages(rows, catalogs, ['en', 'pt-BR']);
    assert.deepStrictEqual(byLanguage.en, { overrides: { 'site.search.placeholder': 'Search trips', 'site.search.noResults': 'Nothing for "{query}".' }, texts: { 'featured-trip': 'Featured trip', book: 'Book' } });
    assert.deepStrictEqual(byLanguage['pt-BR'], { overrides: { 'site.search.placeholder': 'Buscar viagens' }, texts: { 'featured-trip': 'Viagem em destaque', book: 'Book' } });
    assert.deepStrictEqual(warnings, [{ code: 'invalid_message_override', key: 'site.search.noResults', language: 'pt-BR' }]);
  });

  test('rows without a key are skipped', () => {
    assert.deepStrictEqual(validateOverrides([{ key: '', text: 'x' }, {}], catalogs), { overrides: {}, warnings: [] });
  });
});
