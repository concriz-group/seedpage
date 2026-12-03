'use strict';

/** Search-engine checks reported to editors as warnings. */

const MAX_TITLE = 60;
const MAX_DESCRIPTION = 160;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** Warnings about one page's resolved metadata. */
function pageSeoWarnings(meta) {
  const title = text(meta.title);
  const description = text(meta.description);
  return [
    title.length > MAX_TITLE && { code: 'long_title', length: title.length, max: MAX_TITLE },
    !description && { code: 'missing_description' },
    description.length > MAX_DESCRIPTION && { code: 'long_description', length: description.length, max: MAX_DESCRIPTION },
  ].filter(Boolean);
}

/** duplicateTitles([{ path, title }]) -> one warning per title used by more than one page */
// pages: [{ path, title, language? }]; the same title in two languages is no duplicate
function duplicateTitles(pages) {
  const byTitle = new Map();
  for (const { path, title, language = '' } of pages) {
    const key = text(title) && `${language}\0${text(title).toLowerCase()}`;
    if (!key) continue;
    if (!byTitle.has(key)) byTitle.set(key, { title: text(title), paths: [] });
    byTitle.get(key).paths.push(path);
  }
  return [...byTitle.values()].filter((t) => t.paths.length > 1).map((t) => ({ code: 'duplicate_title', ...t }));
}

const IMAGE_FILE = /\.(jpe?g|png|gif|webp|avif|svg)$/i;
// an alt that is only a file name, with no space: what a folder site writes when nobody described the image
const FILE_NAME = /^[^\s/]+\.(jpe?g|png|gif|webp|avif|svg)$/i;

/** missingAlt(images) -> a warning for each image with no description, or only its file name (a folder site's default) */
function missingAlt(images) {
  return images.filter((img) => !text(img.alt) || FILE_NAME.test(text(img.alt))).map((img) => ({ code: 'missing_alt', image: text(img.alt) || img.src }));
}

/** linkedImages(blocks) -> { alt, src } of each image a component's cell links to (a folder or Git site's images): its text is the alt */
function linkedImages(blocks) {
  const cells = (value) => (Array.isArray(value) ? value.flatMap(cells) : [value]);
  return blocks
    .flatMap((b) => cells(b.rows || []))
    .filter((cell) => cell && cell.kind === 'link' && IMAGE_FILE.test(cell.fileId || ''))
    .map((cell) => ({ alt: cell.text, src: cell.fileId }));
}

// what a build publishes besides pages: images and other assets, collections, site files
const PUBLISHED = [/^\/assets\//, /^\/data\//, /^\/[^/]+\.[a-z]+$/i, /search-index\.json$/];

/** brokenInternalLinks(links, pages) -> a warning for each site address (starting with /) no page or published file has */
function brokenInternalLinks(links, pages) {
  const seen = new Set();
  const out = [];
  for (const href of links) {
    if (!/^\/(?!\/)/.test(href)) continue;
    const path = href.split(/[?#]/)[0];
    const found = pages.has(path) || pages.has(`${path}/`) || PUBLISHED.some((re) => re.test(path));
    if (!found && !seen.has(href)) out.push({ code: 'broken_internal_link', href });
    seen.add(href);
  }
  return out;
}

module.exports = { pageSeoWarnings, duplicateTitles, missingAlt, linkedImages, brokenInternalLinks };
