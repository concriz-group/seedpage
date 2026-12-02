'use strict';

/** Images named in Sheets and settings: a file of content/assets, a Drive link or an https address. */

const { slugify, fileIdFromUrl, refUrl } = require('./doc-content');
const { rowKey } = require('./components/fields');

// "magazine/ski-touring.jpg", or "ski-touring.jpg" alone when no other asset has that name
function assetNamed(value, assets) {
  const key = value.replace(/\.[a-z0-9]+$/i, '').split('/').map(slugify).filter(Boolean).join('/');
  if (assets[key]) return assets[key];
  const byName = Object.keys(assets).filter((k) => k.split('/').pop() === key);
  return byName.length === 1 ? assets[byName[0]] : null;
}

// an asset by its id in the site's store, whatever keeps it
const viewOf = (asset, alt) => ({ kind: 'image', src: refUrl(asset.fileId), alt });

function imageCell(value, alt, assets) {
  if (!value) return { kind: 'empty' };
  const asset = assetNamed(value, assets);
  if (asset) return viewOf(asset, alt);
  if (/^https:\/\//.test(value) || fileIdFromUrl(value)) return { kind: 'image', src: value, alt };
  return { kind: 'empty' };
}

/**
 * A component's rows with each image field that links to an asset, or names one, showing that asset; a link to an
 * https address outside Drive shows the image there. A keyed component (`key | value` rows) has its image fields by
 * key: only their values change, and a loose cell only when it links to an asset (a loose outside link is a link).
 */
function assetImageFields(rows, fields, assets, form = null) {
  const images = fields.map((f, i) => (f.kind === 'image' ? i : -1)).filter((i) => i >= 0);
  if (!images.length) return rows;
  const byId = new Map(Object.values(assets).map((a) => [a.fileId, a]));
  const shown = (cell, outside = true) => {
    if (cell?.kind === 'link' && byId.has(cell.fileId)) return viewOf(byId.get(cell.fileId), cell.text || '');
    if (!outside) return cell;
    // an outside address is an image there; a Drive file that is no asset (a page's Doc) is no image
    if (cell?.kind === 'link' && !cell.fileId && /^https:\/\//.test(cell.href || '')) return { kind: 'image', src: cell.href, alt: cell.text || '' };
    const named = cell?.kind === 'text' && assetNamed(cell.text, assets);
    return named ? viewOf(named, '') : cell;
  };
  if (form === 'keyed') {
    const keys = new Set(images.map((i) => fields[i].name));
    return rows.map((row) => {
      const key = rowKey(row);
      if (keys.has(key)) return row.map((cell, i) => (i === 1 ? shown(cell) : cell));
      return key ? row : row.map((cell) => shown(cell, false));
    });
  }
  return rows.map((row) => row.map((cell, i) => (images.includes(i) ? shown(cell) : cell)));
}

module.exports = { assetNamed, imageCell, assetImageFields };
