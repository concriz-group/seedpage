'use strict';

/**
 * The author interface's changes to a page Doc, as Docs API batchUpdate
 * requests computed from the Doc as it is now (pure: Doc JSON in, requests out).
 * Components are tables named `cms:<id>`; a change that needs the Doc as it is
 * after a first batch (filling a table just inserted) is a second step.
 */

const { RANGE_PREFIX } = require('./doc-blocks');

/** The size of an empty table, as the Docs API counts it (table, rows, cells and their empty paragraphs). */
const emptyTableSize = (rows, columns) => 2 + rows * (1 + 2 * columns);

/** The table element whose named range is `cms:<id>`. */
function tableOf(doc, id) {
  const range = doc.namedRanges?.[`${RANGE_PREFIX}${id}`]?.namedRanges?.[0]?.ranges?.[0];
  if (!range) return null;
  return (doc.body?.content || []).find((el) => el.table && el.startIndex >= range.startIndex && el.endIndex <= range.endIndex) || null;
}

/** The table starting where a marker or component block of the Doc starts. */
const tableAt = (doc, start) => (doc.body?.content || []).find((el) => el.table && el.startIndex === start) || null;

/**
 * A cell's new value as paragraphs: a string (lines), or
 * [{ text, style?: 'HEADING_1'…, bold?: true, href?: url, bullet?: true, runs?: [{ text, bold?, italic?, href? }] }];
 * or an image, { image: uri } (a Doc's own image moved: its address as the Docs API gives it).
 */
function paragraphsOf(value) {
  // a paragraph with parts is their text, whatever its own says
  if (Array.isArray(value)) return value.map((p) => (typeof p === 'string' ? { text: p } : p.runs ? { ...p, text: p.runs.map((r) => String(r.text ?? '')).join('') } : p));
  if (value && typeof value === 'object') return [value];
  return String(value ?? '').split('\n').map((text) => ({ text }));
}

/** A paragraph's styled parts: its runs, or the whole paragraph as one ({ text, bold?, href? }, as before runs). */
const runsOf = (p) => p.runs || [{ text: p.text, bold: p.bold, href: p.href }];

/** Requests that write paragraphs from `start`, each saying its heading, bullet, and the bold, italic and link of each part. */
function paragraphRequests(start, paragraphs) {
  const out = [];
  const text = paragraphs.map((p) => p.text).join('\n');
  if (text) out.push({ insertText: { location: { index: start }, text } });
  // every paragraph says its heading, bullet, bold and link: new text would take the old text's, as typing in Docs does
  let at = start;
  for (const p of paragraphs) {
    const paragraphRange = { startIndex: at, endIndex: at + p.text.length + 1 };
    out.push({ updateParagraphStyle: { range: paragraphRange, paragraphStyle: { namedStyleType: p.style || 'NORMAL_TEXT' }, fields: 'namedStyleType' } });
    out.push(p.bullet ? { createParagraphBullets: { range: paragraphRange, bulletPreset: 'BULLET_DISC_CIRCLE_SQUARE' } } : { deleteParagraphBullets: { range: paragraphRange } });
    let from = at;
    for (const run of runsOf(p)) {
      const textStyle = { ...(run.bold ? { bold: true } : {}), ...(run.italic ? { italic: true } : {}), ...(run.href ? { link: { url: run.href } } : {}) };
      if (run.text) out.push({ updateTextStyle: { range: { startIndex: from, endIndex: from + run.text.length }, textStyle, fields: 'bold,italic,link' } });
      from += run.text.length;
    }
    at += p.text.length + 1;
  }
  return out;
}

/** Requests that replace the text of one cell with `value`. */
function cellRequests(cell, value) {
  const first = cell.content[0];
  const start = first.startIndex;
  const end = cell.endIndex - 1;
  const out = [];
  if (end > start) out.push({ deleteContentRange: { range: { startIndex: start, endIndex: end } } });
  if (value?.image) return [...out, { insertInlineImage: { location: { index: start }, uri: value.image } }];
  return [...out, ...paragraphRequests(start, paragraphsOf(value))];
}

