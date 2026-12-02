'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { batchUpdate, textOf } = require('./docs-fake');
const b = require('../fixtures/docs-builder');

const base = () => b.doc('D', 'd', [b.p('Hello'), b.p('World')]);
const texts = (doc) => doc.body.content.filter((el) => el.paragraph).map((el) => textOf(el.paragraph));

test('insertText: inside a paragraph, and new paragraphs with newlines', () => {
  let doc = batchUpdate(base(), [{ insertText: { location: { index: 6 }, text: ', dear' } }]);
  assert.deepStrictEqual(texts(doc), ['Hello, dear\n', 'World\n']);
  doc = batchUpdate(doc, [{ insertText: { location: { index: 1 }, text: 'Title\n' } }]);
  assert.deepStrictEqual(texts(doc), ['Title\n', 'Hello, dear\n', 'World\n']);
  assert.strictEqual(doc.body.content[1].startIndex, 1);
  assert.strictEqual(doc.body.content[2].startIndex, 7);
  assert.throws(() => batchUpdate(base(), [{ insertText: { location: { index: 999 }, text: 'x' } }]), /no paragraph/);
});

test('insertTable: a table after a new line at the index, its cells filled from the last one', () => {
  let doc = batchUpdate(base(), [{ insertTable: { rows: 2, columns: 2, location: { index: 7 } } }]);
  const table = doc.body.content.find((el) => el.table);
  assert.strictEqual(table.startIndex, 8);
  assert.deepStrictEqual(table.table.tableRows.map((r) => r.tableCells.length), [2, 2]);
  const cells = table.table.tableRows.flatMap((r) => r.tableCells);
  const requests = cells.map((c, i) => ({ insertText: { location: { index: c.content[0].startIndex }, text: `c${i}` } })).reverse();
  doc = batchUpdate(doc, requests);
  const filled = doc.body.content.find((el) => el.table).table.tableRows.flatMap((r) => r.tableCells.map((c) => textOf(c.content[0].paragraph)));
  assert.deepStrictEqual(filled, ['c0\n', 'c1\n', 'c2\n', 'c3\n']);
  assert.deepStrictEqual(texts(doc), ['Hello\n', '\n', 'World\n']);
  assert.throws(() => batchUpdate(doc, [{ insertTable: { rows: 1, columns: 1, location: { index: doc.body.content.find((el) => el.table).startIndex + 3 } } }]), /not a body paragraph/);
});

test('deleteContentRange: a whole table, text in a paragraph, text across paragraphs, text in a cell', () => {
  const withTable = batchUpdate(base(), [{ insertTable: { rows: 1, columns: 1, location: { index: 7 } } }]);
  const table = withTable.body.content.find((el) => el.table);
  const gone = batchUpdate(withTable, [{ deleteContentRange: { range: { startIndex: table.startIndex, endIndex: table.endIndex } } }]);
  assert.ok(!gone.body.content.some((el) => el.table));
  assert.deepStrictEqual(texts(batchUpdate(base(), [{ deleteContentRange: { range: { startIndex: 2, endIndex: 4 } } }])), ['Hlo\n', 'World\n']);
  assert.deepStrictEqual(texts(batchUpdate(base(), [{ deleteContentRange: { range: { startIndex: 4, endIndex: 9 } } }])), ['Helrld\n']);
  const cellText = batchUpdate(withTable, [{ insertText: { location: { index: table.table.tableRows[0].tableCells[0].content[0].startIndex }, text: 'abc' } }]);
  const cell = cellText.body.content.find((el) => el.table).table.tableRows[0].tableCells[0];
  const trimmed = batchUpdate(cellText, [{ deleteContentRange: { range: { startIndex: cell.content[0].startIndex, endIndex: cell.content[0].startIndex + 2 } } }]);
  assert.strictEqual(textOf(trimmed.body.content.find((el) => el.table).table.tableRows[0].tableCells[0].content[0].paragraph), 'c\n');
  assert.throws(() => batchUpdate(withTable, [{ deleteContentRange: { range: { startIndex: table.startIndex, endIndex: table.startIndex + 2 } } }]), /part of a table|across cells/);
});

test('named ranges are created, move with the text, and are deleted by name', () => {
  let doc = batchUpdate(base(), [{ createNamedRange: { name: 'cms:a', range: { startIndex: 7, endIndex: 13 } } }]);
  assert.deepStrictEqual(doc.namedRanges['cms:a'].namedRanges[0].ranges, [{ startIndex: 7, endIndex: 13 }]);
  doc = batchUpdate(doc, [{ insertText: { location: { index: 1 }, text: 'Hi ' } }]);
  assert.deepStrictEqual(doc.namedRanges['cms:a'].namedRanges[0].ranges, [{ startIndex: 10, endIndex: 16 }]);
  doc = batchUpdate(doc, [{ deleteContentRange: { range: { startIndex: 1, endIndex: 4 } } }]);
  assert.deepStrictEqual(doc.namedRanges['cms:a'].namedRanges[0].ranges, [{ startIndex: 7, endIndex: 13 }]);
  doc = batchUpdate(doc, [{ deleteContentRange: { range: { startIndex: 8, endIndex: 11 } } }]);
  assert.deepStrictEqual(doc.namedRanges['cms:a'].namedRanges[0].ranges, [{ startIndex: 7, endIndex: 10 }]);
  doc = batchUpdate(doc, [{ deleteNamedRange: { name: 'cms:a' } }]);
  assert.deepStrictEqual(doc.namedRanges, {});
  assert.doesNotThrow(() => batchUpdate(b.doc('E', 'e', [b.p('x')]), [{ deleteNamedRange: { name: 'nope' } }]));
});

