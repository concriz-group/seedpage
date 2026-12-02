'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { prioritizeFirstImage } = require('./first-image');

const img = (alt) => `<img src="/${alt}.webp" alt="${alt}" loading="lazy" decoding="async">`;

test('prioritizeFirstImage: the first image of <main> loads at once, with high priority', () => {
  const html = `<header>${img('logo')}</header><main class="region"><section>${img('hero')}</section>${img('card')}</main>`;
  assert.strictEqual(prioritizeFirstImage(html),
    `<header>${img('logo')}</header><main class="region"><section><img src="/hero.webp" alt="hero" fetchpriority="high" decoding="async"></section>${img('card')}</main>`);
});

test('prioritizeFirstImage: a page without <main> gives priority to its first image', () => {
  assert.strictEqual(prioritizeFirstImage(`<p>${img('a')}${img('b')}</p>`), `<p><img src="/a.webp" alt="a" fetchpriority="high" decoding="async">${img('b')}</p>`);
});

test('prioritizeFirstImage: a page without lazy images is left as it is', () => {
  assert.strictEqual(prioritizeFirstImage('<main><p>Text</p></main>'), '<main><p>Text</p></main>');
});
