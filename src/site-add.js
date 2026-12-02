'use strict';

/**
 * Adding a site that already exists to the list of sites: a Drive folder from its link (or
 * its id), a folder of this computer kept as files (files-store.js) by its full path, or a
 * GitHub repository by its address (a fork of a starter, say), copied into SeedPage home and
 * kept in step with it like a site made there; each checked to be a site (conf/site and
 * content/pages), named as its settings name it (else as the folder is).
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const { MIME } = require('./drive-client');
const { siteSettings } = require('./site-settings');
const { isSignedOut } = require('./google-errors');
const { createGitRepo } = require('./git-repo');
const { freeFolder } = require('./git-site');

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

const REPO = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:\/.*)?$/;

/** repoOf('https://github.com/<owner>/<repo>[.git][/…]') -> { owner, repo }, or null */
function repoOf(text) {
  const found = REPO.exec(String(text || '').trim());
  return found ? { owner: found[1], repo: found[2] } : null;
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
async function addExisting({ text, makeDrive, registry, git = null }) {
  const given = String(text || '').trim();
  if (path.isAbsolute(given)) return addFolder(path.resolve(given), registry);
  const repo = git && repoOf(given);
  if (repo) return addRepository(repo, registry, git);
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

/** The site a folder of this computer holds: conf/site.json and content/pages there; AddError not_a_site otherwise. */
async function folderSite(dir) {
  const tabs = await fs.readFile(path.join(dir, 'conf', 'site.json'), 'utf8').then(JSON.parse, () => null);
  const pages = await fs.stat(path.join(dir, 'content', 'pages')).then((st) => st.isDirectory(), () => false);
  if (!tabs || !pages) throw new AddError('not_a_site');
  return { name: siteSettings(tabs, { folderName: path.basename(dir) }).settings.name || path.basename(dir), root: dir, folder: dir };
}

/** A site folder of this computer put in the list. */
async function addFolder(dir, registry) {
  const known = registry.list().find((s) => s.folder === dir);
  if (known) return { name: known.name };
  const site = await folderSite(dir);
  registry.add(site);
  return { name: site.name };
}

// GitHub answers 404 to a repository it does not show this person, 401 or 403 to a refused sign-in
const NO_REPO = new Set([401, 403, 404]);

/**
 * A GitHub repository copied into a folder of SeedPage home not taken yet and put in the list as
 * a GitHub site; nothing is kept when it cannot be read or is not a site.
 * git: { sitesDir, token() (the GitHub sign-in, for a private one), makeRepo }
 */
async function addRepository({ owner, repo }, registry, { sitesDir, token, makeRepo = createGitRepo }) {
  const url = `https://github.com/${owner}/${repo}`;
  const known = registry.list().find((s) => s.folderUrl === url);
  if (known) return { name: known.name };
  const dir = freeFolder(sitesDir, repo);
  try {
    await makeRepo({ dir, token }).clone({ url: `${url}.git` });
    const site = { ...(await folderSite(dir)), github: { owner, repo }, folderUrl: url };
    registry.add(site);
    return { name: site.name };
  } catch (err) {
    await fs.rm(dir, { recursive: true, force: true });
    if (NO_REPO.has(Number(err.status))) throw new AddError('no_repo');
    throw err;
  }
}

module.exports = { folderIdOf, repoOf, siteToAdd, addExisting, AddError };
