'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });

test('note: a titled aside the reader is told is a note, its kind a variant', () => {
  const html = renderBlock({ type: 'note', variants: ['warning'], rows: [[text('title'), text('Before you start')], [text('text'), text('Back up the folder.')]] });
  assert.match(html, /<div class="note note--warning warning" role="note">/);
  assert.match(html, /<p class="note__title">Before you start<\/p>/);
  assert.match(html, /<div class="note__text"><p>Back up the folder\.<\/p><\/div>/);
});

test('note: rows without keys, the text alone when there is one cell; empty, nothing', () => {
  assert.doesNotMatch(renderBlock({ type: 'note', variants: [], rows: [[text('Just this.')]] }), /note__title/);
  assert.match(renderBlock({ type: 'note', variants: [], rows: [[text('Tip')], [text('Body')]] }), /note__title">Tip<[\s\S]*<p>Body<\/p>/);
  assert.strictEqual(renderBlock({ type: 'note', variants: [], rows: [] }), '');
});
