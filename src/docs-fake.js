'use strict';

/**
 * The Docs API's documents.batchUpdate on a document JSON, for tests: the
 * requests SeedPage sends (insertText, deleteContentRange, insertTable,
 * insertTableRow, deleteTableRow, insertTableColumn, createNamedRange, deleteNamedRange,
 * updateTextStyle, updateParagraphStyle, createParagraphBullets, deleteParagraphBullets, insertInlineImage), with indices as the real API counts them (UTF-16
 * units; a table, its rows and cells take one each; every paragraph ends with
 * "\n"). Named ranges move with the text, as in Docs. Pure: document in, new document out.
 */

const clone = (value) => JSON.parse(JSON.stringify(value));

const textOf = (paragraph) => paragraph.elements.map((e) => (e.textRun ? e.textRun.content : '\u0001')).join('');
const run = (content, textStyle = {}) => ({ textRun: { content, textStyle: clone(textStyle) } });
const newParagraph = (style = 'NORMAL_TEXT') => ({ paragraph: { elements: [run('\n')], paragraphStyle: { namedStyleType: style } } });

/** Gives every element its indices, from `at`; returns the index after the content. */
function indexContent(content, at) {
  for (const el of content) {
    el.startIndex = at;
    if (el.sectionBreak) at += 1;
    else if (el.paragraph) {
      for (const e of el.paragraph.elements) {
        e.startIndex = at;
        at += e.textRun ? e.textRun.content.length : 1;
        e.endIndex = at;
      }
    } else if (el.table) {
      at += 1;
      for (const row of el.table.tableRows) {
        row.startIndex = at;
        at += 1;
        for (const cell of row.tableCells) {
          cell.startIndex = at;
          at = indexContent(cell.content, at + 1);
          cell.endIndex = at;
        }
        row.endIndex = at;
      }
      at += 1;
    }
    el.endIndex = at;
  }
  return at;
}

/** The content list and the position in it of the paragraph holding `index`, in the body or a cell. */
function locate(content, index) {
  for (let i = 0; i < content.length; i += 1) {
    const el = content[i];
    if (index < el.startIndex || index >= el.endIndex) continue;
    if (el.paragraph) return { content, i };
    if (el.table) {
      for (const row of el.table.tableRows) for (const cell of row.tableCells) if (index > cell.startIndex && index < cell.endIndex) return locate(cell.content, index);
    }
    return null;
  }
  return null;
}

/** Splits the runs of a paragraph element at an index so a range starts or ends on a run boundary. */
function splitRunAt(el, index) {
  const out = [];
  let at = el.startIndex;
  for (const e of el.paragraph.elements) {
    const len = e.textRun ? e.textRun.content.length : 1;
    if (e.textRun && index > at && index < at + len) {
      const cut = index - at;
      out.push(run(e.textRun.content.slice(0, cut), e.textRun.textStyle), run(e.textRun.content.slice(cut), e.textRun.textStyle));
    } else out.push(e);
    at += len;
  }
  el.paragraph.elements = out;
  indexContent([el], el.startIndex);
}

function insertText(doc, { location, text }) {
  const at = locate(doc.body.content, location.index);
  if (!at) throw new Error(`insertText: no paragraph at ${location.index}`);
  const paragraph = at.content[at.i].paragraph;
  const offset = location.index - at.content[at.i].startIndex;
  const before = [];
  const after = [];
  let seen = 0;
  for (const e of paragraph.elements) {
    const len = e.textRun ? e.textRun.content.length : 1;
    if (seen + len <= offset) before.push(e);
    else if (seen >= offset) after.push(e);
    else {
      const cut = offset - seen;
      before.push(run(e.textRun.content.slice(0, cut), e.textRun.textStyle));
      after.push(run(e.textRun.content.slice(cut), e.textRun.textStyle));
    }
    seen += len;
  }
  const style = (before[before.length - 1] || after[0])?.textRun?.textStyle || {};
  const lines = text.split('\n');
  if (lines.length === 1) {
    paragraph.elements = [...before, run(text, style), ...after].filter((e) => !e.textRun || e.textRun.content);
    return;
  }
  // each paragraph its own style, as in Docs: styling one never styles another
  const first = { ...paragraph, paragraphStyle: clone(paragraph.paragraphStyle || {}), elements: [...before, run(`${lines[0]}\n`, style)].filter((e) => !e.textRun || e.textRun.content) };
  const middle = lines.slice(1, -1).map((line) => ({ paragraph: { elements: [run(`${line}\n`, style)], paragraphStyle: clone(paragraph.paragraphStyle || {}) } }));
  const last = { paragraph: { ...paragraph, paragraphStyle: clone(paragraph.paragraphStyle || {}), elements: [run(lines[lines.length - 1], style), ...after].filter((e) => !e.textRun || e.textRun.content) } };
  at.content.splice(at.i, 1, { paragraph: first }, ...middle, last);
}

