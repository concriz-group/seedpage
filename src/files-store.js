'use strict';

/**
 * The site store over a folder of readable files (docs/design/storage.md): the same
 * folders as a site in Drive, with JSON where Drive has Docs and Sheets.
 *
 *   conf/site.json, policies.json, resources.json      { tab: rows }   (a Sheet)
 *   conf/templates/<name>.json                          { tab: rows }
 *   content/pages/<lang>/<path>.json                    { title, content: [components and text] } (a Doc)
 *   content/page-settings/..., fragment-settings/...    { tab: rows }
 *   content/fragments/<path>.json                       { title?, content }
 *   conf/models/<name>.json                             { tab: rows }   (a content model)
 *   content/items/<model>/<path>.json                   { content: [one component named after the model] }
 *   content/tags.json                                   { tab: rows }
 *   content/data/<lang>/<name>.json                     [items]
 *   content/assets/...                                  the files themselves
 *
 * A file's id is its path in the folder. A page names another as `{ link, page: "en/contact" }`
 * and an image as `{ image: "hero.jpg" }` (in content/assets); both are read as references
 * of this store (doc-content.js refUrl), the way Drive's are read from its links.
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { MIME } = require('./drive-client');
const { discoverSite } = require('./discover-site');
const { parseDocBlocks } = require('./doc-blocks');
const { checkDoc } = require('./doc-check');
const { modelDoc, createFilesPages } = require('./files-pages');
const { createFilesDrive } = require('./files-drive');
const { createAuthorWrites } = require('./author-write');
const { fileIdFromUrl } = require('./doc-content');

const PAGES = 'content/pages';
const FRAGMENTS = 'content/fragments';
const ITEMS = 'content/items';
// where a JSON file is a configuration (a Sheet in Drive)
const TABS = [/^conf\/[^/]+\.json$/, /^conf\/templates\//, /^conf\/models\//, /^content\/page-settings\//, /^content\/fragment-settings\//, /^content\/tags\.json$/];
const MEDIA = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', pdf: 'application/pdf', json: 'application/json' };

const ROOT = '.';
// the author interface's code for what is not there (author-read.js)
const NOT_FOUND = 'not_found';
const posix = (p) => p.split(path.sep).join('/');

/** What a file is, from where it is: a page or fragment (a Doc), a configuration (a Sheet), else by its extension. */
function kindOf(id) {
  if (!id.endsWith('.json')) return MEDIA[(id.match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase()] || 'application/octet-stream';
  if ([PAGES, FRAGMENTS, ITEMS].some((dir) => id.startsWith(`${dir}/`))) return MIME.DOC;
  if (TABS.some((re) => re.test(id))) return MIME.SHEET;
  return MEDIA.json;
}

/** createFilesStore({ dir, concurrency }) -> a site store over a folder */
function createFilesStore({ dir, concurrency = 8 }) {
  const abs = (id) => {
    const full = path.resolve(dir, id === ROOT ? '' : id);
    if (full !== path.resolve(dir) && !full.startsWith(path.resolve(dir) + path.sep)) throw Object.assign(new Error(`outside the site: ${id}`), { code: NOT_FOUND });
    return full;
  };
  const read = async (id) => fs.readFile(abs(id));
  const readJson = async (id) => JSON.parse(String(await read(id)));

  // the folder listed as Drive lists one, so one mapper (discover-site.js) reads both
  const lister = {
    concurrency,
    async listFolder(folderId) {
      const entries = await fs.readdir(abs(folderId), { withFileTypes: true }).catch(() => []);
      return Promise.all(entries.filter((e) => !e.name.startsWith('.')).map(async (e) => {
        const id = posix(path.join(folderId === ROOT ? '' : folderId, e.name));
        if (e.isDirectory()) return { id, name: e.name, mimeType: MIME.FOLDER };
        const [stat, bytes] = await Promise.all([fs.stat(abs(id)), read(id)]);
        return { id, name: e.name, mimeType: kindOf(id), modifiedTime: stat.mtime.toISOString(), md5Checksum: crypto.createHash('md5').update(bytes).digest('hex') };
      }));
    },
  };

  // a page file as the Doc it stands for: the same parser and checker read it
  const docOf = async (id) => modelDoc(await readJson(id), id);

  return {
    kind: 'files',
    dir,
    concurrency,
    writable: true,
    map: () => discoverSite(lister, ROOT),
    name: async () => path.basename(path.resolve(dir)),
    page: async (id) => parseDocBlocks(await docOf(id)),
    tabs: (id) => readJson(id),
    bytes: (id) => read(id),
    imageBytes: null,
    fetchBytes: ({ byId = {}, httpGet }) => async (source) => {
      const id = fileIdFromUrl(source);
      if (id && byId[id]) return read(id);
      return httpGet ? httpGet(source) : Buffer.from(await (await fetch(source)).arrayBuffer());
    },
    check: async (id, options) => checkDoc(await docOf(id), options),
    openUrl: () => null,
    writes: ({ newId = () => crypto.randomBytes(6).toString('hex') } = {}) => {
      const drive = createFilesDrive({ dir });
      // a new collection: its JSON file names its columns before it has rows
      const newCollection = ({ folder, path: parts, name, labels }) => drive.uploadFile({ folder, path: parts, name: `${name}.json`, bytes: `${JSON.stringify({ columns: labels, items: [] }, null, 2)}\n` });
      return createAuthorWrites({ drive, newId, pages: createFilesPages({ dir, newId }), newCollection });
    },
  };
}

module.exports = { createFilesStore, kindOf };
