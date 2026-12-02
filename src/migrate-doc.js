'use strict';

/**
 * A Doc of a site made before the core model (tag v0-full), changed one step
 * at a time into a Doc of this model (pure: Doc in, the next step out):
 *   - its `metadata` / `template-metadata` tables go (their values become settings);
 *   - each region boundary (a horizontal rule or a `section-metadata` table) becomes the
 *     marker of the container that follows; the first region gets a marker at the top;
 *   - a `nav` written as a list becomes a menu in that order;
 *   - a page without a Heading 1 gets its old title as one, in its main container.
 * A step is { requests, fill? }: fill names a table (where it starts) and the rows to
 * write into it once the requests are applied.
 */

const { slugify, parseBlockName, tableBlockName, parseCell, plainText, cellParagraphs } = require('./doc-content');
const { parseDocBlocks } = require('./doc-blocks');
const { fillRequests } = require('./doc-edits');

const KV = new Set(['metadata', 'template-metadata']);
// components the core model removed (core-model §15): their tables go
const REMOVED = new Set(['page-image', 'page-author', 'byline']);

const nameOf = (item) => (item.table ? parseBlockName(tableBlockName(item.table)).name : null);
const ruleIn = (item) => (item.paragraph?.elements || []).find((e) => e.horizontalRule);
const textOfItem = (item) => (item.paragraph ? plainText([item.paragraph]) : '');

/** A key/value table's values: { key: text, link: { url, fileId } }. */
function keyValues(item, doc) {
  const out = {};
  for (const row of item.table.tableRows.slice(1)) {
    const cells = row.tableCells || [];
    if (cells.length < 2) continue;
    const key = slugify(plainText(cellParagraphs(cells[0])));
    const cell = parseCell(cells[1], doc, { images: [], links: [] });
    if (key) out[key] = cell.kind === 'link' ? cell.href : cell.kind === 'image' ? cell.src : cell.text || '';
  }
  return out;
}

/** The metadata and template-metadata values of an old Doc. */
function oldValues(doc) {
  const out = { metadata: {}, templateMetadata: {} };
  for (const item of doc.body.content) {
    const name = nameOf(item);
    if (name === 'metadata') out.metadata = keyValues(item, doc);
    if (name === 'template-metadata') out.templateMetadata = keyValues(item, doc);
  }
  return out;
}

const isBoundary = (item) => Boolean(ruleIn(item)) || nameOf(item) === 'section-metadata';
const hasBoundary = (doc) => doc.body.content.some(isBoundary);

/**
 * The old Doc's regions, in order: the name each would have had (`section-metadata`
 * region, else hero then main by position, or main alone), and whether it has content.
 */
function regionsOf(doc) {
  const slices = [{ explicit: null, content: false }];
  for (const item of doc.body.content) {
    const name = nameOf(item);
    if (isBoundary(item)) {
      const region = name === 'section-metadata' ? keyValues(item, doc).region : null;
      slices.push({ explicit: region ? slugify(region) : null, content: Boolean(item.paragraph && textOfItem(item).replace(/\s/g, '')) });
      continue;
    }
    if (KV.has(name)) continue;
    if (item.table || textOfItem(item).trim()) slices[slices.length - 1].content = true;
  }
  const filled = slices.filter((s) => s.content);
  const explicit = filled.some((s) => s.explicit);
  let implicit = 0;
  return slices.map((s) => {
    if (!s.content) return null;
    if (s.explicit) return s.explicit;
    const name = filled.length === 1 && !explicit ? 'main' : ['hero', 'main'][implicit] || `region-${implicit + 1}`;
    implicit += 1;
    return name;
  });
}

/** Each Doc item with the region slice it is in (boundaries and key/value tables have none). */
function slicesOf(doc) {
  let slice = 0;
  return doc.body.content.map((item) => {
    if (isBoundary(item)) {
      slice += 1;
      return { item, slice: null };
    }
    return { item, slice: KV.has(nameOf(item)) || item.sectionBreak ? null : slice };
  });
}

const isBare = (item) => item.table && item.table.tableRows.length === 1 && item.table.tableRows[0].tableCells.length === 1;

/**
 * An old template Doc's regions with content: [{ name, slice, pageData, components: [{ name, bare }] }]. pageData lists
 * the components of a region made only of bare component tables (`breadcrumb`): they show
 * page data and become locked components; any other region's content becomes a fragment.
 */
