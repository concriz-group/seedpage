'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { resolveBreadcrumb, resolveToc, breadcrumbTrail } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');
const { createTranslator } = require('../i18n');
const { CATALOGS } = require('../locales');

const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });
const p = (path, title) => ({ fileId: `ID${path}`, path, slug: path.split('/').filter(Boolean).pop() || 'index', title });
const siteMap = { pages: [p('/', 'Senda'), p('/magazine/', 'Magazine'), p('/magazine/2026/surf/', 'Surf <cold>')] };
const summaries = new Map(siteMap.pages.map((x) => [x.fileId, { fileId: x.fileId, path: x.path, title: x.title }]));
const treeWith = (block) => ({ regions: [{ name: 'main', blocks: [block] }], warnings: [] });

test('breadcrumb: starts at the section, through folder indexes to the current page', () => {
  const out = resolveBreadcrumb(treeWith({ type: 'breadcrumb', variants: [] }), siteMap.pages[2], siteMap, summaries);
  assert.deepStrictEqual(out.regions[0].blocks[0].items, [
    { text: 'Magazine', href: '/magazine/', current: false },
    { text: '2026', href: null, current: false },
    { text: 'Surf <cold>', href: null, current: true },
  ]);
  assert.deepStrictEqual(out.summaryDeps, ['ID/magazine/']);
  assert.strictEqual(renderBlock(out.regions[0].blocks[0], { t }), [
    '<nav class="breadcrumb" aria-label="Breadcrumb">',
    '<ol class="breadcrumb__list">',
    '<li class="breadcrumb__item"><a class="breadcrumb__link" href="/magazine/">Magazine</a></li>',
    '<li class="breadcrumb__item">2026</li>',
    '<li class="breadcrumb__item" aria-current="page">Surf &lt;cold&gt;</li>',
    '</ol>',
    '</nav>',
  ].join('\n'));
});

test('breadcrumb (home): a home item labeled from the catalog, or from a home row', () => {
  const page = { fileId: 'ID/faqs/', path: '/faqs/' };
  const catalogLabel = resolveBreadcrumb(treeWith({ type: 'breadcrumb', variants: ['home'] }), page, siteMap, summaries);
  assert.match(renderBlock(catalogLabel.regions[0].blocks[0], { t }), /<a class="breadcrumb__link" href="\/">Home<\/a><\/li>\n<li class="breadcrumb__item" aria-current="page">faqs<\/li>/);
  const row = { type: 'breadcrumb', variants: ['home'], rows: [[{ kind: 'richtext', text: 'home' }, { kind: 'richtext', text: 'Start' }]] };
  const custom = resolveBreadcrumb(treeWith(row), page, siteMap, summaries);
  assert.match(renderBlock(custom.regions[0].blocks[0], { t }), />Start<\/a>/);
});

test('breadcrumb: a single item renders nothing', () => {
  const page = { fileId: 'ID/faqs/', path: '/faqs/' };
  const out = resolveBreadcrumb(treeWith({ type: 'breadcrumb', variants: [] }), page, siteMap, summaries);
  assert.strictEqual(renderBlock(out.regions[0].blocks[0], { t }), '');
});

const textBlock = (html) => ({ type: 'text', variants: [], html });

test('toc: lists h2 headings; h2 and h3 get unique anchors, so a link can reach a third level too', () => {
  const tree = {
    regions: [{ name: 'main', blocks: [
      { type: 'toc', variants: [] },
      textBlock('<h2>Why go</h2><p>x</p><h3>Gear</h3><h2>Why go</h2>'),
    ] }],
    warnings: [],
  };
  const out = resolveToc(tree);
  assert.strictEqual(out.regions[0].blocks[1].html, '<h2 id="why-go">Why go</h2><p>x</p><h3 id="gear">Gear</h3><h2 id="why-go-2">Why go</h2>');
  assert.strictEqual(renderBlock(out.regions[0].blocks[0], { t }), [
    '<nav class="toc" aria-label="On this page">',
    '<ol class="toc__list">',
    '<li class="toc__item"><a class="toc__link" href="#why-go">Why go</a></li>',
    '<li class="toc__item"><a class="toc__link" href="#why-go-2">Why go</a></li>',
    '</ol>',
    '</nav>',
  ].join('\n'));
});

test('toc (deep): includes h3 headings; no headings warns; pages without toc are untouched', () => {
  const deep = resolveToc({ regions: [{ name: 'main', blocks: [{ type: 'toc', variants: ['deep'] }, textBlock('<h2>A</h2><h3>B &amp; C</h3>')] }] });
  assert.deepStrictEqual(deep.regions[0].blocks[0].items, [
    { text: 'A', id: 'a', level: 2 },
    { text: 'B & C', id: 'b-c', level: 3 },
  ]);
  const empty = resolveToc({ regions: [{ name: 'main', blocks: [{ type: 'toc', variants: [] }, textBlock('<p>x</p>')] }], warnings: [] });
  assert.deepStrictEqual(empty.warnings, [{ code: 'empty_toc' }]);
  assert.strictEqual(renderBlock(empty.regions[0].blocks[0], { t }), '');
  const none = { regions: [{ name: 'main', blocks: [textBlock('<h2>A</h2>')] }] };
  assert.strictEqual(resolveToc(none), none);
});

test('breadcrumb: in a language, the trail starts at its home', () => {
  const map = { pages: [...siteMap.pages, p('/pt-br/', 'Início'), p('/pt-br/magazine/', 'Revista'), p('/pt-br/magazine/surf/', 'Surfe')] };
  const sums = new Map(map.pages.map((x) => [x.fileId, { fileId: x.fileId, path: x.path, title: x.title }]));
  const out = resolveBreadcrumb(treeWith({ type: 'breadcrumb', variants: ['home'] }), map.pages[5], map, sums, { prefix: '/pt-br/', has: () => true });
  assert.deepStrictEqual(out.regions[0].blocks[0].items, [
    { text: null, href: '/pt-br/', current: false },
    { text: 'Revista', href: '/pt-br/magazine/', current: false },
    { text: 'Surfe', href: null, current: true },
  ]);
});

test('breadcrumbTrail: each level with its title, and its address when a page is there', () => {
  const trail = breadcrumbTrail('/magazine/2026/surf/', siteMap, summaries);
  assert.deepStrictEqual(trail.items, [
    { text: 'Magazine', path: '/magazine/', current: false },
    { text: '2026', path: null, current: false },
    { text: 'Surf <cold>', path: '/magazine/2026/surf/', current: true },
  ]);
  assert.deepStrictEqual(trail.deps, ['ID/magazine/']);
});
