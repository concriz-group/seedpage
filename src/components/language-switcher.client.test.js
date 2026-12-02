'use strict';

const test = require('node:test');
const assert = require('node:assert');

const enhance = require('./language-switcher.client');
const { createDocument, h } = require('../../fixtures/fake-dom');

function page(translations) {
  const d = createDocument();
  const root = h(d, 'html', translations);
  const nav = h(d, 'nav', { class: 'language-switcher', 'data-language-switcher': true },
    h(d, 'span', { class: 'language-switcher__link', lang: 'en' }),
    h(d, 'a', { class: 'language-switcher__link', href: '/pt-br/', hreflang: 'pt-BR' }),
    h(d, 'a', { class: 'language-switcher__link', href: '/es/', hreflang: 'es' }));
  return { root, nav, links: nav.querySelectorAll('a') };
}

test('language-switcher client: each language leads to the page\'s translation, its home when there is none', () => {
  const { root, nav, links } = page({ 'data-translation-pt-br': '/pt-br/surf/' });
  enhance(nav, root);
  assert.deepStrictEqual(links.map((a) => a.getAttribute('href')), ['/pt-br/surf/', '/es/']);
});