function templateRegions(doc) {
  const names = regionsOf(doc);
  const items = slicesOf(doc);
  return names.flatMap((name, slice) => {
    if (!name) return [];
    const own = items.filter((i) => i.slice === slice).map((i) => i.item).filter((item) => item.table || textOfItem(item).trim());
    const pageData = own.every(isBare) ? own.map((item) => parseBlockName(tableBlockName(item.table))) : null;
    return [{ name, slice, pageData, components: own.filter((item) => item.table).map((item) => ({ name: nameOf(item), bare: isBare(item) })) }];
  });
}

const deletion = (item) => ({ deleteContentRange: { range: { startIndex: item.startIndex, endIndex: item.table ? item.endIndex : item.endIndex - 1 } } });

/**
 * The next step that leaves only one region of an old template Doc in (a copy of) it, or null.
 * The other regions' content goes first, then every boundary and key/value table at once,
 * since removing a boundary renumbers the regions after it. Tables go whole; paragraphs lose
 * their text but keep their newline, which the Docs API refuses to delete before a table.
 */
function keepRegionStep(doc, slice) {
  // no boundary or key/value table left: the region is all there is
  if (!doc.body.content.some((item) => isBoundary(item) || KV.has(nameOf(item)))) return null;
  const items = slicesOf(doc).reverse();
  const hasText = (item) => item.paragraph && item.endIndex - 1 > item.startIndex;
  const other = items.find((i) => i.slice !== null && i.slice !== slice && (i.item.table || hasText(i.item)));
  if (other) return { requests: [deletion(other.item)] };
  const marks = items.filter((i) => i.slice === null && !i.item.sectionBreak && (i.item.table || hasText(i.item)));
  return marks.length ? { requests: marks.map((i) => deletion(i.item)) } : null;
}

const marker = (index, name) => ({ requests: [{ insertTable: { rows: 1, columns: 1, location: { index } } }], fill: { start: index + 1, rows: [[name]] } });

/** The top items of a nav list as the menu's manual items (their submenus come from the page tree): [{ text, href, bullet }] */
function navItems(cell) {
  return cellParagraphs(cell).flatMap((p) => {
    const link = (p.elements || []).find((e) => e.textRun?.textStyle?.link?.url && e.textRun.content.trim());
    return link && !p.bullet?.nestingLevel ? [{ text: link.textRun.content.trim(), href: link.textRun.textStyle.link.url, bullet: true }] : [];
  });
}

/**
 * The metadata table turned, one step at a time, into an image component showing its image,
 * in its container: the container's marker before it, the other rows gone, its name, then
 * the key column gone. The image already in the Doc stays where it is.
 */
function pageImageStep(doc, item, container) {
  const content = doc.body.content;
  const rows = item.table.tableRows;
  const keyOf = (row) => slugify(plainText(cellParagraphs(row.tableCells[0])));
  const imageRow = rows.findIndex((row, i) => i > 0 && keyOf(row) === 'image');
  if (imageRow < 0) return null;
  const i = content.indexOf(item);
  const previous = content.slice(0, i).reverse().find((el) => el.table || textOfItem(el).trim());
  if (!(previous && isBare(previous) && nameOf(previous) === container)) return marker(content[i - 1]?.paragraph ? item.startIndex - 1 : item.startIndex, container);
  const at = { tableStartLocation: { index: item.startIndex }, columnIndex: 0 };
  const other = rows.map((_, r) => r).filter((r) => r > 0 && r !== imageRow).pop();
  if (other !== undefined) return { requests: [{ deleteTableRow: { tableCellLocation: { ...at, rowIndex: other } } }] };
  // the name goes beside the old one first: once the key column is gone the table is no longer `metadata`
  if (plainText(cellParagraphs(rows[0].tableCells[1])).trim() !== 'image') return { requests: fillRequests(item, [[null, 'image'], [null, null]]) };
  return { requests: [{ deleteTableColumn: { tableCellLocation: { ...at, rowIndex: 0 } } }] };
}

/** Where a table goes at the end of a container: before the next container's marker, else at the end. */
function endOf(doc, container) {
  const content = doc.body.content;
  const blocks = parseDocBlocks(doc).blocks;
  const at = blocks.findIndex((b) => b.single && b.type === container);
  if (at < 0) return null;
  const next = blocks.slice(at + 1).find((b) => b.single);
  if (!next) return content[content.length - 1].endIndex - 1;
  const before = content.find((item) => item.endIndex === next.start);
  return before?.paragraph ? next.start - 1 : next.start;
}

/**
 * nextStep(doc, { regions, containers, title, logo, fragment }) -> the next step, or null when the Doc is done.
 * regions: regionsOf(the Doc as it was), as container names, so markers keep the old regions;
 * containers: every editable container of the page's template, each of which needs its marker;
 * title: the old metadata title, for a page without a Heading 1; logo: put a site-logo first (the header fragment);
 * fragment: { container, fileId, text } placed once at the end of that container (a person's profile);
 * image: the container where the template showed the page's image (page-image).
 */
