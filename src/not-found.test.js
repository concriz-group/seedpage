'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { isNotFound, notFoundSettings, defaultNotFound } = require('./not-found');
const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');

const translate = (tag) => createTranslator({ catalogs: CATALOGS, locale: tag });

test('isNotFound: the page at /404/ inside its language, in any language', () => {
  assert.strictEqual(isNotFound({ local: '/404/' }), true);
  assert.strictEqual(isNotFound({ local: '/about/404/' }), false);
  assert.strictEqual(isNotFound({ local: '/' }), false);
  assert.strictEqual(isNotFound({}), false);
});

test('notFoundSettings: closed to search engines and hidden from menus, whatever its settings say', () => {
  const out = notFoundSettings({ description: 'Gone', noindex: false, hideInNavigation: false });
  assert.deepStrictEqual(out, { description: 'Gone', noindex: true, hideInNavigation: true });
});

test('defaultNotFound: the site name, its look, a message in the main language and a way to each home', () => {
  const html = defaultNotFound({
    name: 'Bistro <Verde>',
    languages: [{ tag: 'en', prefix: '/en/', name: 'English' }, { tag: 'pt-BR', prefix: '/pt-br/', name: 'português' }],
    favicon: { href: '/favicon.png', type: 'image/png' },
    translate,
  });
  assert.match(html, /^<!DOCTYPE html>\n<html lang="en">/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<link rel="stylesheet" href="\/styles\.css">/);
  assert.match(html, /<link rel="icon" href="\/favicon\.png" type="image\/png">/);
  assert.match(html, /<title>Page not found · Bistro &lt;Verde&gt;<\/title>/);
  assert.match(html, /<h1>Page not found<\/h1>/);
  assert.match(html, /<a href="\/en\/">Go to the home page<\/a>/);
  assert.match(html, /<a href="\/pt-br\/" lang="pt-BR" hreflang="pt-BR">Ir para a página inicial \(português\)<\/a>/);
});

test('defaultNotFound: one language, one link home, no language names', () => {
  const html = defaultNotFound({ name: 'Senda', languages: [{ tag: 'es', prefix: '/', name: 'español' }], favicon: null, translate });
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<a href="\/">Ir a la página de inicio<\/a>/);
  assert.doesNotMatch(html, /rel="icon"/);
});
