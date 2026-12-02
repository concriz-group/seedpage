'use strict';

/**
 * Site store contract (docs/design/storage.md): what the build and the author interface
 * read and write of one site, whatever keeps it. Nothing above a store knows Docs,
 * Sheets or Drive URLs; each backend is one adapter. This is the Google Drive one.
 *
 *   kind                    -> 'drive'
 *   map()                   -> the site map (discover-site.js): entries by id, paths, kinds
 *   name()                  -> the site's own name where it is kept ('' when unknown)
 *   page(id)                -> { title, blocks, images, links, warnings } of a page or fragment
 *   tabs(id)                -> { tab: rows } of a configuration (site, template, settings, tags...)
 *   bytes(id)               -> Buffer of an asset or a JSON collection
 *   fetchBytes({ byId, httpGet }) -> (source) => Buffer: an image a component shows
 *   check(id, options)      -> the problems of a page's containers, with their fixes (doc-check.js)
 *   openUrl(kind, id)       -> where a person opens the raw file ('page' | 'sheet' | 'asset'), or null
 *   writable                -> whether writes() may be used
 *   writes({ newId })       -> the author's operations (author-write.js)
 *   concurrency             -> how many reads at once the backend takes
 *   slowdowns()             -> how many times the backend asked to slow down so far
 */

const { discoverSite } = require('./discover-site');
const { parseDocBlocks } = require('./doc-blocks');
const { checkDoc } = require('./doc-check');
const { createFetchBytes } = require('./assets');
const { createAuthorWrites } = require('./author-write');

const URLS = {
  page: (id) => `https://docs.google.com/document/d/${id}/edit`,
  sheet: (id) => `https://docs.google.com/spreadsheets/d/${id}/edit`,
  asset: (id) => `https://drive.google.com/file/d/${id}/view`,
};

/** createDriveStore({ drive, rootFolderId }) -> a site store over the Drive contract (drive-client.js) */
function createDriveStore({ drive, rootFolderId }) {
  return {
    kind: 'drive',
    drive,
    concurrency: drive.concurrency,
    slowdowns: () => drive.slowdowns?.() || 0,
    writable: typeof drive.updateDoc === 'function',
    map: () => discoverSite(drive, rootFolderId),
    async name() {
      try {
        return (await drive.getFileMeta(rootFolderId)).name || '';
      } catch {
        return '';
      }
    },
    page: async (id) => parseDocBlocks(await drive.getDoc(id)),
    tabs: (id) => drive.getSheet(id),
    bytes: (id) => drive.getFileBytes(id),
    imageBytes: drive.getImageBytes ? (url) => drive.getImageBytes(url) : null,
    fetchBytes: ({ byId, httpGet }) => createFetchBytes({ drive, byId, httpGet }),
    check: async (id, options) => checkDoc(await drive.getDoc(id), options),
    openUrl: (kind, id) => (id && URLS[kind] ? URLS[kind](id) : null),
    writes: ({ newId } = {}) => createAuthorWrites({ drive, newId }),
  };
}

module.exports = { createDriveStore };
