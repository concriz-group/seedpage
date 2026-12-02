'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { resolveLanguageSwitcher } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');
const { createTranslator } = require('../i18n');
const { CATALOGS } = require('../locales');

const t = createTranslator({ catalogs: CATALOGS, locale: 'pt-BR' });
const ALTERNATES = [
  { tag: 'en', name: 'English', path: '/magazine/', prefix: '/', current: false, main: true },
  { tag: 'pt-BR', name: 'Português', path: '/pt-br/magazine/', prefix: '/pt-br/', current: true },
  { tag: 'es', name: 'Español', path: null, prefix: '/es/', current: false },
];
const header = (variants = []) => ({ regions: [{ name: 'header', blocks: [{ type: 'fragment', resolved: { blocks: [{ type: 'language-switcher', variants, rows: [] }] } }] }] });
const switcher = (tree) => tree.regions[0].blocks[0].resolved.blocks[0];

test('language-switcher: every language\'s home, the same on every page (its script leads to the translation), the current one marked', () => {
  const block = switcher(resolveLanguageSwitcher(header(), ALTERNATES));
  assert.deepStrictEqual(block.items.map((i) => [i.code, i.href, i.current, i.translated]), [['EN', '/', false, true], ['PT', '/pt-br/', true, true], ['ES', '/es/', false, false]]);
  const html = renderBlock(block, { t });
  assert.match(html, /^<nav class="language-switcher" aria-label="Idioma" data-language-switcher>/);
  assert.match(html, /<a class="language-switcher__link" href="\/" lang="en" hreflang="en">English<\/a>/);
  assert.match(html, /<span class="language-switcher__link" aria-current="true" lang="pt-BR">Português<\/span>/);
  assert.match(html, /href="\/es\/" lang="es" hreflang="es">Español/);
});

test('language-switcher: short codes with the full name as a title; nothing on a site in one language', () => {
  const html = renderBlock(switcher(resolveLanguageSwitcher(header(['short']), ALTERNATES)), { t });
  assert.match(html, /hreflang="en" title="English">EN<\/a>/);
  assert.strictEqual(renderBlock(switcher(resolveLanguageSwitcher(header(), ALTERNATES.slice(0, 1))), { t }), '');
  assert.strictEqual(renderBlock(switcher(header()), { t }), '');
});
