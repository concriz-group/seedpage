'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { pageStructuredData, jsonLdTag } = require('./structured-data');

const site = { name: 'Senda', address: 'https://senda.com', language: 'en', homePath: '/en/' };

test('a home page describes the website and its organization, with the logo when there is one', () => {
  assert.deepStrictEqual(pageStructuredData({ ...site, path: '/en/', title: 'Senda', home: true, logo: 'https://senda.com/assets/logo.png', trail: [] }), [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Senda', url: 'https://senda.com/en/', inLanguage: 'en' },
    { '@context': 'https://schema.org', '@type': 'Organization', name: 'Senda', url: 'https://senda.com/', logo: 'https://senda.com/assets/logo.png' },
  ]);
  assert.strictEqual(pageStructuredData({ ...site, path: '/en/', home: true, trail: [] })[1].logo, undefined);
});

test('a dated page is an article; a page below the home has its breadcrumb trail, levels without a page left out', () => {
  const trail = [
    { text: 'Magazine', path: '/en/magazine/', current: false },
    { text: '2026', path: null, current: false },
    { text: 'Cold waves', path: '/en/magazine/2026/cold/', current: true },
  ];
  const [article, crumbs] = pageStructuredData({ ...site, path: '/en/magazine/2026/cold/', title: 'Cold waves', date: '2026-11-30', image: 'https://senda.com/assets/x.jpg', trail });
  assert.deepStrictEqual(article, {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Cold waves',
    datePublished: '2026-11-30',
    inLanguage: 'en',
    image: 'https://senda.com/assets/x.jpg',
    mainEntityOfPage: 'https://senda.com/en/magazine/2026/cold/',
  });
  assert.deepStrictEqual(crumbs, {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Senda', item: 'https://senda.com/en/' },
      { '@type': 'ListItem', position: 2, name: 'Magazine', item: 'https://senda.com/en/magazine/' },
      { '@type': 'ListItem', position: 3, name: 'Cold waves', item: 'https://senda.com/en/magazine/2026/cold/' },
    ],
  });
});

test('without an address only what needs none: an article without its page address', () => {
  const out = pageStructuredData({ ...site, address: '', path: '/en/news/', title: 'News', date: '2026-11-30', home: false, trail: [{ text: 'News', path: '/en/news/', current: true }] });
  assert.deepStrictEqual(out, [{ '@context': 'https://schema.org', '@type': 'Article', headline: 'News', datePublished: '2026-11-30', inLanguage: 'en' }]);
  assert.deepStrictEqual(pageStructuredData({ ...site, address: '', path: '/en/', home: true, trail: [] }), []);
});

test('jsonLdTag: one data block whose content cannot end the script element', () => {
  assert.strictEqual(jsonLdTag([]), '');
  const tag = jsonLdTag([{ headline: 'A </script><script>x & y\u2028' }]);
  assert.strictEqual(tag, '<script type="application/ld+json">[{"headline":"A \\u003c/script\\u003e\\u003cscript\\u003ex \\u0026 y\\u2028"}]</script>');
  assert.deepStrictEqual(JSON.parse(tag.slice(tag.indexOf('>') + 1, -'</script>'.length)), [{ headline: 'A </script><script>x & y\u2028' }]);
});
