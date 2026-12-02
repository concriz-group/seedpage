'use strict';

/** A small site built from starter-shaped pages, for pipeline tests of site-wide files. */

const { createDriveStore } = require('../src/drive-store');
const { createFakeDrive } = require('../src/drive-client');
const { starterSite } = require('../src/starter-site');
const { build } = require('../src/pipeline');

const page = (path, title) => ({ path, model: { title, content: [{ name: 'main', rows: [] }, { h1: title }, { p: `${title} text` }] } });

const miniPackage = (pages, site = [], pageSettings = {}) => ({
  manifest: { name: 'mini', title: 'Mini' },
  conf: { site: { site: [['key', 'value'], ['name', 'Mini'], ['domain', 'https://mini.example'], ...site] }, templates: {} },
  pages,
  fragments: [],
  pageSettings,
  fragmentSettings: {},
  data: {},
});

async function buildMini(pkg, options = {}) {
  const site = starterSite(pkg, { images: {} });
  return build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false }, ...options });
}

const fileOf = (out, path) => out.files.find((f) => f.path === path)?.content;

module.exports = { page, miniPackage, buildMini, fileOf };
