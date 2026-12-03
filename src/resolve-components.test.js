'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { resolveTeasers } = require('./resolve-components');
const { teaserFields } = require('./components/teaser');

const link = (fileId, text = 'Read') => ({ kind: 'link', href: `https://docs.google.com/document/d/${fileId}/edit`, text, fileId });
const text = (t) => ({ kind: 'richtext', html: `<p>${t}</p>`, text: t });
const summaries = new Map([
  ['SURF_PAGE_001', { fileId: 'SURF_PAGE_001', path: '/surf/', title: 'Surf', description: 'Cold waves', image: { kind: 'image', src: 'https://lh3/surf', alt: 'Surf' }, date: '2026-10-01' }],
]);
const treeOf = (block) => ({ regions: [{ name: 'main', blocks: [block] }], warnings: [] });

test('resolveTeasers: a link alone takes image, title and text from the linked page', () => {
  const out = resolveTeasers(treeOf({ type: 'teaser', variants: [], rows: [[link('SURF_PAGE_001')]] }), summaries);
  const f = teaserFields(out.regions[0].blocks[0]);
  assert.deepStrictEqual([f.title, f.text, f.image.src], ['Surf', '<p>Cold waves</p>', 'https://lh3/surf']);
  assert.deepStrictEqual(out.summaryDeps, ['SURF_PAGE_001']);
});

test('resolveTeasers: the teaser own content wins', () => {
  const block = { type: 'teaser', variants: [], rows: [[text('title'), text('Mine')], [link('SURF_PAGE_001')]] };
  const f = teaserFields(resolveTeasers(treeOf(block), summaries).regions[0].blocks[0]);
  assert.strictEqual(f.title, 'Mine');
  assert.strictEqual(f.text, '<p>Cold waves</p>');
});

test('resolveTeasers: unknown links and other blocks are left alone, also inside fragments', () => {
  const block = { type: 'teaser', variants: [], rows: [[text('title'), text('T')], [link('GONE_PAGE_001')]] };
  const frag = { type: 'fragment', resolved: { blocks: [block] } };
  const out = resolveTeasers({ regions: [{ name: 'main', blocks: [frag, { type: 'text', html: '' }] }] }, summaries);
  assert.deepStrictEqual(out.regions[0].blocks[0].resolved.blocks[0], block);
  assert.deepStrictEqual(out.summaryDeps, []);
});

const { applyDerived } = require('./resolve-components');
const { renderBlock } = require('./render-blocks');
const { collectBlockTypes } = require('./styles');

const COMPONENTS_DECLARED = { 'article-teaser': { extends: 'teaser', variants: ['featured'], defaults: { action: 'Read more' } } };

test('applyDerived: a derived block becomes its base with declared and own variants, in fragments too', () => {
  const block = { type: 'article-teaser', variants: ['dark', 'featured'], rows: [] };
  const tree = { regions: [{ name: 'main', blocks: [block, { type: 'fragment', resolved: { blocks: [block] } }, { type: 'cta', variants: [], rows: [] }] }] };
  const out = applyDerived(tree, COMPONENTS_DECLARED);
  const expected = { type: 'teaser', variants: ['featured', 'dark'], rows: [], derived: 'article-teaser', chain: ['article-teaser'], defaults: { action: 'Read more' } };
  assert.deepStrictEqual(out.regions[0].blocks[0], expected);
  assert.deepStrictEqual(out.regions[0].blocks[1].resolved.blocks[0], expected);
  assert.strictEqual(out.regions[0].blocks[2].type, 'cta');
  assert.strictEqual(applyDerived(tree, {}), tree);
});

test('derived components: the root carries the derived name, defaults apply, and themes see both names', () => {
  const block = applyDerived(
    { regions: [{ name: 'main', blocks: [{ type: 'article-teaser', variants: [], rows: [[{ kind: 'link', href: '/a/', text: '/a/' }], [{ kind: 'richtext', text: 'title', html: '' }, { kind: 'richtext', text: 'T', html: '<p>T</p>' }]] }] }] },
    COMPONENTS_DECLARED
  );
  const html = renderBlock(block.regions[0].blocks[0]);
  assert.match(html, /^<div class="article-teaser teaser teaser--featured featured">/);
  assert.match(html, />Read more<\/a>/);
  assert.deepStrictEqual([...collectBlockTypes(block, new Set(), { derived: true })].sort(), ['article-teaser', 'teaser']);
  assert.deepStrictEqual([...collectBlockTypes(block)], ['teaser']);
});

test('applyDerived: a template component keeps its own type', () => {
  const tree = { regions: [{ name: 'main', blocks: [{ type: 'price-box', variants: [], rows: [] }] }] };
  const out = applyDerived(tree, { 'price-box': { fields: [{ name: 'title', kind: 'text' }], variants: [], description: '' } });
  assert.strictEqual(out.regions[0].blocks[0].type, 'price-box');
  assert.strictEqual(out.regions[0].blocks[0].derived, undefined);
});

const { resolveNav, resolveListPages } = require('./resolve-components');

test('resolveNav and resolveListPages: record the addresses whose pages they show (cache.js watches)', () => {
  const row = (key, value) => [{ kind: 'richtext', text: key, html: key }, typeof value === 'string' ? text(value) : value];
  const pages = [{ address: '/', title: 'Home' }, { address: '/news/', title: 'News' }, { address: '/about/', title: 'About' }];
  const at = (href) => ({ kind: 'link', href, text: href });
  const addressOf = (l) => l.href;
  const nav = (rows) => ({ type: 'nav', variants: [], rows });
  const navTree = { regions: [{ name: 'main', blocks: [nav([]), nav([row('root', at('/news/'))]), nav([row('order', 'manual'), row('items', at('/about/')), row('depth', '0')]), { type: 'pager', variants: [], rows: [row('order', 'manual'), row('items', at('/news/'))] }] }], watches: ['l:/'] };
  assert.deepStrictEqual(resolveNav(navTree, { pages, home: '/', addressOf }).watches, ['l:/', 'p:/', 'p:/news/', 'a:/about/', 'p:/news/']);
  const list = (rows) => ({ type: 'list-pages', variants: [], rows });
  const listTree = { regions: [{ name: 'main', blocks: [list([[text('news')]]), list([[at('/about/')]])] }] };
  assert.deepStrictEqual(resolveListPages(listTree, { pages: [] }, '/').watches, ['p:/news/', 'p:/', 'a:/about/']);
});
