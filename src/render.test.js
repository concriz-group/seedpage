'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderPage } = require('./render');
const { gridOf } = require('./grid-adapters');

const grid = gridOf();
const layout = { spans: {}, hidden: [] };

test('renderPage: the page language, the head, the template class and the body on the grid', () => {
  const nodes = [{ type: 'container', id: 'main', locked: true, variants: [], layout: { ...layout, element: 'main' }, resolved: { blocks: [{ type: 'text', variants: [], html: '<p>Hi</p>', layout }] } }];
  const html = renderPage({ nodes, head: '<title>Hi</title>', grid, lang: 'pt-BR', template: 'article', assetsHead: '<link rel="stylesheet" href="/t.css">', bodyEnd: '<script src="/x.js"></script>' });
  assert.match(html, /^<!DOCTYPE html>\n<html lang="pt-BR">/);
  assert.match(html, /\n  <title>Hi<\/title>\n  <link rel="stylesheet" href="\/styles.css">\n<link rel="stylesheet" href="\/t.css">\n<\/head>/);
  assert.match(html, /<body class="template-article">\n<div class="page-root">/);
  assert.match(html, /<main class="container container-main(?: container--width-[a-z]+)?">/);
  assert.match(html, /<\/div>\n<script src="\/x.js"><\/script>\n<\/body>/);
});

test('renderPage: each translation of the page on <html>, for the language switcher\'s script; none in one language', () => {
  const nodes = [];
  const html = renderPage({ nodes, head: '', grid, lang: 'en', translations: [{ tag: 'pt-BR', path: '/pt-br/surf/' }, { tag: 'es', path: '/es/surf/' }] });
  assert.match(html, /^<!DOCTYPE html>\n<html lang="en" data-translation-pt-br="\/pt-br\/surf\/" data-translation-es="\/es\/surf\/">/);
  assert.match(renderPage({ nodes, head: '', grid, lang: 'en' }), /<html lang="en">/);
});

test('renderPage: the first image of the main content loads with high priority, the others lazily', () => {
  const image = (alt) => ({ type: 'image', variants: [], layout, rows: [[{ kind: 'image', src: `/${alt}.webp`, alt }]] });
  const nodes = [{ type: 'container', id: 'main', locked: true, variants: [], layout: { ...layout, element: 'main' }, resolved: { blocks: [image('hero'), image('card')] } }];
  const html = renderPage({ nodes, head: '', grid });
  assert.match(html, /<img[^>]*alt="hero"[^>]*fetchpriority="high"/);
  assert.match(html, /<img[^>]*alt="card"[^>]*loading="lazy"/);
});

test('renderPage: headings follow the page outline, whatever level each component chose', () => {
  const title = (level, text) => ({ type: 'title', variants: [], level, text, layout });
  const nodes = [{ type: 'container', id: 'main', locked: true, variants: [], layout: { ...layout, element: 'main' }, resolved: { blocks: [title(1, 'Blog'), title(3, 'Post')] } }];
  const html = renderPage({ nodes, head: '', grid });
  assert.match(html, /<h1 class="title">Blog<\/h1>/);
  assert.match(html, /<h2 class="title">Post<\/h2>/);
});

test('renderPage: each nav gets its own id; the current page is marked in the browser, not in the markup', () => {
  const nav = { type: 'nav', variants: [], layout, items: [{ text: 'FAQs', href: '/faqs/', children: [] }] };
  const html = renderPage({ nodes: [nav, nav], head: '', grid, path: '/faqs/' });
  assert.match(html, /id="nav-1"/);
  assert.match(html, /id="nav-2"/);
  assert.doesNotMatch(html, /aria-current/);
});

test('search: the block names its index and the script fetches that address', () => {
  const { renderBlock } = require('./render-blocks');
  const html = renderBlock({ type: 'search', variants: [], rows: [] });
  assert.match(html, /data-index="\/search-index\.json"/);
  const page = String(require('./client-scripts').CLIENT_SCRIPTS.search);
  assert.match(page, /fetch\(root\.getAttribute\('data-index'\)\)/);
  assert.doesNotMatch(page, /fetch\('\/search-index\.json'\)/);
  assert.match(page, /new URLSearchParams\(location\.search\)\.get\('q'\)/, 'a submitted search (?q=) runs on load');
});

test('renderPage: the content security policy comes right after the charset, with the hosts of external resources', () => {
  const page = renderPage({ nodes: [], head: '<link rel="stylesheet" href="/x.css">', grid, hosts: { scripts: ['https://cdn.example'], styles: [] } });
  const head = page.split('</head>')[0];
  assert.match(head, /<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https:\/\/cdn\.example;/);
  assert.ok(head.indexOf('Content-Security-Policy') < head.indexOf('stylesheet'));
  assert.match(page, /<body class="">/);
});