// two paragraphs joined keep the later one's newline, and with it its style and bullet, as in Docs
function takeEnd(joined, later) {
  joined.paragraph.paragraphStyle = clone(later.paragraph.paragraphStyle || {});
  if (later.paragraph.bullet) joined.paragraph.bullet = clone(later.paragraph.bullet);
  else delete joined.paragraph.bullet;
}

/** Removes [start, end): whole elements of one content list, or text inside it (paragraphs joined). */
function deleteRange(content, start, end) {
  const inside = content.find((el) => el.table && start > el.startIndex && end < el.endIndex);
  if (inside) {
    for (const row of inside.table.tableRows) for (const cell of row.tableCells) if (start > cell.startIndex && end <= cell.endIndex) return deleteRange(cell.content, start, end);
    throw new Error('deleteContentRange: a range across cells');
  }
  const kept = [];
  let joinTo = null;
  for (const el of content) {
    if (el.endIndex <= start || el.startIndex >= end) {
      if (joinTo && el.paragraph) {
        joinTo.paragraph.elements.push(...el.paragraph.elements);
        takeEnd(joinTo, el);
        joinTo = null;
        continue;
      }
      kept.push(el);
      continue;
    }
    if (el.table || el.sectionBreak) {
      if (el.startIndex < start || el.endIndex > end) throw new Error('deleteContentRange: part of a table');
      continue;
    }
    splitRunAt(el, start);
    splitRunAt(el, end);
    const left = el.paragraph.elements.filter((e) => e.endIndex <= start || e.startIndex >= end);
    const removesNewline = end >= el.endIndex;
    const copy = { paragraph: { ...el.paragraph, elements: left } };
    if (joinTo) {
      joinTo.paragraph.elements.push(...left);
      if (!removesNewline) {
        takeEnd(joinTo, el);
        joinTo = null;
      }
      continue;
    }
    kept.push(copy);
    if (removesNewline) joinTo = copy;
  }
  content.splice(0, content.length, ...kept);
}

function insertTable(doc, { rows, columns, location }) {
  const at = locate(doc.body.content, location.index);
  if (!at || at.content !== doc.body.content) throw new Error(`insertTable: not a body paragraph at ${location.index}`);
  insertText(doc, { location, text: '\n' });
  indexContent(doc.body.content, 0);
  const table = {
    table: {
      rows,
      columns,
      tableRows: Array.from({ length: rows }, () => ({ tableCells: Array.from({ length: columns }, () => ({ content: [newParagraph()] })) })),
    },
  };
  const next = locate(doc.body.content, location.index + 1);
  doc.body.content.splice(next.i, 0, table);
}

/** The table starting at an index, in the body. */
function tableAt(doc, index) {
  const el = doc.body.content.find((e) => e.table && e.startIndex === index);
  if (!el) throw new Error(`no table starts at ${index}`);
  return el.table;
}

function insertTableRow(doc, { tableCellLocation, insertBelow }) {
  const table = tableAt(doc, tableCellLocation.tableStartLocation.index);
  const at = tableCellLocation.rowIndex + (insertBelow ? 1 : 0);
  const columns = table.tableRows[tableCellLocation.rowIndex].tableCells.length;
  table.tableRows.splice(at, 0, { tableCells: Array.from({ length: columns }, () => ({ content: [newParagraph()] })) });
  table.rows = table.tableRows.length;
}

