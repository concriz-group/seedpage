'use strict';

const { htmlToText } = require('./html');

/**
 * Static search index: a JSON file the browser downloads once and filters
 * locally. Up to a few hundred pages this is smaller and faster than any search
 * service and adds no dependency.
 */

const MAX_EXCERPT = 220;


function cellText(cell) {
  if (!cell) return '';
  if (cell.kind === 'richtext') return htmlToText(cell.html);
  if (cell.kind === 'link') return cell.text || '';
  if (cell.kind === 'image') return cell.alt || '';
  return cell.text || '';
}

function collectBlockText(block, parts = []) {
  if (block.type === 'text') {
    parts.push(htmlToText(block.html));
  }
  if (block.resolved?.blocks) {
    for (const b of block.resolved.blocks) collectBlockText(b, parts);
  }
  for (const row of block.rows || []) {
    for (const cell of row) {
      const t = cellText(cell);
      if (t) parts.push(t);
    }
  }
  return parts;
}

function pageEntry(tree, page) {
  const parts = [];
  for (const region of tree.regions || []) {
    for (const block of region.blocks) collectBlockText(block, parts);
  }

  const body = parts.join(' ').replace(/\s+/g, ' ').trim();
  const m = tree.metadata || {};

  const entry = {
    path: page.path,
    title: typeof m.title === 'string' ? m.title : page.slug,
    text: body,
  };

  const description = typeof m.description === 'string' ? m.description : '';
  entry.excerpt = description || body.slice(0, MAX_EXCERPT).trim();
  if (Array.isArray(m.tags) && m.tags.length) entry.tags = m.tags;

  return entry;
}

/** The caller leaves out `noindex` pages, as it does for the sitemap. */
function buildSearchIndex(entries, { pretty = false } = {}) {
  const docs = entries.filter((e) => e && e.text !== undefined);
  const payload = { generated: null, count: docs.length, docs };
  return JSON.stringify(payload, null, pretty ? 2 : 0);
}

module.exports = { buildSearchIndex, pageEntry, htmlToText, MAX_EXCERPT };
