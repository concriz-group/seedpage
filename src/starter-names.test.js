'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { starterNameRequests, idsOf } = require('./starter-names');
const { exampleDoc } = require('./example-doc');
const { parseDocBlocks } = require('./doc-blocks');
const { batchUpdate } = require('./docs-fake');
const { loadStarter } = require('./starter-files');

/** A page as Drive makes it from HTML: its content, none of its names. */
const imported = (model) => ({ ...exampleDoc({ documentId: 'd', title: model.title, blocks: model.content }), namedRanges: {} });

test('starter names: a page imported without names gets its starter ids, tables and text in their order', () => {
  const model = loadStarter('blog').pages.find((p) => /posts?\//.test(p.path) && p.model.content.some((c) => c.id && !c.rows))?.model || loadStarter('restaurant').pages.find((p) => p.path === 'en/index').model;
  const doc = imported(model);
  const requests = starterNameRequests(doc, model);
  assert.ok(requests.length);
  const named = parseDocBlocks(batchUpdate(doc, requests)).blocks.filter((b) => b.id).map((b) => b.id);
  const { tables, texts } = idsOf(model);
  assert.deepStrictEqual(named.sort(), [...tables, ...texts].filter(Boolean).sort());
});

test('starter names: a Doc that does not match its model is left alone', () => {
  const model = { content: [{ name: 'lead', id: 'lead', rows: [['x']] }, { p: 'a', id: 't' }] };
  const other = { content: [{ name: 'lead', rows: [['x']] }, { name: 'quote', rows: [['y']] }] };
  assert.deepStrictEqual(starterNameRequests(imported(other), model), []);
  assert.deepStrictEqual(idsOf({ content: [{ p: 'a' }, { hr: true }, { p: 'b', id: 'x' }, { name: 'c', rows: [] }] }), { tables: [null], texts: [null] });
  assert.deepStrictEqual(idsOf({}), { tables: [], texts: [] });
});
