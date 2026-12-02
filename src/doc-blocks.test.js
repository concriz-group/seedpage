'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { parseDocBlocks, RANGE_PREFIX } = require('./doc-blocks');
const { exampleDoc } = require('./example-doc');

const FRAGMENT = 'https://docs.google.com/document/d/FRAGMENT_ID_xxxxxxxx/edit';

/** A Doc with a named range around each table whose index is listed in `ids`. */
function docWithRanges(blocks, ids = {}) {
  const doc = exampleDoc({ documentId: 'DOC', title: 'page', blocks });
  const tables = doc.body.content.filter((el) => el.table);
  const namedRanges = Object.fromEntries(
    Object.entries(ids).map(([i, id]) => [`${RANGE_PREFIX}${id}`, { name: `${RANGE_PREFIX}${id}`, namedRanges: [{ namedRangeId: `kix.${i}`, name: `${RANGE_PREFIX}${id}`, ranges: [{ startIndex: tables[i].startIndex, endIndex: tables[i].endIndex }] }] }])
  );
  return { ...doc, namedRanges: { ...namedRanges, other: { name: 'other', namedRanges: [{ namedRangeId: 'x', ranges: [{ startIndex: 0, endIndex: 999 }] }] } } };
}

test('parseDocBlocks: text and component tables in order, the title from the Heading 1', () => {
  const doc = docWithRanges(
    [
      { h1: 'Surf camps' },
      { p: 'Waves for everyone.' },
      { name: 'hero', variants: ['dark'], rows: [['Big title']] },
      { p: 'More text.' },
      { name: 'separator', rows: [] },
      { name: 'fragment', rows: [[{ link: 'Footer', href: FRAGMENT }]] },
    ],
    { 0: 'kix.hero', 2: 'kix.frag' }
  );
  const { docId, title, blocks, warnings } = parseDocBlocks(doc);
  assert.strictEqual(docId, 'DOC');
  assert.strictEqual(title, 'Surf camps');
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(
    blocks.map((b) => [b.type, b.variants, b.id]),
    [
      ['text', [], null],
      ['hero', ['dark'], 'kix.hero'],
      ['text', [], null],
      ['separator', [], null],
      ['fragment', [], 'kix.frag'],
    ]
  );
  assert.strictEqual(blocks[0].html, '<h1>Surf camps</h1><p>Waves for everyone.</p>');
  assert.deepStrictEqual(blocks[1].rows, [[{ kind: 'richtext', html: '<p>Big title</p>', text: 'Big title' }]]);
  assert.strictEqual(blocks[3].single, true);
  assert.strictEqual(blocks[3].label, 'separator');
  assert.strictEqual(blocks[4].ref, 'FRAGMENT_ID_xxxxxxxx');
  assert.strictEqual(blocks[4].rows[0][0].kind, 'link', 'its link kept, for its dialog to show and write back');
});

test('parseDocBlocks: a Doc without a Heading 1 warns; horizontal rules are dropped', () => {
  const { title, blocks, warnings } = parseDocBlocks(exampleDoc({ documentId: 'D', title: 't', blocks: [{ p: 'a' }, { hr: true }, { p: 'b' }] }));
  assert.strictEqual(title, '');
  assert.deepStrictEqual(warnings, [{ code: 'missing_title' }]);
  assert.deepStrictEqual(blocks.map((b) => b.html), ['<p>a</p><p>b</p>']);
});

test('parseDocBlocks: a Heading 1 inside a table, such as a hero\'s title, is the title', () => {
  const doc = exampleDoc({ documentId: 'D', title: 't', blocks: [{ name: 'hero', rows: [[{ title: 'Big title', level: 1 }]] }, { h1: 'Later' }] });
  assert.strictEqual(parseDocBlocks(doc).title, 'Big title');
});

test('parseDocBlocks: a fragment table without a link has no reference', () => {
  const { blocks } = parseDocBlocks(exampleDoc({ documentId: 'D', title: 't', blocks: [{ h1: 'x' }, { name: 'fragment', rows: [['nothing']] }] }));
  assert.strictEqual(blocks[1].ref, null);
});

test('parseDocBlocks: a Doc with tabs reads its first tab and that tab\'s named ranges', () => {
  const inner = docWithRanges([{ h1: 'Tabbed' }, { name: 'hero', rows: [['x']] }], { 0: 'kix.t' });
  const tabbed = { documentId: 'T', title: 't', tabs: [{ documentTab: { body: inner.body, inlineObjects: {}, namedRanges: inner.namedRanges } }, { documentTab: { body: { content: [] } } }] };
  const { title, blocks } = parseDocBlocks(tabbed);
  assert.strictEqual(title, 'Tabbed');
  assert.strictEqual(blocks[1].id, 'kix.t');
});

test('parseDocBlocks: text in a named range of its own is one block with that identity; its edges split the text around it', () => {
  const doc = exampleDoc({ documentId: 'DOC', title: 'page', blocks: [{ p: 'A' }, { p: 'B' }, { p: 'C' }, { name: 'hero', rows: [['T']] }, { p: 'D' }] });
  const paras = doc.body.content.filter((el) => el.paragraph);
  const named = `${RANGE_PREFIX}txt`;
  doc.namedRanges = { [named]: { name: named, namedRanges: [{ namedRangeId: 'k', name: named, ranges: [{ startIndex: paras[1].startIndex, endIndex: paras[2].endIndex }] }] } };
  const blocks = parseDocBlocks(doc).blocks;
  assert.deepStrictEqual(blocks.map((b) => [b.type, b.id]), [['text', null], ['text', 'txt'], ['hero', null], ['text', null]]);
  assert.match(blocks[1].html, /B[\s\S]*C/);
  assert.deepStrictEqual([blocks[1].start, blocks[1].end], [paras[1].startIndex, paras[2].endIndex]);
});
