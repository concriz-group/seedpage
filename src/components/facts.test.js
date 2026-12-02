'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { prepareTree } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');

const text = (s, html = `<p>${s}</p>`) => ({ kind: 'richtext', html, text: s });
const prepare = (block) => prepareTree({ regions: [{ name: 'main', blocks: [block] }], warnings: [] });

test('facts: label | value rows become a description list', () => {
  const html = renderBlock({ type: 'facts', variants: [], rows: [[text('Duration'), text('7 days')], [text('Price <USD>'), text('From <b>2,400</b>', '<p>From <strong>2,400</strong></p>')]] });
  assert.strictEqual(html, [
    '<dl class="facts">',
    '<div class="facts__item"><dt class="facts__term">Duration</dt><dd class="facts__value"><p>7 days</p></dd></div>',
    '<div class="facts__item"><dt class="facts__term">Price &lt;USD&gt;</dt><dd class="facts__value"><p>From <strong>2,400</strong></p></dd></div>',
    '</dl>',
  ].join('\n'));
});

test('facts: a row without a value warns and keeps the label', () => {
  const tree = prepare({ type: 'facts', variants: [], rows: [[text('Duration')]] });
  assert.deepStrictEqual(tree.warnings, [{ code: 'incomplete_fact', label: 'Duration' }]);
  assert.match(renderBlock(tree.regions[0].blocks[0]), /<dd class="facts__value"><\/dd>/);
});

test('carousel (gallery): image-only slides need no titles', () => {
  const img = (n) => [{ kind: 'image', src: `/g${n}.webp`, alt: `Photo ${n}` }];
  const tree = prepare({ type: 'carousel', variants: ['gallery'], rows: [img(1), img(2)] });
  assert.deepStrictEqual(tree.warnings, []);
});
