'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { modelHtml } = require('./starter-html');

const ctx = { hrefOf: (l) => (l.page ? `https://docs.google.com/document/d/PAGE_${l.page}/edit` : l.href), imageSrc: (name) => `data:image/jpeg;base64,${name}` };

test('modelHtml: running text, links to other pages and rules', () => {
  const html = modelHtml({ content: [{ h1: 'Menu' }, { p: ['See ', { link: 'home', page: 'index' }, ' <now>'] }, { hr: true }] }, ctx);
  assert.match(html, /<h1>Menu<\/h1>\n<p>See <a href="https:\/\/docs.google.com\/document\/d\/PAGE_index\/edit">home<\/a> &lt;now&gt;<\/p>\n<hr>/);
});

test('modelHtml: a component is a table whose first row names it; cells of every kind; metadata last', () => {
  const html = modelHtml({
    content: [{ name: 'hero', variants: ['dark'], rows: [[{ image: 'hero.jpg', alt: 'Room' }, { title: 'Hi', text: 'There' }, { link: 'Go', href: 'https://x.example/' }], ['only one']] }, { name: 'nav', rows: [[{ list: ['A', { link: 'B', page: 'b' }] }]] }],
    metadata: [['title', 'Home']],
  }, ctx);
  assert.match(html, /<table border="1"><tr><td colspan="3">hero \(dark\)<\/td><\/tr><tr><td><img src="data:image\/jpeg;base64,hero.jpg" alt="Room"><\/td><td><p><b>Hi<\/b><\/p><p>There<\/p><\/td><td><a href="https:\/\/x.example\/">Go<\/a><\/td><\/tr><tr><td>only one<\/td><td><\/td><td><\/td><\/tr><\/table>/);
  assert.match(html, /<td><ul><li>A<\/li><li><a href="[^"]+PAGE_b\/edit">B<\/a><\/li><\/ul><\/td>/);
  assert.match(html, /<td colspan="2">metadata<\/td><\/tr><tr><td>title<\/td><td>Home<\/td><\/tr><\/table><\/body>/);
});

test('modelHtml: a cell title with a level is a heading', () => {
  const html = modelHtml({ title: 'x', content: [{ name: 'hero', rows: [[{ title: 'Big', level: 1, text: 'Sub' }]] }] }, { hrefOf: () => '#', imageSrc: () => '' });
  assert.match(html, /<td><h1>Big<\/h1><p>Sub<\/p><\/td>/);
});
