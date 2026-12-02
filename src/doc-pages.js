'use strict';

/**
 * A page's content in a Google Doc, as the author's operations change it (author-write.js):
 * components are tables named by a range `cms:<id>`, written through Docs API requests
 * (doc-edits.js). files-pages.js does the same over a page file.
 *
 *   blocks(fileId)                         -> the page's blocks (doc-blocks.js), its title
 *   identified(fileId)                     -> the same, every component and marker named first
 *   create({ folder, path, name })         -> { id } of a new empty page
 *   insertAt(fileId, anchor, id, rows)     a component (rows: its name row first) after a block, or first
 *   update(fileId, id, rows)               a component's rows (its name row first) written again
 *   remove(fileId, id)                     a component out
 *   relabel(fileId, id, { [row]: label|null })   rows of a component (0: the first under its name) named again, or out (null)
 *   append(fileId, item)                   a marker ({ marker }) or the title ({ title }) at the end
 *   fix(fileId, { kind, name, start }, { nested })   a checker's fix (doc-check.js)
 *   nameTexts(fileId)                      the text between components named, to be laid out
 *   text(fileId, id, paragraphs)           a named run of text written again -> false when it is not there
 *   linkTo(fileId)                         how a cell links to a page or fragment of the site
 */

const { parseDocBlocks, firstTab } = require('./doc-blocks');
const { indexAfter, tableOf, tableAt, fillRequests, textRequests, resizeRequests, widenRequests, insertTableRequests, deleteRequests, nameRequests } = require('./doc-edits');
const { fileIdFromUrl } = require('./doc-content');

// where a Doc's body starts: a component inserted before everything goes there
const DOC_START = 1;
const DRIVE_OPEN = (id) => `https://drive.google.com/open?id=${id}`;

/** A written value with references of the store (cms-ref:) as Drive links: a Doc holds web addresses. */
function driveLinks(value) {
  const fix = (href) => (/^cms-ref:/.test(href || '') ? DRIVE_OPEN(fileIdFromUrl(href)) : href);
  if (Array.isArray(value)) return value.map(driveLinks);
  if (value && typeof value === 'object' && value.href) return { ...value, href: fix(value.href) };
  return value;
}
const rowsWithDriveLinks = (rows) => rows.map((row) => row.map(driveLinks));

