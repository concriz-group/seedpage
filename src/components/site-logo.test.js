'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { renderBlock } = require('../render-blocks');

const img = { kind: 'image', src: '/mark.svg', alt: 'SeedPage' };
const logo = (rows, variants = []) => ({ type: 'site-logo', variants, rows, text: 'SeedPage' });

test('site-logo: an image alone, or the name when there is none', () => {
  assert.ok(!renderBlock(logo([[img]])).includes('site-logo__name'));
  assert.ok(renderBlock(logo([])).includes('>SeedPage</a>'));
});

test('site-logo (with-name): the image and the site name beside it', () => {
  const html = renderBlock(logo([[img]], ['with-name']));
  assert.ok(html.includes('site-logo--with-name'));
  assert.ok(html.includes('<span class="site-logo__name">SeedPage</span>'));
  // the name already says it: the image is not read out a second time
  assert.ok(html.includes('alt=""'));
});

test('site-logo (with-name): without an image, the name only once', () => {
  assert.strictEqual(renderBlock(logo([], ['with-name'])).split('SeedPage').length, 2);
});
