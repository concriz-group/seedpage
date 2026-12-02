'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const link = (href, t) => ({ kind: 'link', href, text: t });

test('products: photo, name, price, description, and the buy and WhatsApp buttons', () => {
  const html = renderBlock({ type: 'products', variants: [], rows: [[{ kind: 'image', src: '/mug.webp', alt: '' }, text('Stoneware mug'), text('€ 24'), text('Hand-thrown.'), link('https://pay.example/mug', 'Buy'), link('https://wa.me/1?text=x', 'Order on WhatsApp')]] }, {});
  assert.match(html, /<img class="products__image" src="\/mug\.webp" alt="Stoneware mug"/);
  assert.match(html, /<h3 class="products__name">Stoneware mug<\/h3>\s*<p class="products__price">€ 24<\/p>\s*<p class="products__description">Hand-thrown\.<\/p>/);
  assert.match(html, /<a class="button products__buy" href="https:\/\/pay\.example\/mug">Buy<\/a><a class="button products__chat" href="https:\/\/wa\.me\/1\?text=x">Order on WhatsApp<\/a>/);
});

test('products: what a product lacks is left out; empty rows are no product', () => {
  const html = renderBlock({ type: 'products', variants: [], rows: [[{ kind: 'empty' }, text('Bowl'), { kind: 'empty' }, { kind: 'empty' }, { kind: 'empty' }, { kind: 'empty' }], [{ kind: 'empty' }]] }, {});
  assert.strictEqual((html.match(/products__item/g) || []).length, 1);
  assert.doesNotMatch(html, /products__(media|price|description|actions)/);
});
