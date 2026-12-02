'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { prepareTree } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');

const rich = (html) => ({ kind: 'richtext', html, text: html.replace(/<[^>]+>/g, '') });
const link = (href, t) => ({ kind: 'link', href, text: t });
const render = (rows) => renderBlock(prepareTree({ regions: [{ name: 'main', blocks: [{ type: 'cards', variants: [], rows }] }], warnings: [] }).regions[0].blocks[0]);

test('cards: a card\'s link names the card, so repeated "Learn more" links can be told apart', () => {
  const html = render([
    [{ kind: 'empty' }, rich('<p><strong>Taxes &amp; returns</strong></p><p>On time.</p>'), link('/services/', 'Learn more')],
    [{ kind: 'empty' }, rich('<h3>Payroll</h3><p>Every month.</p>'), link('/services/', 'Learn more')],
  ]);
  assert.match(html, /<a class="button" href="\/services\/">Learn more<span class="visually-hidden">: Taxes &amp; returns<\/span><\/a>/);
  assert.match(html, /Learn more<span class="visually-hidden">: Payroll<\/span><\/a>/);
});

test('cards: a link that already says the card\'s title, or a card without one, is left as written', () => {
  const html = render([
    [{ kind: 'empty' }, rich('<p><strong>Payroll</strong></p>'), link('/p/', 'See payroll')],
    [{ kind: 'empty' }, rich('<p>No title here.</p>'), link('/q/', 'Learn more')],
  ]);
  assert.match(html, /<a class="button" href="\/p\/">See payroll<\/a>/);
  assert.match(html, /<a class="button" href="\/q\/">Learn more<\/a>/);
});
