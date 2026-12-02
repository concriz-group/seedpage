'use strict';

/**
 * The sites set up on this computer (site-registry.js) as the local service's sites
 * (sites-config.js): previewed only (`local`), under a name fit for an address
 * (`<name>.localhost`), unique; the live site's origin lets its toolbar reach the service.
 */

const { slugify } = require('./doc-content');
const { AUTHOR_LABEL } = require('./service-path');

function serviceSites(registry) {
  // `author` is the address of the list of sites
  const taken = new Set([AUTHOR_LABEL]);
  const unique = (base) => {
    let name = base;
    for (let i = 2; taken.has(name); i += 1) name = `${base}-${i}`;
    taken.add(name);
    return name;
  };
  return registry.map((site) => ({
    name: unique(slugify(site.name) || 'site'),
    title: site.name,
    root: site.root,
    ...(site.folderUrl ? { folderUrl: site.folderUrl } : {}),
    // a site kept in a folder of this computer (files-store.js), not in Drive
    ...(site.folder ? { folder: site.folder } : {}),
    // where its sources and published pages live on GitHub (site-registry.js placeOf)
    ...(site.sources ? { sources: site.sources } : {}),
    ...(site.pages ? { pages: site.pages } : {}),
    ...(site.github ? { github: site.github } : {}),
    ...(site.url ? { url: site.url } : {}),
    ...(site.host ? { host: site.host } : {}),
    local: true,
    targets: {},
    origins: site.url ? [new URL(site.url).origin] : [],
  }));
}

module.exports = { serviceSites };