function deleteTableRow(doc, { tableCellLocation }) {
  const table = tableAt(doc, tableCellLocation.tableStartLocation.index);
  table.tableRows.splice(tableCellLocation.rowIndex, 1);
  table.rows = table.tableRows.length;
}

function insertTableColumn(doc, { tableCellLocation, insertRight }) {
  const table = tableAt(doc, tableCellLocation.tableStartLocation.index);
  const at = tableCellLocation.columnIndex + (insertRight ? 1 : 0);
  for (const row of table.tableRows) row.tableCells.splice(at, 0, { content: [newParagraph()] });
  table.columns += 1;
}

function deleteTableColumn(doc, { tableCellLocation }) {
  const table = tableAt(doc, tableCellLocation.tableStartLocation.index);
  for (const row of table.tableRows) row.tableCells.splice(tableCellLocation.columnIndex, 1);
  table.columns -= 1;
}

function styleRuns(doc, range, apply) {
  const visit = (content) => {
    for (const el of content) {
      if (el.paragraph && el.endIndex > range.startIndex && el.startIndex < range.endIndex) {
        splitRunAt(el, range.startIndex);
        splitRunAt(el, range.endIndex);
        for (const e of el.paragraph.elements) if (e.textRun && e.startIndex >= range.startIndex && e.endIndex <= range.endIndex) apply(e.textRun, el.paragraph);
      }
      if (el.table) for (const row of el.table.tableRows) for (const cell of row.tableCells) visit(cell.content);
    }
  };
  visit(doc.body.content);
}

function paragraphsIn(doc, range, apply) {
  const visit = (content) => {
    for (const el of content) {
      if (el.paragraph && el.endIndex > range.startIndex && el.startIndex < range.endIndex) apply(el.paragraph);
      if (el.table) for (const row of el.table.tableRows) for (const cell of row.tableCells) visit(cell.content);
    }
  };
  visit(doc.body.content);
}

/** Moves named ranges after an insert (+n at `at`) or a delete ([start, end)). */
function shiftRanges(doc, change) {
  for (const group of Object.values(doc.namedRanges || {})) {
    for (const r of group.namedRanges) {
      for (const range of r.ranges) {
        const move = (i) => {
          if (change.insert !== undefined) return i > change.insert || (i === change.insert && !change.inside) ? i + change.length : i;
          if (i >= change.end) return i - (change.end - change.start);
          return i > change.start ? change.start : i;
        };
        range.startIndex = move(range.startIndex);
        range.endIndex = Math.max(move(range.endIndex), range.startIndex);
      }
    }
  }
}

const sizeOf = (doc) => indexContent(clone(doc.body.content), 0);