function nextStep(doc, { regions = null, containers = [], title = '', logo = false, fragment = null, image = null } = {}) {
  const content = doc.body.content;
  const metadata = image && content.find((item) => nameOf(item) === 'metadata');
  const imageStep = metadata && pageImageStep(doc, metadata, image);
  if (imageStep) return imageStep;
  const kv = [...content].reverse().find((item) => KV.has(nameOf(item)) || REMOVED.has(nameOf(item)));
  if (kv) return { requests: [{ deleteContentRange: { range: { startIndex: kv.startIndex, endIndex: kv.endIndex } } }] };

  const nav = content.find((item) => nameOf(item) === 'nav' && item.table.tableRows.length === 2 && item.table.tableRows[1].tableCells.length === 1);
  if (nav) {
    const items = navItems(nav.table.tableRows[1].tableCells[0]);
    const at = nav.startIndex;
    return {
      requests: [{ deleteContentRange: { range: { startIndex: at, endIndex: nav.endIndex } } }, { insertTable: { rows: 3, columns: 2, location: { index: at - 1 } } }],
      fill: { start: at, rows: [[tableBlockName(nav.table)], ['order', 'manual'], ['items', items]] },
    };
  }

  if (regions) {
    const boundaries = content.filter(isBoundary);
    const last = boundaries[boundaries.length - 1];
    if (last) {
      const name = regions[boundaries.length];
      const i = content.indexOf(last);
      if (last.table) {
        const before = content[i - 1];
        const index = before?.paragraph ? last.startIndex - 1 : last.startIndex;
        const requests = [{ deleteContentRange: { range: { startIndex: last.startIndex, endIndex: last.endIndex } } }];
        return name ? { requests: [...requests, ...marker(index, name).requests], fill: marker(index, name).fill } : { requests };
      }
      const rule = ruleIn(last);
      const requests = [{ deleteContentRange: { range: { startIndex: rule.startIndex, endIndex: rule.endIndex } } }];
      return name ? { requests: [...requests, ...marker(last.startIndex, name).requests], fill: marker(last.startIndex, name).fill } : { requests };
    }
    const blocks = parseDocBlocks(doc).blocks;
    if (regions[0] && !(blocks[0]?.single && blocks[0].type === regions[0])) return marker(content[1].startIndex, regions[0]);
  }

  const markers = parseDocBlocks(doc).blocks.filter((b) => b.single).map((b) => b.type);
  const missing = containers.find((name) => !markers.includes(name));
  if (missing) return marker(content[content.length - 1].endIndex - 1, missing);

  if (logo && !parseDocBlocks(doc).blocks.some((b) => b.type === 'site-logo')) return marker(content[1].startIndex, 'site-logo');

  if (fragment && !parseDocBlocks(doc).blocks.some((b) => b.type === 'fragment' && b.ref === fragment.fileId)) {
    const index = endOf(doc, fragment.container);
    if (index !== null) {
      const href = `https://docs.google.com/document/d/${fragment.fileId}/edit`;
      return { requests: [{ insertTable: { rows: 2, columns: 1, location: { index } } }], fill: { start: index + 1, rows: [['fragment'], [{ text: fragment.text, href }]] } };
    }
  }

  if (title && !parseDocBlocks(doc).title) {
    // a title (1) component already shows the title: its text becomes the Heading 1
    const heading = content.find((item) => item.table && nameOf(item) === 'title' && parseBlockName(tableBlockName(item.table)).variants.includes('1'));
    const paragraph = heading?.table.tableRows[1]?.tableCells[0]?.content.find((el) => el.paragraph && textOfItem(el).trim());
    if (paragraph) return { requests: [{ updateParagraphStyle: { range: { startIndex: paragraph.startIndex, endIndex: paragraph.endIndex }, paragraphStyle: { namedStyleType: 'HEADING_1' }, fields: 'namedStyleType' } }] };
    const main = parseDocBlocks(doc).blocks.find((b) => b.single && b.type === 'main');
    const at = main ? content.find((item) => item.startIndex === main.end) : content[1];
    if (at?.paragraph) {
      const index = at.startIndex;
      return {
        requests: [
          { insertText: { location: { index }, text: `${title}\n` } },
          { updateParagraphStyle: { range: { startIndex: index, endIndex: index + title.length + 1 }, paragraphStyle: { namedStyleType: 'HEADING_1' }, fields: 'namedStyleType' } },
        ],
      };
    }
  }
  return null;
}

module.exports = { nextStep, oldValues, regionsOf, templateRegions, keepRegionStep, hasBoundary, REMOVED };
