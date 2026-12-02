'use strict';

/**
 * Drive links in a composed page -> the site's addresses, and the assets a page
 * shows. Pure: tree in, new tree out.
 */

const { fileIdFromUrl } = require('./doc-content');


function hrefFor(url, byId) {
  const id = fileIdFromUrl(url);
  if (!id) return null;
  const target = byId[id];
  if (!target) return { missing: id };
  if (target.kind === 'page' || target.kind === 'asset') return { href: target.path };
  return null; // a fragment or template linked as a plain link is left as is
}

function resolveLinksInHtml(html, byId, warnings) {
  return String(html).replace(/href="([^"]+)"/g, (full, url) => {
    const r = hrefFor(url, byId);
    if (!r) return full;
    if (r.missing) {
      warnings.push({ code: 'broken_link', fileId: r.missing });
      return full;
    }
    return `href="${r.href}"`;
  });
}

function resolveCellLinks(cell, byId, warnings) {
  if (!cell) return cell;
  if (cell.kind === 'link') {
    const r = hrefFor(cell.href, byId);
    if (!r) return cell;
    if (r.missing) {
      warnings.push({ code: 'broken_link', fileId: r.missing, text: cell.text });
      return cell;
    }
    return { ...cell, href: r.href, resolved: true };
  }
  if (cell.kind === 'richtext') {
    return { ...cell, html: resolveLinksInHtml(cell.html, byId, warnings) };
  }
  return cell;
}

function resolveItemLinks(items, byId, warnings) {
  return items.map((item) => {
    const r = hrefFor(item.href, byId);
    if (r?.missing) warnings.push({ code: 'broken_link', fileId: r.missing, text: item.text });
    const href = r?.href || item.href;
    return { ...item, href, children: resolveItemLinks(item.children || [], byId, warnings) };
  });
}

function resolveBlockLinks(block, byId, warnings) {
  if (block.type === 'text') {
    return { ...block, html: resolveLinksInHtml(block.html, byId, warnings) };
  }
  // links inside an expanded fragment must be resolved too, or they keep pointing to Drive
  if (block.resolved?.blocks) {
    return {
      ...block,
      resolved: {
        ...block.resolved,
        blocks: block.resolved.blocks.map((b) => resolveBlockLinks(b, byId, warnings)),
      },
    };
  }
  if (block.items) return { ...block, items: resolveItemLinks(block.items, byId, warnings) };
  if (!block.rows) return block;
  return {
    ...block,
    rows: block.rows.map((row) => row.map((c) => resolveCellLinks(c, byId, warnings))),
  };
}

/** resolveLinks(tree, byId) -> tree whose Drive links lead to the site's pages and assets; links to unknown files warn. */
function resolveLinks(tree, byId) {
  const warnings = [...(tree.warnings || [])];
  const regions = tree.regions.map((region) => ({ ...region, blocks: region.blocks.map((b) => resolveBlockLinks(b, byId, warnings)) }));
  return { ...tree, regions, warnings };
}

/**
 * Files of /assets a tree shows (body images, metadata image, list and teaser
 * images), wherever their Drive link sits, for the dependency graph.
 */
function assetRefs(tree, byId) {
  const refs = new Set();
  const visit = (value) => {
    if (typeof value === 'string') {
      const id = fileIdFromUrl(value);
      if (id && byId[id]?.kind === 'asset') refs.add(id);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(visit);
    }
  };
  visit({ metadata: tree.metadata, regions: tree.regions });
  return [...refs];
}

module.exports = { resolveLinks, assetRefs };
