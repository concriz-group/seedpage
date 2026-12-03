'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderNodes, renderNode } = require('./render-nodes');
const { gridOf } = require('./grid-adapters');
const { counter } = require('./render-blocks');

const grid = gridOf();
const layout = (extra = {}) => ({ spans: {}, hidden: [], ...extra });
const text = (html, extra = {}) => ({ type: 'text', variants: [], html, layout: layout(extra) });

test('renderNodes: containers are rows, children columns with their spans, ids and classes', () => {
  const nodes = [
    {
      type: 'container',
      id: 'body',
      locked: true,
      variants: [],
      layout: layout({ element: 'div' }),
      resolved: {
        blocks: [
          { type: 'container', id: 'main', locked: true, variants: [], layout: layout({ element: 'main', spans: { md: 8 } }), resolved: { blocks: [text('<p>a</p>', { spans: { lg: 6 }, elementId: 'intro', customClass: 'wide' })] } },
          { type: 'container', id: 'kix.band', locked: false, variants: ['dark'], layout: layout({ background: 'surface', hidden: ['base'] }), resolved: { blocks: [] } },
        ],
      },
    },
  ];
  const html = renderNodes(nodes, { grid });
  assert.match(html, /^<div class="page-root">\n  <div class="row">\n    <div class="col-12">\n      <div class="container container-body(?: container--width-[a-z]+)?">/);
  assert.match(html, /<div class="col-12 col-md-8">\n\s+<main class="container container-main(?: container--width-[a-z]+)?">\n\s+<div class="row">\n\s+<div class="col-12 col-lg-6 wide" id="intro">\n\s+<div class="text"><p>a<\/p><\/div>/);
  assert.match(html, /<div class="col-12 d-none d-sm-block">\n\s+<div class="container container--dark dark container--bg-surface(?: container--width-[a-z]+)?">/);
});

test('renderNode: a fragment shows its resolved components; an unresolved one leaves a comment', () => {
  const fragment = { type: 'fragment', id: 'header', locked: true, name: 'site-header', variants: ['sticky'], layout: layout({ element: 'header' }), resolved: { blocks: [text('<p>logo</p>')] } };
  assert.match(renderNode(fragment, { grid }), /^<header class="fragment fragment--sticky sticky fragment-header(?: fragment--width-[a-z]+)?">\n  <div class="row">\n    <div class="col-12">/);
  assert.strictEqual(renderNode({ type: 'fragment', ref: 'X', layout: layout() }, { grid }), '<!-- unresolved fragment: X -->');
  assert.match(renderNode({ type: 'fragment', ref: 'X', variants: [], layout: layout(), resolved: { blocks: [] } }, { grid }), /^<div class="fragment(?: fragment--width-[a-z]+)?">/);
  assert.strictEqual(renderNode({ type: 'fragment', layout: layout() }, { grid }), '<!-- unresolved fragment: no reference -->');
});

test('renderNodes: for the author interface, each column says what it holds; empty containers stay to drop into', () => {
  const nodes = [
    {
      type: 'container',
      id: 'main',
      locked: true,
      editable: true,
      variants: [],
      layout: layout(),
      resolved: { blocks: [{ type: 'text', variants: ['x'], id: 'kix.1', locked: false, html: '<p>a</p>', layout: layout() }, { type: 'container', id: 'band', locked: false, editable: false, variants: [], layout: layout(), resolved: { blocks: [] } }] },
    },
  ];
  const html = renderNodes(nodes, { grid, annotate: true });
  assert.match(html, /<div class="col-12" data-seedpage-type="container" data-seedpage-id="main" data-seedpage-locked="yes" data-seedpage-in="" data-seedpage-editable="yes">/);
  assert.match(html, /<div class="col-12" data-seedpage-type="text" data-seedpage-id="kix.1" data-seedpage-locked="no" data-seedpage-in="main" data-seedpage-variants="x">/);
  assert.match(html, /data-seedpage-type="container" data-seedpage-id="band" data-seedpage-locked="no" data-seedpage-in="main" data-seedpage-editable="no"/);
  assert.doesNotMatch(renderNodes(nodes, { grid }), /data-seedpage/);
  assert.match(html, /^<div class="page-root" data-seedpage-root="yes">/, 'the root container, for its editor');
});

test('renderNodes: a piece at the root at the reading width unless its layout says; inside a container it fills it', () => {
  const { gridOf } = require('./grid-adapters');
  const g = gridOf('bootstrap');
  const box = (id, layout = {}, blocks = []) => ({ type: 'container', id, locked: true, variants: [], layout: { spans: {}, hidden: [], ...layout }, resolved: { blocks } });
  const html = renderNodes([box('top', { width: 'full' }), box('main', {}, [box('inner')]), box('foot', { width: 'band' })], { grid: g });
  assert.match(html, /class="container container-top container--width-full"/);
  assert.match(html, /class="container container-main container--width-content"/);
  assert.match(html, /class="container container-inner"/);
  assert.match(html, /class="container container-foot container--width-band"/);
});

test('renderNode: ids in a template fragment carry its place, and do not depend on what the page rendered before', () => {
  const nav = { type: 'nav', variants: [], layout: layout(), items: [{ text: 'FAQs', href: '/faqs/', children: [] }] };
  const footer = { type: 'fragment', id: 'footer', locked: true, name: 'site-footer', variants: [], layout: layout({ element: 'footer' }), resolved: { blocks: [nav] } };
  const page = () => ({ grid, nextId: counter() });
  const shortPage = renderNodes([footer], page());
  const longPage = renderNodes([nav, nav, footer], page());
  assert.match(shortPage, /id="footer-nav-1"/);
  assert.match(longPage, /id="nav-1"[\s\S]*id="nav-2"[\s\S]*id="footer-nav-1"/);
  // a fragment the page placed itself counts with the page's own components
  const placed = { ...footer, id: 'kix.x', locked: false };
  assert.match(renderNodes([nav, placed], page()), /id="nav-1"[\s\S]*id="nav-2"/);
});

test('renderNode: with a piece store, a template fragment renders once for every page that shows it unchanged', () => {
  const nav = { type: 'nav', variants: [], layout: layout(), items: [{ text: 'FAQs', href: '/faqs/', children: [] }] };
  const header = { type: 'fragment', id: 'header', locked: true, name: 'site-header', variants: [], layout: layout({ element: 'header' }), resolved: { blocks: [nav] } };
  const pieces = new Map();
  const first = renderNodes([header, text('<p>a</p>')], { grid, nextId: counter(), pieces });
  const second = renderNodes([header, text('<p>b</p>')], { grid, nextId: counter(), pieces });
  assert.strictEqual(pieces.size, 1);
  assert.strictEqual(first.replace('<p>a</p>', ''), second.replace('<p>b</p>', ''));
  // what it shows changed: another piece
  renderNodes([{ ...header, resolved: { blocks: [{ ...nav, items: [] }] } }], { grid, nextId: counter(), pieces });
  assert.strictEqual(pieces.size, 2);
  // a component that names the page it is on renders with each page
  const share = { type: 'share', variants: [], layout: layout(), rows: [] };
  const footer = { ...header, id: 'footer', resolved: { blocks: [share] } };
  const on = (url) => renderNodes([footer], { grid, nextId: counter(), pieces, page: { url, title: 'T' } });
  assert.notStrictEqual(on('https://example.com/a/'), on('https://example.com/b/'));
  assert.strictEqual(pieces.size, 2);
});
