'use strict';

/** The sites set up on this computer, kept in an owner-only file. */

const { readSecret, writeSecret } = require('./local-secrets');

function createSiteRegistry(file) {
  const list = () => readSecret(file)?.sites || [];
  const removed = () => readSecret(file)?.removed || [];
  return {
    list,
    /** Adds a site, or replaces the one with the same folder. */
    add: (site) => writeSecret(file, { sites: [...list().filter((s) => s.root !== site.root), site], removed: removed() }),
    /** Takes the site with that folder out of the list. */
    remove: (root) => writeSecret(file, { sites: list().filter((s) => s.root !== root), removed: removed() }),
    /** The sites deleted and not yet gone for good: [{ ...site, removedAt, trashedFolder? }] */
    removed,
    /** Moves a site to the deleted ones, with when and what it left behind. */
    trash: (root, extra) => writeSecret(file, { sites: list().filter((s) => s.root !== root), removed: [...removed().filter((s) => s.root !== root), ...list().filter((s) => s.root === root).map((s) => ({ ...s, ...extra }))] }),
    /** Brings a deleted site back into the list. */
    restore: (root) => writeSecret(file, { sites: [...list(), ...removed().filter((s) => s.root === root).map(({ removedAt, trashedFolder, ...s }) => s)], removed: removed().filter((s) => s.root !== root) }),
    /** Forgets a deleted site for good. */
    purge: (root) => writeSecret(file, { sites: list(), removed: removed().filter((s) => s.root !== root) }),
  };
}

const GITHUB_URL = /^https:\/\/github\.com\/([^/]+)\/([^/]+?)\/?$/;

/**
 * placeOf(entry) -> { storage, sources, pages }: where a site lives ('folder' on this computer
 * only, 'git' on GitHub, 'drive'), the repository of its sources ({ owner, repo, private }) and
 * the public one of its published pages ({ owner, repo }). A GitHub site made before private
 * sources has one public repository for both, named by `github` or its address.
 */
function placeOf(entry) {
  const fromUrl = GITHUB_URL.exec(entry.folderUrl || '');
  const single = entry.github || (fromUrl ? { owner: fromUrl[1], repo: fromUrl[2] } : null);
  if (!entry.folder) return { storage: 'drive', sources: null, pages: entry.pages || entry.github || null };
  if (entry.sources) return { storage: 'git', sources: entry.sources, pages: entry.pages || null };
  if (single) return { storage: 'git', sources: { ...single, private: false }, pages: single };
  return { storage: 'folder', sources: null, pages: entry.pages || null };
}

/** Where a site's pages can be served; a site is published on one of them. */
const HOSTS = ['github-pages', 'cloudflare-pages'];

/** hostOf(entry) -> the host a site is published on, or null before its first publish (GitHub Pages before hosts). */
const hostOf = (entry) => entry.host || (entry.url ? 'github-pages' : null);

module.exports = { createSiteRegistry, placeOf, hostOf, HOSTS };
