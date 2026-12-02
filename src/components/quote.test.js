'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');
const { quoteFields } = require('./quote');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const photo = { kind: 'image', src: '/rita.webp', alt: 'x' };

test('quote: the words, then who said them, with their photo named after them', () => {
  const html = renderBlock({ type: 'quote', variants: [], rows: [['text', text('Best risotto in town.')], ['name', text('Rita Alves')], ['roles', text('Guest')], ['photo', photo]] }, {});
  assert.match(html, /<figure class="quote">\s*<blockquote class="quote__text"><p>Best risotto in town\.<\/p><\/blockquote>/);
  assert.match(html, /<figcaption class="quote__by"><img class="quote__photo" src="\/rita\.webp" alt="Rita Alves"/);
  assert.match(html, /<span class="quote__name">Rita Alves<\/span><span class="quote__roles">Guest<\/span>/);
});

test('quote: rows without keys are read in order; no one named, no caption', () => {
  assert.deepStrictEqual(quoteFields({ rows: [[text('Wow.')], [text('Paulo')], [text('Designer')], [photo]] }), { text: '<p>Wow.</p>', name: 'Paulo', roles: 'Designer', photo });
  const alone = renderBlock({ type: 'quote', variants: ['big'], rows: [['text', text('Just words.')]] }, {});
  assert.match(alone, /class="quote quote--big big"/);
  assert.doesNotMatch(alone, /figcaption/);
});
