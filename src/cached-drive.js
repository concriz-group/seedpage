'use strict';

/**
 * A drive that keeps the Docs and Sheets it read, each with the modifiedTime its folder
 * listing showed, and reads one again only when a listing shows it changed (an edit in
 * Google Docs too) or a change was written through it. A store ({ get, set, delete })
 * keeps them beyond the process: the author interface opens without reading the site
 * from Drive again. A Doc with images is read again once its image addresses
 * expire: Google gives them 30 minutes.
 */

const memoryStore = () => {
  const entries = new Map();
  return { get: (id) => entries.get(id) || null, set: (id, entry) => entries.set(id, entry), delete: (id) => entries.delete(id) };
};

const IMAGE_ADDRESS_MS = 25 * 60 * 1000;
const hasImages = (doc) => JSON.stringify(doc).includes('"contentUri"');

/** createCachedDrive(drive, { store, clock }) -> the same contract */
function createCachedDrive(drive, { store = memoryStore(), clock = Date.now } = {}) {
  const listed = new Map();
  const note = (items) => {
    for (const f of items || []) if (f.modifiedTime) listed.set(f.id, f.modifiedTime);
    return items;
  };

  const kept = (kind, read) => async (id) => {
    const modified = listed.get(id);
    const hit = modified && store.get(id);
    // kept before image addresses had an expiry: read again too
    const fresh = hit && (hit.kind !== 'doc' || !hasImages(hit.value) || clock() < (hit.expires || 0));
    if (hit && hit.kind === kind && hit.modified === modified && fresh) return hit.value;
    const value = await read(id);
    if (modified) store.set(id, { kind, modified, value, ...(kind === 'doc' && hasImages(value) ? { expires: clock() + IMAGE_ADDRESS_MS } : {}) });
    return value;
  };
  const writing = (write) => async (id, ...args) => {
    store.delete(id);
    listed.delete(id);
    return write(id, ...args);
  };

  const out = {
    ...drive,
    listFolder: async (id) => note(await drive.listFolder(id)),
    getDoc: kept('doc', (id) => drive.getDoc(id)),
    getSheet: kept('sheet', (id) => drive.getSheet(id)),
  };
  if (drive.listTree) out.listTree = async (id) => {
    const tree = await drive.listTree(id);
    for (const items of Object.values(tree)) note(items);
    return tree;
  };
  for (const name of ['updateDoc', 'setSheetTabs', 'setSheetValues', 'setSiteValue', 'setText', 'moveFile', 'trashFile']) {
    if (drive[name]) out[name] = writing(drive[name].bind(drive));
  }
  return out;
}

module.exports = { createCachedDrive };
