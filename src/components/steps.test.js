'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');
const { COMPONENTS } = require('.');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const image = { kind: 'image', src: '/a.png', alt: 'The list of sites' };

test('steps: an ordered list, each step its title, what to do and a screenshot', () => {
  const html = renderBlock({ type: 'steps', variants: [], rows: [[text('Open the site'), text('Choose Edit.'), image], [text('Publish'), text('Choose Publish.')]] });
  assert.match(html, /^<ol class="steps">/);
  assert.strictEqual((html.match(/<li class="steps__step">/g) || []).length, 2);
  assert.match(html, /<p class="steps__title">Open the site<\/p>\s*<div class="steps__text"><p>Choose Edit\.<\/p><\/div>\s*<figure class="steps__image"><img src="\/a\.png" alt="The list of sites"/);
  assert.doesNotMatch(html.split('Publish')[1], /steps__image/);
});

test('steps: a step without a title is left out and warned; none, nothing', () => {
  const block = { type: 'steps', variants: [], rows: [[text(''), text('Lost')], [text('Kept')]] };
  assert.doesNotMatch(renderBlock(block), /Lost/);
  assert.match(renderBlock(block), /steps__title">Kept</);
  assert.doesNotMatch(renderBlock(block), /steps__text/);
  assert.deepStrictEqual(COMPONENTS.steps.prepare(block).warnings, [{ code: 'untitled_step', number: 1 }]);
  assert.strictEqual(renderBlock({ type: 'steps', variants: [], rows: [] }), '');
});
