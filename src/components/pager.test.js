'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');

test('pager: a labeled nav with the page before and after, each named', () => {
  const html = renderBlock({ type: 'pager', variants: [], previous: { text: 'Install', href: '/docs/install/' }, next: { text: 'Publish & go', href: '/docs/publish/' } });
  assert.match(html, /^<nav class="pager" aria-label="Pages of this guide">/);
  assert.match(html, /<a class="pager__link pager__link--previous" href="\/docs\/install\/" rel="prev"><span class="pager__label">Previous<\/span><span class="pager__title">Install<\/span><\/a>/);
  assert.match(html, /href="\/docs\/publish\/" rel="next"><span class="pager__label">Next<\/span><span class="pager__title">Publish &amp; go<\/span>/);
});

test('pager: only the side there is; none, nothing', () => {
  assert.doesNotMatch(renderBlock({ type: 'pager', variants: [], previous: null, next: { text: 'A', href: '/a/' } }), /previous/);
  assert.strictEqual(renderBlock({ type: 'pager', variants: [] }), '');
});