function createDocPages({ drive, newId }) {
  const read = async (fileId) => firstTab(await drive.getDoc(fileId));

  async function fill(fileId, id, rows) {
    const doc = await read(fileId);
    await drive.updateDoc(fileId, fillRequests(tableOf(doc, id), rowsWithDriveLinks(rows)));
  }

  async function identifiedDoc(fileId) {
    const doc = await read(fileId);
    const unnamed = parseDocBlocks(doc).blocks.filter((b) => b.type !== 'text' && !b.id);
    if (!unnamed.length) return doc;
    await drive.updateDoc(fileId, unnamed.flatMap((b) => nameRequests(tableAt(doc, b.start), newId())));
    return read(fileId);
  }

  async function insertAt(fileId, anchor, id, rows) {
    const columns = Math.max(1, ...rows.map((r) => r.length));
    await drive.updateDoc(fileId, insertTableRequests({ index: anchor ? indexAfter(anchor) : DOC_START, rows: rows.length, columns, id }));
    await fill(fileId, id, rows);
  }

  async function append(fileId, item) {
    const doc = await read(fileId);
    const last = doc.body.content[doc.body.content.length - 1];
    if (item.title) {
      await drive.updateDoc(fileId, [
        { insertText: { location: { index: last.endIndex - 1 }, text: item.title } },
        { updateParagraphStyle: { range: { startIndex: last.endIndex - 1, endIndex: last.endIndex + item.title.length }, paragraphStyle: { namedStyleType: 'HEADING_1' }, fields: 'namedStyleType' } },
      ]);
      return;
    }
    const id = newId();
    await drive.updateDoc(fileId, insertTableRequests({ index: last.endIndex - 1, rows: 1, columns: 1, id }));
    await fill(fileId, id, [[item.marker]]);
  }

  return {
    blocks: async (fileId) => parseDocBlocks(await read(fileId)),
    identified: async (fileId) => parseDocBlocks(await identifiedDoc(fileId)),
    create: ({ folder, path, name }) => drive.createFile({ folder, path, name, kind: 'doc' }),
    insertAt,
    fill,
    append,
    async update(fileId, id, rows) {
      const table = tableOf(await read(fileId), id);
      // a field filled where the table has no column yet gets one, at the right
      await drive.updateDoc(fileId, [...widenRequests(table, Math.max(1, ...rows.map((r) => r.length))), ...resizeRequests(table, rows.length)]);
      await fill(fileId, id, rows);
    },
    async remove(fileId, id) {
      await drive.updateDoc(fileId, deleteRequests(tableOf(await read(fileId), id), id));
    },
    async relabel(fileId, id, labels) {
      const table = tableOf(await read(fileId), id);
      const at = Object.entries(labels).map(([r, label]) => [Number(r) + 1, label]);
      // every other cell left null: kept as it is, a Doc's own image too
      const rows = table.table.tableRows.map((row, r) => row.tableCells.map((_, c) => (c === 0 ? at.find(([i, label]) => i === r && label !== null)?.[1] ?? null : null)));
      if (at.some(([, label]) => label !== null)) await drive.updateDoc(fileId, fillRequests(table, rows));
      const drops = at.filter(([, label]) => label === null).map(([i]) => i).sort((a, b) => b - a);
      if (!drops.length) return;
      const start = tableOf(await read(fileId), id).startIndex;
      await drive.updateDoc(fileId, drops.map((rowIndex) => ({ deleteTableRow: { tableCellLocation: { tableStartLocation: { index: start }, rowIndex, columnIndex: 0 } } })));
    },
    has: async (fileId, id) => Boolean(tableOf(await read(fileId), id)),
    async fix(fileId, { kind, name, start }, { nested }) {
      const doc = await read(fileId);
      const block = parseDocBlocks(doc).blocks.find((b) => b.start === start);
      if (kind === 'remove' || kind === 'rename') {
        if (!block || block.type === 'text') return false;
        const table = tableAt(doc, block.start);
        await drive.updateDoc(fileId, kind === 'remove' ? deleteRequests(table, block.id) : fillRequests(table, [[name]]));
        return true;
      }
      if (kind === 'insert-marker-before' || kind === 'move-marker-before') {
        if (!block) return false;
        const index = block.type === 'text' ? block.start : block.start - 1;
        await drive.updateDoc(fileId, insertTableRequests({ index, rows: 1, columns: 1, id: newId() }));
        const after = await read(fileId);
        const made = parseDocBlocks(after).blocks.find((b) => b.type !== 'text' && b.start >= index && !b.rows.length && !b.label);
        await drive.updateDoc(fileId, fillRequests(tableAt(after, made.start), [[name]]));
        if (kind === 'move-marker-before') {
          const moved = await read(fileId);
          const old = parseDocBlocks(moved).blocks.filter((b) => b.single && b.type === name)[1];
          if (old) await drive.updateDoc(fileId, deleteRequests(tableAt(moved, old.start), old.id));
        }
        return true;
      }
      const markers = kind === 'close' ? [`/${name}`] : [name, ...(nested ? [`/${name}`] : [])];
      for (const marker of markers) await append(fileId, { marker });
      return true;
    },
    async nameTexts(fileId) {
      const doc = await identifiedDoc(fileId);
      const content = doc.body?.content || [];
      const last = content.length ? content[content.length - 1].endIndex - 1 : 0;
      const texts = parseDocBlocks(doc).blocks.filter((b) => b.type === 'text' && !b.id);
      if (texts.length) await drive.updateDoc(fileId, texts.flatMap((b) => nameRequests({ startIndex: b.start, endIndex: Math.min(b.end, last) }, newId())));
    },
    async text(fileId, id, paragraphs) {
      const block = parseDocBlocks(await read(fileId)).blocks.find((b) => b.type === 'text' && b.id === id);
      if (!block) return false;
      await drive.updateDoc(fileId, textRequests(block, id, driveLinks(paragraphs)));
      return true;
    },
    linkTo: (fileId) => `https://docs.google.com/document/d/${fileId}/edit`,
  };
}

module.exports = { createDocPages, driveLinks };
