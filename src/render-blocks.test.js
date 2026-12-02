'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('./render-blocks');

test('renderBlock: a template component renders from its template; without one it shows as written', () => {
  const { createTemplates } = require('./component-templates');
  const specs = { 'price-box': { fields: [{ name: 'price', kind: 'text' }], items: [], variants: [], description: '' } };
  const block = { type: 'price-box', variants: [], rows: [[{ kind: 'richtext', text: 'price', html: '<p>price</p>' }, { kind: 'richtext', text: '9', html: '<p>9</p>' }]] };
  const templates = createTemplates([{ key: 'price-box/price-box', source: '<b>{{ price }}</b>', origin: {} }], specs);
  assert.strictEqual(renderBlock(block, { templates }), '<div class="price-box">\n<b>9</b>\n</div>');
  assert.match(renderBlock(block, { templates: createTemplates([], specs) }), /^<!-- unknown block: price-box -->/);
});