const OPS = {
  insertText: (doc, r) => {
    const before = sizeOf(doc);
    insertText(doc, r);
    indexContent(doc.body.content, 0);
    shiftRanges(doc, { insert: r.location.index, length: sizeOf(doc) - before });
  },
  insertInlineImage: (doc, r) => {
    const before = sizeOf(doc);
    const id = `kix.fakeimg${Object.keys(doc.inlineObjects || {}).length + 1}`;
    doc.inlineObjects = { ...doc.inlineObjects, [id]: { objectId: id, inlineObjectProperties: { embeddedObject: { imageProperties: { contentUri: r.uri } } } } };
    insertText(doc, { location: r.location, text: '\u0001' });
    const { content, i } = locate(doc.body.content, r.location.index);
    const elements = content[i].paragraph.elements;
    elements[elements.findIndex((e) => e.textRun?.content === '\u0001')] = { inlineObjectElement: { inlineObjectId: id } };
    indexContent(doc.body.content, 0);
    shiftRanges(doc, { insert: r.location.index, length: sizeOf(doc) - before });
  },
  insertTable: (doc, r) => {
    const before = sizeOf(doc);
    insertTable(doc, r);
    indexContent(doc.body.content, 0);
    shiftRanges(doc, { insert: r.location.index, length: sizeOf(doc) - before });
  },
  insertTableRow: (doc, r) => {
    const before = sizeOf(doc);
    const table = doc.body.content.find((e) => e.table && e.startIndex === r.tableCellLocation.tableStartLocation.index);
    const rowEnd = table?.table.tableRows[r.tableCellLocation.rowIndex + (r.insertBelow ? 0 : -1)]?.endIndex ?? (table ? table.startIndex + 1 : 0);
    insertTableRow(doc, r);
    indexContent(doc.body.content, 0);
    shiftRanges(doc, { insert: rowEnd, length: sizeOf(doc) - before, inside: true });
  },
  deleteTableRow: (doc, r) => {
    const table = tableAt(doc, r.tableCellLocation.tableStartLocation.index);
    const row = table.tableRows[r.tableCellLocation.rowIndex];
    const [start, end] = [row.startIndex, row.endIndex];
    deleteTableRow(doc, r);
    shiftRanges(doc, { start, end });
  },
  insertTableColumn: (doc, r) => {
    const before = sizeOf(doc);
    const end = doc.body.content.find((e) => e.table && e.startIndex === r.tableCellLocation.tableStartLocation.index).endIndex;
    insertTableColumn(doc, r);
    indexContent(doc.body.content, 0);
    shiftRanges(doc, { insert: end - 1, length: sizeOf(doc) - before, inside: true });
  },
  deleteTableColumn: (doc, r) => {
    const table = tableAt(doc, r.tableCellLocation.tableStartLocation.index);
    const cells = table.tableRows.map((row) => row.tableCells[r.tableCellLocation.columnIndex]).reverse();
    deleteTableColumn(doc, r);
    for (const cell of cells) shiftRanges(doc, { start: cell.startIndex, end: cell.endIndex });
  },
  deleteContentRange: (doc, r) => {
    deleteRange(doc.body.content, r.range.startIndex, r.range.endIndex);
    shiftRanges(doc, { start: r.range.startIndex, end: r.range.endIndex });
  },
  createNamedRange: (doc, r) => {
    doc.namedRanges = doc.namedRanges || {};
    const group = doc.namedRanges[r.name] || { name: r.name, namedRanges: [] };
    group.namedRanges.push({ namedRangeId: `kix.fake${Object.keys(doc.namedRanges).length}${group.namedRanges.length}`, name: r.name, ranges: [{ startIndex: r.range.startIndex, endIndex: r.range.endIndex }] });
    doc.namedRanges[r.name] = group;
  },
  deleteNamedRange: (doc, r) => {
    if (doc.namedRanges) delete doc.namedRanges[r.name];
  },
  // a field named but not given is cleared, as the real API does
  updateTextStyle: (doc, r) =>
    styleRuns(doc, r.range, (textRun) => {
      for (const field of String(r.fields || Object.keys(r.textStyle).join(',')).split(',')) {
        if (r.textStyle[field] === undefined) delete textRun.textStyle[field];
        else textRun.textStyle[field] = clone(r.textStyle[field]);
      }
    }),
  updateParagraphStyle: (doc, r) => paragraphsIn(doc, r.range, (p) => Object.assign((p.paragraphStyle = p.paragraphStyle || {}), clone(r.paragraphStyle))),
  createParagraphBullets: (doc, r) => paragraphsIn(doc, r.range, (p) => (p.bullet = { listId: 'kix.fakelist' })),
  deleteParagraphBullets: (doc, r) => paragraphsIn(doc, r.range, (p) => delete p.bullet),
};

/** batchUpdate(doc, requests) -> the document after the requests, in order. */
function batchUpdate(doc, requests) {
  const out = clone(doc);
  // as in every Doc: a section break first, and a paragraph after the last table
  if (!out.body.content.length || !out.body.content[0].sectionBreak) out.body.content.unshift({ sectionBreak: {} });
  if (out.body.content[out.body.content.length - 1].table) out.body.content.push(newParagraph());
  indexContent(out.body.content, 0);
  for (const request of requests) {
    const [kind] = Object.keys(request);
    if (!OPS[kind]) throw new Error(`batchUpdate: ${kind} is not supported by the fake`);
    OPS[kind](out, request[kind]);
    indexContent(out.body.content, 0);
  }
  return out;
}

module.exports = { batchUpdate, indexContent, textOf, newParagraph };