test('text styles, paragraph styles and bullets on a range', () => {
  const doc = batchUpdate(base(), [
    { updateTextStyle: { range: { startIndex: 1, endIndex: 3 }, textStyle: { bold: true, link: { url: 'https://x.example/' } }, fields: 'bold,link' } },
    { updateParagraphStyle: { range: { startIndex: 1, endIndex: 2 }, paragraphStyle: { namedStyleType: 'HEADING_1' }, fields: 'namedStyleType' } },
    { createParagraphBullets: { range: { startIndex: 7, endIndex: 8 }, bulletPreset: 'BULLET_DISC_CIRCLE_SQUARE' } },
  ]);
  const [first, second] = doc.body.content.filter((el) => el.paragraph);
  assert.deepStrictEqual(first.paragraph.elements[0].textRun, { content: 'He', textStyle: { bold: true, link: { url: 'https://x.example/' } } });
  assert.strictEqual(first.paragraph.paragraphStyle.namedStyleType, 'HEADING_1');
  assert.ok(second.paragraph.bullet);
  assert.throws(() => batchUpdate(base(), [{ replaceAllText: {} }]), /not supported/);
});

test('a document without a section break gets one, as the API always has', () => {
  const doc = batchUpdate({ documentId: 'X', body: { content: [{ paragraph: { elements: [{ textRun: { content: 'a\n', textStyle: {} } }] } }] } }, []);
  assert.ok(doc.body.content[0].sectionBreak);
  assert.strictEqual(doc.body.content[1].startIndex, 1);
});

test('table rows are added below or above a row and deleted; the named range around the table follows', () => {
  let doc = batchUpdate(base(), [{ insertTable: { rows: 2, columns: 2, location: { index: 7 } } }]);
  const start = doc.body.content.find((el) => el.table).startIndex;
  const end = doc.body.content.find((el) => el.table).endIndex;
  doc = batchUpdate(doc, [{ createNamedRange: { name: 'cms:t', range: { startIndex: start, endIndex: end } } }]);
  doc = batchUpdate(doc, [{ insertTableRow: { tableCellLocation: { tableStartLocation: { index: start }, rowIndex: 1, columnIndex: 0 }, insertBelow: true } }]);
  let table = doc.body.content.find((el) => el.table);
  assert.strictEqual(table.table.tableRows.length, 3);
  assert.deepStrictEqual(doc.namedRanges['cms:t'].namedRanges[0].ranges, [{ startIndex: table.startIndex, endIndex: table.endIndex }]);
  doc = batchUpdate(doc, [{ insertTableRow: { tableCellLocation: { tableStartLocation: { index: start }, rowIndex: 0, columnIndex: 0 }, insertBelow: false } }]);
  doc = batchUpdate(doc, [{ deleteTableRow: { tableCellLocation: { tableStartLocation: { index: start }, rowIndex: 0, columnIndex: 0 } } }]);
  table = doc.body.content.find((el) => el.table);
  assert.strictEqual(table.table.tableRows.length, 3);
  assert.deepStrictEqual(doc.namedRanges['cms:t'].namedRanges[0].ranges, [{ startIndex: table.startIndex, endIndex: table.endIndex }]);
  assert.throws(() => batchUpdate(doc, [{ deleteTableRow: { tableCellLocation: { tableStartLocation: { index: 1 }, rowIndex: 0 } } }]), /no table starts/);
});

test('docs fake: deleteTableColumn takes a column out of every row; the named range still covers the table', () => {
  const b = require('../fixtures/docs-builder');
  let doc = b.doc('D', 'd', [b.table([[b.cell('k'), b.cell('v')], [b.cell('a'), b.cell('b')]], { id: 'x' })]);
  const start = doc.body.content.find((el) => el.table).startIndex;
  doc = batchUpdate(doc, [{ deleteTableColumn: { tableCellLocation: { tableStartLocation: { index: start }, rowIndex: 0, columnIndex: 0 } } }]);
  const table = doc.body.content.find((el) => el.table);
  assert.deepStrictEqual(table.table.tableRows.map((r) => r.tableCells.map((c) => c.content.map((el) => textOf(el.paragraph)).join("").trim())), [['v'], ['b']]);
  assert.strictEqual(table.table.columns, 1);
  assert.deepStrictEqual(doc.namedRanges['cms:x'].namedRanges[0].ranges, [{ startIndex: table.startIndex, endIndex: table.endIndex }]);
});
