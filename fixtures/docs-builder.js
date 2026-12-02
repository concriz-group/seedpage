'use strict';

/**
 * Builds JSON in the real documents.get (Docs API) shape from a short DSL,
 * so the parser can be tested without calling the API.
 */

let imageCounter = 0;
const inlineObjects = {};

function resetImages() {
  imageCounter = 0;
  for (const k of Object.keys(inlineObjects)) delete inlineObjects[k];
}

/** Styled text: t("hi"), t("hi", {bold:true}), t("site", {link:"https://..."}) */
function t(content, style = {}) {
  const textStyle = {};
  if (style.bold) textStyle.bold = true;
  if (style.italic) textStyle.italic = true;
  if (style.link) textStyle.link = { url: style.link };
  return { textRun: { content, textStyle } };
}

function img(uri, alt = '') {
  imageCounter += 1;
  const id = `kix.img${imageCounter}`;
  inlineObjects[id] = {
    objectId: id,
    inlineObjectProperties: {
      embeddedObject: {
        description: alt,
        imageProperties: { contentUri: uri, sourceUri: uri },
      },
    },
  };
  return { inlineObjectElement: { inlineObjectId: id } };
}

function paragraph(elements, { style = 'NORMAL_TEXT', bullet = false, level = 0 } = {}) {
  const els = (Array.isArray(elements) ? elements : [elements]).map((e) =>
    typeof e === 'string' ? t(e) : e
  );
  els.push({ textRun: { content: '\n', textStyle: {} } });
  const paragraph = {
    elements: els,
    paragraphStyle: { namedStyleType: style },
  };
  if (bullet) paragraph.bullet = { listId: 'kix.list1', ...(level ? { nestingLevel: level } : {}) };
  return { paragraph };
}

const h1 = (s) => paragraph(s, { style: 'HEADING_1' });
const h2 = (s) => paragraph(s, { style: 'HEADING_2' });
const p = (els) => paragraph(els);
const li = (s, { level = 0 } = {}) => paragraph(s, { bullet: true, level });

/** Horizontal rule: separates regions. */
/**
 * A horizontal rule. Docs may put it in the same paragraph as the text that
 * follows it (seen when HTML with <hr> is converted), so `after` mirrors that.
 */
function hr(after = []) {
  const trailing = (Array.isArray(after) ? after : [after]).map((e) => (typeof e === 'string' ? t(e) : e));
  return {
    paragraph: {
      elements: [{ horizontalRule: {} }, ...trailing, { textRun: { content: '\n', textStyle: {} } }],
      paragraphStyle: { namedStyleType: 'NORMAL_TEXT' },
    },
  };
}

/** cell(...elements) -> a cell with one or more paragraphs. */
function cell(...items) {
  const content = items.map((item) => {
    if (item && item.paragraph) return item;
    return paragraph(item);
  });
  return { content };
}

/** table([[cell, cell], [cell, cell]], { id }) — id: the named range the CMS puts around a component table */
function table(rows, { id } = {}) {
  return {
    ...(id ? { componentId: id } : {}),
    table: {
      rows: rows.length,
      columns: Math.max(...rows.map((r) => r.length)),
      tableRows: rows.map((cells) => ({ tableCells: cells })),
    },
  };
}

/** Positions as the Docs API gives them. */
function indexed(content) {
  require('../src/docs-fake').indexContent(content, 0);
  return content;
}

/** The CMS's named ranges (`cms:<id>`) around the tables built with an id. */
function namedRanges(content) {
  const tables = content.filter((el) => el.componentId);
  if (!tables.length) return undefined;
  return Object.fromEntries(
    tables.map((el, i) => {
      const name = `cms:${el.componentId}`;
      return [name, { name, namedRanges: [{ namedRangeId: `kix.range${i}`, name, ranges: [{ startIndex: el.startIndex, endIndex: el.endIndex }] }] }];
    })
  );
}

/** Shortcut for a key/value table. */
function kvTable(name, pairs) {
  const rows = [[cell(name), cell('')]];
  for (const [k, v] of pairs) {
    rows.push([cell(k), cell(v)]);
  }
  return table(rows);
}

function doc(documentId, title, content) {
  // a Doc never starts with a table: Docs keeps an empty paragraph before it
  const lead = content[0]?.table ? [paragraph([])] : [];
  // nor ends with one: a paragraph always follows the last table
  const tail = content[content.length - 1]?.table ? [paragraph([])] : [];
  const body = indexed(JSON.parse(JSON.stringify([{ sectionBreak: {} }, ...lead, ...content, ...tail])));
  const ranges = namedRanges(body);
  return {
    documentId,
    title,
    body: { content: body },
    inlineObjects: JSON.parse(JSON.stringify(inlineObjects)),
    ...(ranges ? { namedRanges: ranges } : {}),
  };
}

module.exports = { t, img, paragraph, h1, h2, p, li, hr, cell, table, kvTable, doc, resetImages };
