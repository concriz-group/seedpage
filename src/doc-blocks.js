'use strict';

/**
 * A page or fragment Doc as the new core reads it: only components, in order.
 * Paragraphs between tables are a `text` component; each table is a component
 * named by its first cell (`hero (dark)`), identified by the named range around
 * it, with its position in the Doc (start, end). The title is the Doc's first
 * Heading 1. JSON in, JSON out.
 */

const { parseBlockName, fileIdFromUrl, paragraphsToHtml, plainText, tableRows, tableBlockName, splitAtRules } = require('./doc-content');

/**
 * SeedPage names the range around a component table `cms:<id>`: the id is the
 * component's identity (its layout row), kept when SeedPage rewrites the table.
 */
const RANGE_PREFIX = 'cms:';
const TITLE_STYLES = new Set(['HEADING_1', 'TITLE']);

/** The first tab of a Doc with tabs, or the Doc itself. */
function firstTab(doc) {
  if (!Array.isArray(doc.tabs) || doc.tabs.length === 0) return doc;
  const tab = doc.tabs[0].documentTab || {};
  return { documentId: doc.documentId, title: doc.title, body: tab.body, inlineObjects: tab.inlineObjects, namedRanges: tab.namedRanges };
}

/** [{ id, start, end }] of SeedPage's named ranges, smallest first. */
function componentRanges(doc) {
  return Object.entries(doc.namedRanges || {})
    .filter(([name]) => name.startsWith(RANGE_PREFIX))
    .flatMap(([name, group]) => (group.namedRanges || []).flatMap((r) => (r.ranges || []).map((range) => ({ id: name.slice(RANGE_PREFIX.length), start: range.startIndex ?? 0, end: range.endIndex ?? 0 }))))
    .sort((a, b) => a.end - a.start - (b.end - b.start));
}

const idOf = (table, ranges) => ranges.find((r) => r.start <= table.startIndex && r.end >= table.endIndex)?.id || null;

/** The first Heading 1 of the Doc, in a table (a hero's title) or not. */
function titleOf(content) {
  for (const item of content) {
    if (item.paragraph && TITLE_STYLES.has(item.paragraph.paragraphStyle?.namedStyleType) && plainText([item.paragraph])) return plainText([item.paragraph]);
    for (const row of item.table?.tableRows || []) {
      for (const cell of row.tableCells || []) {
        const found = titleOf(cell.content || []);
        if (found) return found;
      }
    }
  }
  return '';
}

function tableBlock(item, doc, ctx, ranges) {
  const table = item.table;
  const label = tableBlockName(table);
  const { name, variants } = parseBlockName(label);
  const id = idOf(item, ranges);
  const rows = table.tableRows || [];
  const single = rows.length === 1 && (rows[0].tableCells || []).length === 1;
  const at = { start: item.startIndex, end: item.endIndex };
  const body = tableRows(table, doc, ctx).slice(1);
  if (name === 'fragment') {
    // its rows too: the author's dialog shows the link and writes it back
    const parsed = body[0]?.[0];
    return { type: 'fragment', variants, id, ref: parsed?.fileId || fileIdFromUrl(parsed?.href) || null, rows: body, ...at };
  }
  return { type: name, variants, id, rows: body, ...(single ? { single: true, label: label.trim() } : {}), ...at };
}

/** parseDocBlocks(docJson) -> { docId, title, blocks, images, links, warnings } */
function parseDocBlocks(json) {
  const doc = firstTab(json);
  const body = doc.body?.content || [];
  const ranges = componentRanges(doc);
  const ctx = { images: [], links: [] };
  const blocks = [];
  let paragraphs = [];
  let span = null;
  // text SeedPage has named (a range of its own around paragraphs) is one block, apart from the text around it
  let textId = null;
  const flush = () => {
    const html = paragraphs.length ? paragraphsToHtml(paragraphs, doc, ctx) : '';
    paragraphs = [];
    if (html.trim()) blocks.push({ type: 'text', variants: [], id: textId, html, ...span });
    span = null;
  };
  for (const item of body) {
    if (item.paragraph) {
      const id = ranges.find((r) => r.start <= item.startIndex && item.startIndex < r.end)?.id || null;
      if (id !== textId) {
        flush();
        textId = id;
      }
      for (const part of splitAtRules(item)) if (part) paragraphs.push(part.paragraph);
      span = { start: span ? span.start : item.startIndex, end: item.endIndex };
    } else if (item.table) {
      flush();
      blocks.push(tableBlock(item, doc, ctx, ranges));
    }
  }
  flush();
  const title = titleOf(body);
  return {
    docId: doc.documentId || null,
    title,
    blocks,
    images: ctx.images,
    links: [...new Set(ctx.links)],
    warnings: title ? [] : [{ code: 'missing_title' }],
  };
}

module.exports = { parseDocBlocks, firstTab, RANGE_PREFIX };
