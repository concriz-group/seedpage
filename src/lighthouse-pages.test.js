'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { pagesToMeasure } = require('./lighthouse-pages');

const sitemap = (locs) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${locs.map((loc) => `  <url><loc>${loc}</loc></url>`).join('\n')}
</urlset>`;

test('pagesToMeasure: the home page and the first inner page of every language', () => {
  const xml = sitemap([
    'http://localhost/shop/en/about/',
    'http://localhost/shop/en/',
    'http://localhost/shop/en/contact/',
    'http://localhost/shop/pt-br/sobre/',
    'http://localhost/shop/pt-br/',
  ]);
  assert.deepStrictEqual(pagesToMeasure(xml, { from: 'http://localhost', to: 'http://127.0.0.1:9000' }), [
    'http://127.0.0.1:9000/shop/en/',
    'http://127.0.0.1:9000/shop/en/about/',
    'http://127.0.0.1:9000/shop/pt-br/',
    'http://127.0.0.1:9000/shop/pt-br/sobre/',
  ]);
});

test('pagesToMeasure: a site in one language has its pages at the root', () => {
  const xml = sitemap(['https://example.com/blog/a/', 'https://example.com/', 'https://example.com/blog/']);
  assert.deepStrictEqual(pagesToMeasure(xml), ['https://example.com/', 'https://example.com/blog/a/']);
});

test('pagesToMeasure: a site with only a home page measures it alone', () => {
  assert.deepStrictEqual(pagesToMeasure(sitemap(['https://example.com/'])), ['https://example.com/']);
});
