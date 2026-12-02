'use strict';

/**
 * The starter gallery: one in-memory site per starter, built under its own
 * folder, and a home page with a card for each, leading to its live preview.
 */

const { exampleDoc } = require('./example-doc');
const { driveSite, fileIdFor } = require('./drive-site');

const SITE = 'GALLERY';

/**
 * gallerySite([{ name, title, description, cover }], { title, domain, hrefOf }) -> { rootId, files, docs, sheets, bytes }
 * domain: its public address; hrefOf(name): where a card leads (the starter's folder beside it by default)
 */
function gallerySite(starters, { title = 'Starter sites', domain = null, hrefOf = (name) => `${name}/` } = {}) {
  const cards = starters.map((s) => [{ image: `${s.name}.jpg`, alt: s.title }, { title: s.title, text: s.description }, { link: 'Preview', href: hrefOf(s.name) }]);
  const home = exampleDoc({
    documentId: '',
    title,
    blocks: [{ name: 'main', rows: [] }, { h1: title }, { name: 'cards', rows: cards }],
    imageUri: (file) => `https://drive.google.com/file/d/${fileIdFor(SITE, 'asset', file)}/view`,
  });
  return driveSite({
    id: SITE,
    conf: { site: { site: [['key', 'value'], ['name', title], ['default_language', 'en'], ...(domain ? [['domain', domain]] : [])] } },
    content: {
      pages: { index: home },
      pageSettings: { index: { properties: [['key', 'value'], ['description', starters.map((s) => s.title).join(', ')]] } },
      assets: Object.fromEntries(starters.map((s) => [`${s.name}.jpg`, s.cover])),
    },
  });
}

module.exports = { gallerySite };
