'use strict';

/** What a page's `<head>` and header need from the site's files: the favicon, the share image and the logo. */

const { fileIdFromUrl } = require('./doc-content');
const { imageCell } = require('./asset-names');
const { escapeHtml } = require('./html');
const { DEFAULT_TOKENS } = require('./design-tokens');

// SVG is left out on purpose: served from the site, an SVG file can run scripts.
const FAVICON_TYPES = { png: 'image/png', ico: 'image/x-icon' };

/** faviconOf(assets) -> { favicon: { href, type, fileId, stamp } | null, warnings }: content/assets/favicon.png or .ico */
function faviconOf(assets) {
  const asset = assets.favicon;
  if (!asset) return { favicon: null, warnings: [] };
  const ext = asset.address.split('.').pop().toLowerCase();
  if (!FAVICON_TYPES[ext]) return { favicon: null, warnings: [{ code: 'invalid_favicon', favicon: asset.name }] };
  return { favicon: { href: `/favicon.${ext}`, type: FAVICON_TYPES[ext], fileId: asset.fileId, stamp: asset.md5Checksum || asset.modifiedTime || asset.fileId }, warnings: [] };
}

const HEX = /^#[0-9a-f]{3,8}$/i;

/**
 * defaultFavicon(name, tokens) -> { href, type, content }: the site name's initial on the
 * theme's primary color, published as /favicon.svg, for a site without its own icon.
 * Without any icon named in the page, browsers ask for /favicon.ico and log a 404;
 * search engines show no icon written into the page itself (a data: address).
 */
function defaultFavicon(name, tokens) {
  const color = HEX.test(tokens['color-primary'] || '') ? tokens['color-primary'] : DEFAULT_TOKENS['color-primary'];
  const initial = escapeHtml([...String(name || '').trim()][0]?.toUpperCase() || '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${color}"/>`
    + `<text x="16" y="22" font-family="sans-serif" font-size="18" font-weight="700" text-anchor="middle" fill="#fff">${initial}</text></svg>`;
  return { href: '/favicon.svg', type: 'image/svg+xml', content: svg };
}

/**
 * The image to share a page with: its `og_image`, else the Doc's first image,
 * else the site's `default_og_image`.
 */
function shareImageSource(properties, parsed, assets, siteDefault = '') {
  const own = properties.ogImage ? imageCell(properties.ogImage, '', assets) : null;
  if (own?.kind === 'image') return own;
  const first = parsed.images?.[0];
  if (first) return { kind: 'image', ...first };
  const fallback = siteDefault ? imageCell(siteDefault, '', assets) : null;
  return fallback?.kind === 'image' ? fallback : null;
}

/** The image's absolute address, or null when it cannot have one; `share` asks for the link-preview cut. */
async function shareImageUrl(cell, { assetPipeline, address, width, share = false }) {
  if (!cell) return null;
  if (!assetPipeline) return /^https:\/\//.test(cell.src) && !fileIdFromUrl(cell.src) ? cell.src : null;
  const published = await assetPipeline.processImage(cell, share ? { share } : width ? { width } : {});
  return published && address ? `${address}${published.src}` : null;
}

/** The logo the `site-logo` component shows: the site's `logo`, else content/assets/logo.*, else none. */
function logoCell(value, assets, name) {
  const cell = value ? imageCell(value, name, assets) : { kind: 'empty' };
  if (cell.kind === 'image') return cell;
  return assets.logo ? imageCell('logo', name, assets) : null;
}

module.exports = { faviconOf, defaultFavicon, shareImageSource, shareImageUrl, logoCell };
