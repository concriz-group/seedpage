'use strict';

/**
 * Adding a site that already exists to the list of sites: a Drive folder from its link (or
 * its id), or a folder of this computer kept as files (files-store.js) by its full path; each
 * checked to be a site (conf/site and content/pages), named as its settings name it (else as
 * the folder is).
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const { MIME } = require('./drive-client');
const { siteSettings } = require('./site-settings');
const { isSignedOut } = require('./google-errors');

class AddError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const ID = /^[A-Za-z0-9_-]{10,}$/;

/** folderIdOf('https://drive.google.com/drive/folders/<id>?…' | '…?id=<id>' | '<id>') -> id, or null */
function folderIdOf(text) {
  const given = String(text || '').trim();
  if (ID.test(given)) return given;
  let url;
  try {
    url = new URL(given);
  } catch {
    return null;
  }
  if (!/(^|\.)google\.com$/.test(url.hostname)) return null;
  const id = url.pathname.match(/\/folders\/([^/]+)/)?.[1] || url.searchParams.get('id');
  return id && ID.test(id) ? id : null;
}

const named = (items, name, mimeType) => items.find((f) => f.name === name && f.mimeType === mimeType);

/** siteToAdd({ drive, root }) -> { name, root, folderUrl }; AddError not_a_site when the folder is not one */
async function siteToAdd({ drive, root }) {
  // asked first: a folder Drive does not show this person answers 404 here, where its listing is only empty
  const meta = await drive.getFileMeta(root);
  if (meta.mimeType !== MIME.FOLDER) throw new AddError('not_a_site');
  const top = await drive.listFolder(root);
  const conf = named(top, 'conf', MIME.FOLDER);
  const content = named(top, 'content', MIME.FOLDER);
  if (!conf || !content) throw new AddError('not_a_site');
  const [confItems, contentItems] = await Promise.all([drive.listFolder(conf.id), drive.listFolder(content.id)]);
  const settings = named(confItems, 'site', MIME.SHEET);
  if (!settings || !named(contentItems, 'pages', MIME.FOLDER)) throw new AddError('not_a_site');
  const tabs = await drive.getSheet(settings.id);
  return { name: siteSettings(tabs, { folderName: meta.name }).settings.name || meta.name, root, folderUrl: `https://drive.google.com/drive/folders/${root}` };
}

// Drive answers 404 to a folder it does not show this person, 403 to one they may not read
const NO_ACCESS = new Set([403, 404]);

/**
 * addExisting({ text, makeDrive, registry }) -> { name }: the folder of the link put in the list
 * of sites, once it is found to be one; AddError invalid_folder, no_access or not_a_site otherwise
 */
async function addExisting({ text, makeDrive, registry }) {
  const given = String(text || '').trim();
  if (path.isAbsolute(given)) return addFolder(path.resolve(given), registry);
  const root = folderIdOf(text);
  if (!root) throw new AddError('invalid_folder');
  const known = registry.list().find((s) => s.root === root);
  if (known) return { name: known.name };
  let site;
  try {
    site = await siteToAdd({ drive: await makeDrive({ name: root, root }), root });
  } catch (err) {
    if (err instanceof AddError || isSignedOut(err)) throw err;
    if (NO_ACCESS.has(Number(err.code ?? err.status))) throw new AddError('no_access');
    throw err;
  }
  registry.add(site);
  return { name: site.name };
}

/** A site folder of this computer put in the list: conf/site.json and content/pages there. */
async function addFolder(dir, registry) {
  const known = registry.list().find((s) => s.folder === dir);
  if (known) return { name: known.name };
  const tabs = await fs.readFile(path.join(dir, 'conf', 'site.json'), 'utf8').then(JSON.parse, () => null);
  const pages = await fs.stat(path.join(dir, 'content', 'pages')).then((st) => st.isDirectory(), () => false);
  if (!tabs || !pages) throw new AddError('not_a_site');
  const site = { name: siteSettings(tabs, { folderName: path.basename(dir) }).settings.name || path.basename(dir), root: dir, folder: dir };
  registry.add(site);
  return { name: site.name };
}

module.exports = { folderIdOf, siteToAdd, addExisting, AddError };
