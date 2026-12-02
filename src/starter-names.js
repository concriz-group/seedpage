'use strict';

/**
 * A starter's page in Google Drive is made from HTML, so its components come without the ids
 * the starter gives them, and its layout (spans, widths) would find none. Right after, each
 * table and each run of text is named as the starter's page names it, in the same order
 * (feature 036). A page whose Doc does not have as many of them as its model is left alone:
 * the author interface names it later, and the layout falls back to the defaults.
 */

const { parseDocBlocks, firstTab } = require('./doc-blocks');
const { tableAt, nameRequests } = require('./doc-edits');

const isTable = (item) => item && typeof item === 'object' && Array.isArray(item.rows);

/** The ids of a page model's tables and of its runs of text, each in its order (null: none given). */
function idsOf(model) {
  const tables = [];
  const texts = [];
  let inText = false;
  for (const item of model.content || []) {
    if (isTable(item)) {
      tables.push(item.id || null);
      inText = false;
    } else if (item && !item.hr) {
      if (!inText) texts.push(item.id || null);
      inText = true;
    }
  }
  return { tables, texts };
}

/** starterNameRequests(docJson, model) -> the Docs requests that name the Doc's pieces as the model does */
function starterNameRequests(json, model) {
  const doc = firstTab(json);
  const { blocks } = parseDocBlocks(json);
  const { tables, texts } = idsOf(model);
  const docTables = blocks.filter((b) => b.type !== 'text');
  const docTexts = blocks.filter((b) => b.type === 'text');
  const out = [];
  if (docTables.length === tables.length) {
    docTables.forEach((b, i) => {
      if (tables[i] && !b.id) out.push(...nameRequests(tableAt(doc, b.start), tables[i]));
    });
  }
  if (docTexts.length === texts.length) {
    docTexts.forEach((b, i) => {
      if (texts[i] && !b.id) out.push(...nameRequests({ startIndex: b.start, endIndex: b.end }, texts[i]));
    });
  }
  return out;
}

module.exports = { starterNameRequests, idsOf };
