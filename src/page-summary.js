'use strict';

/** What other pages show about a page (lists, teasers, breadcrumbs, menus), from its Doc and its properties. */

const { EMPTY_TAXONOMY, resolveTag, tagLabel } = require('./tags');
const { imageCell } = require('./asset-names');

/**
 * summarize({ page, title, images, properties, assets, taxonomy }) ->
 *   { fileId, path, title, description, image, date, tags, hidden, noindex }
 * tags: [{ key, label }], each the site's tag (taxonomy) it names, its label in the page's language.
 * title: the Doc's Heading 1 (the page's name in Drive when it has none);
 * image: og_image, else the Doc's first image; date: the property, else the Doc's last change.
 * item: a detail page's model, group folder, values as JSON and whether it is complete,
 * kept for lists of items (resolve-components.js).
 */
function summarize({ page, title = '', images = [], properties, assets = {}, taxonomy = EMPTY_TAXONOMY, item = null }) {
  const name = title || page.slug;
  const own = properties.ogImage ? imageCell(properties.ogImage, name, assets) : { kind: 'empty' };
  const first = images[0];
  return {
    fileId: page.fileId,
    path: page.address,
    title: name,
    description: properties.description || null,
    image: own.kind === 'image' ? own : first ? { kind: 'image', ...first } : null,
    date: properties.date || (page.modifiedTime || '').slice(0, 10) || null,
    tags: properties.tags
      .map((written) => {
        const key = resolveTag(taxonomy, written);
        return { key, label: tagLabel(taxonomy, key, page.language) || written };
      })
      .filter((t) => t.key),
    hidden: properties.hideInNavigation,
    noindex: properties.noindex,
    ...(item ? { item } : {}),
  };
}

module.exports = { summarize };
