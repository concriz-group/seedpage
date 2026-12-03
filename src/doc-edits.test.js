'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { indexAfter, tableOf, tableAt, fillRequests, resizeRequests, insertTableRequests, deleteRequests, nameRequests, emptyTableSize } = require('./doc-edits');
const { batchUpdate } = require('./docs-fake');
const { parseDocBlocks } = require('./doc-blocks');
const b = require('../fixtures/docs-builder');

const page = () => b.doc('D', 'd', [b.table([[b.cell('main')]]), b.h1('Title'), b.p('Intro'), b.table([[b.cell('teaser'), b.cell('')], [b.cell('title'), b.cell('Old')]], { id: 't1' })]);
const blocks = (doc) => parseDocBlocks(doc).blocks;

test('insertTableRequests then fillRequests: a component after a block, named, with its rows and styles', () => {
  let doc = page();
  const intro = blocks(doc).find((x) => x.type === 'text');
  doc = batchUpdate(doc, insertTableRequests({ index: indexAfter(intro), rows: 3, columns: 2, id: 'new1' }));
  const table = tableOf(doc, 'new1');
  assert.ok(table, 'the named range covers the new table');
  doc = batchUpdate(doc, fillRequests(table, [['cta (green)'], ['Book a table', [{ text: 'Call us', bold: true }, { text: 'today' }]], [{ text: 'Visit', href: 'https://x.example/' }]]));
  const cta = blocks(doc).find((x) => x.type === 'cta');
  assert.deepStrictEqual([cta.id, cta.variants], ['new1', ['green']]);
  assert.deepStrictEqual(cta.rows[0].map((c) => c.text), ['Book a table', 'Call us today']);
  assert.strictEqual(cta.rows[0][1].html, '<p><strong>Call us</strong></p><p>today</p>');
  assert.deepStrictEqual(cta.rows[1][0], { kind: 'link', href: 'https://x.example/', text: 'Visit', fileId: null });
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').id, 't1', 'the other component keeps its identity');
  const after = batchUpdate(doc, insertTableRequests({ index: indexAfter(blocks(doc).find((x) => x.type === 'teaser')), rows: 1, columns: 1, id: 'last' }));
  assert.ok(tableOf(after, 'last'), 'after a table, in the paragraph that follows it');
  assert.strictEqual(emptyTableSize(1, 1), 5);
});

test('fillRequests and resizeRequests: a component rewritten in place keeps its named range', () => {
  let doc = page();
  doc = batchUpdate(doc, resizeRequests(tableOf(doc, 't1'), 4));
  assert.strictEqual(tableOf(doc, 't1').table.tableRows.length, 4);
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser (wide)'], ['title', 'New'], ['text', ['Line one', 'Line two']], [[{ text: 'Item', bullet: true }, { text: 'Big', style: 'HEADING_2' }]]]));
  const teaser = blocks(doc).find((x) => x.type === 'teaser');
  assert.deepStrictEqual([teaser.id, teaser.variants], ['t1', ['wide']]);
  assert.deepStrictEqual(teaser.rows.map((r) => r.map((c) => c.text ?? '')), [['title', 'New'], ['text', 'Line one Line two'], ['Item Big', '']]);
  assert.strictEqual(teaser.rows[2][0].html, '<ul><li>Item</li></ul><h2>Big</h2>');
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser (wide)'], [null, 'Kept?']]));
  assert.deepStrictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0].map((c) => c.text), ['title', 'Kept?'], 'a null cell is left as it is');
  doc = batchUpdate(doc, resizeRequests(tableOf(doc, 't1'), 2));
  assert.deepStrictEqual(blocks(doc).find((x) => x.type === 'teaser').rows.map((r) => r.map((c) => c.text)), [['title', 'Kept?']]);
  assert.deepStrictEqual(resizeRequests(tableOf(doc, 't1'), 2), []);
});

test('deleteRequests and nameRequests: a component removed with its range; an unnamed table gets one', () => {
  let doc = page();
  doc = batchUpdate(doc, deleteRequests(tableOf(doc, 't1'), 't1'));
  assert.ok(!blocks(doc).some((x) => x.type === 'teaser'));
  assert.strictEqual(doc.namedRanges['cms:t1'], undefined);
  const marker = blocks(doc).find((x) => x.single);
  doc = batchUpdate(doc, nameRequests(tableAt(doc, marker.start), 'm1'));
  assert.strictEqual(blocks(doc).find((x) => x.single).id, 'm1');
  assert.strictEqual(tableOf(doc, 'missing'), null);
  assert.strictEqual(tableAt(doc, 99999), null);
  assert.deepStrictEqual(deleteRequests({ startIndex: 1, endIndex: 5 }, null), [{ deleteContentRange: { range: { startIndex: 1, endIndex: 5 } } }]);
});

test('fillRequests: a cell rewritten loses the heading and bullet of the text it had, where the new one has none', () => {
  let doc = page();
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', [{ text: 'Big', style: 'HEADING_2' }, { text: 'small' }]]]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<h2>Big</h2><p>small</p>');
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', ['Plain', 'Lines']]]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>Plain</p><p>Lines</p>');
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', [{ text: 'Point', bullet: true }]]]));
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', 'No point']]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>No point</p>');
});

test('fillRequests: new text never takes the bold, link or bullet the cell\'s last paragraph had', () => {
  let doc = page();
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', [{ text: 'Plain' }, { text: 'Point', bullet: true }]]]));
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', 'Changed']]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>Changed</p>');
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', [{ text: 'Plain' }, { text: 'Strong', bold: true, href: 'https://x.example/' }]]]));
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', 'x']]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>x</p>');
  // the parts make the text
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', [{ text: 'wrong', runs: [{ text: 'a' }, { text: 'b', italic: true }] }]]]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>a<em>b</em></p>');
});

test('fillRequests: a paragraph\'s styled parts are written as styled runs, and new text takes none of them', () => {
  let doc = page();
  const styled = [{ text: 'We open Monday', runs: [{ text: 'We open ' }, { text: 'Monday', bold: true, italic: true }] }, { text: 'see hours', style: 'HEADING_3', runs: [{ text: 'see ' }, { text: 'hours', href: 'https://x.example/' }] }];
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', styled]]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>We open <em><strong>Monday</strong></em></p><h3>see <a href="https://x.example/">hours</a></h3>');
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', 'x']]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>x</p>');
  // the parts make the text
  doc = batchUpdate(doc, fillRequests(tableOf(doc, 't1'), [['teaser'], ['title', [{ text: 'wrong', runs: [{ text: 'a' }, { text: 'b', italic: true }] }]]]));
  assert.strictEqual(blocks(doc).find((x) => x.type === 'teaser').rows[0][1].html, '<p>a<em>b</em></p>');
});