/**
 * Requests that replace a named run of text in the body ({ start, end } as doc-blocks.js gives it)
 * with paragraphs, and name the new run as the old one was.
 */
function textRequests({ start, end }, id, value) {
  const paragraphs = paragraphsOf(value);
  const length = paragraphs.reduce((n, p) => n + p.text.length + 1, 0);
  return [
    { deleteNamedRange: { name: `${RANGE_PREFIX}${id}` } },
    ...(end - 1 > start ? [{ deleteContentRange: { range: { startIndex: start, endIndex: end - 1 } } }] : []),
    ...paragraphRequests(start, paragraphs),
    { createNamedRange: { name: `${RANGE_PREFIX}${id}`, range: { startIndex: start, endIndex: start + length - 1 } } },
  ];
}

/**
 * Requests that write rows (the component's first row is its name) into a table,
 * from its last cell up. A cell whose value is null is left as it is (an image).
 */
function fillRequests(table, rows) {
  const cells = [];
  table.table.tableRows.forEach((row, r) => row.tableCells.forEach((cell, c) => cells.push({ cell, value: rows[r]?.[c] === undefined ? '' : rows[r][c] })));
  return cells.reverse().filter(({ value }) => value !== null).flatMap(({ cell, value }) => cellRequests(cell, value));
}

/** Requests that give a table `count` rows: rows added at the end, or taken from the end. */
function resizeRequests(table, count) {
  const have = table.table.tableRows.length;
  const location = (rowIndex) => ({ tableStartLocation: { index: table.startIndex }, rowIndex, columnIndex: 0 });
  if (count > have) return Array.from({ length: count - have }, (_, i) => ({ insertTableRow: { tableCellLocation: location(have - 1 + i), insertBelow: true } }));
  return Array.from({ length: have - count }, (_, i) => ({ deleteTableRow: { tableCellLocation: location(have - 1 - i) } }));
}

/** Requests that give a table at least `count` columns, added at its right. */
function widenRequests(table, count) {
  const have = table.table.tableRows[0].tableCells.length;
  const location = { tableStartLocation: { index: table.startIndex }, rowIndex: 0, columnIndex: have - 1 };
  return Array.from({ length: Math.max(0, count - have) }, () => ({ insertTableColumn: { tableCellLocation: location, insertRight: true } }));
}

/**
 * Where a component goes after a block of the Doc: after a table, the paragraph
 * that always follows it; after text, before the newline of its last paragraph
 * (the next element may be a table, and a table only goes into a paragraph).
 */
const indexAfter = (block) => (block.type === 'text' ? block.end - 1 : block.end);

/**
 * insertTableRequests({ index, rows, columns, id }) -> the first step of inserting a
 * component at `index` (indexAfter): an empty table and its named range.
 */
function insertTableRequests({ index, rows, columns, id }) {
  const start = index + 1;
  return [
    { insertTable: { rows, columns, location: { index } } },
    { createNamedRange: { name: `${RANGE_PREFIX}${id}`, range: { startIndex: start, endIndex: start + emptyTableSize(rows, columns) } } },
  ];
}

/** Requests that delete a component's table and its named range. */
const deleteRequests = (table, id) => [
  { deleteContentRange: { range: { startIndex: table.startIndex, endIndex: table.endIndex } } },
  ...(id ? [{ deleteNamedRange: { name: `${RANGE_PREFIX}${id}` } }] : []),
];

/** Requests that name a table SeedPage has not identified yet, so its layout can be kept. */
const nameRequests = (table, id) => [{ createNamedRange: { name: `${RANGE_PREFIX}${id}`, range: { startIndex: table.startIndex, endIndex: table.endIndex } } }];

module.exports = { indexAfter, tableOf, tableAt, cellRequests, textRequests, fillRequests, resizeRequests, widenRequests, insertTableRequests, deleteRequests, nameRequests, emptyTableSize };
