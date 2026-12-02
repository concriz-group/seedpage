'use strict';

/**
 * What deleting a site does, for the wizard's remove, restore and purge (wizard-actions.js):
 * its folder on this computer moved into SeedPage home's `trash/` and back, or removed for
 * good; its Drive folder to Drive's trash, back, or deleted; its GitHub repository deleted
 * with a sign-in for that alone (the kept one may not delete); and what this computer keeps
 * of it (previews, history).
 */

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { serviceSites } = require('./local-sites');

// what deleting a repository needs on GitHub, asked only then
const DELETE_SCOPE = 'delete_repo';
const FOLDER_TAKEN = 'folder_taken';

/**
 * createSiteTrash({ home, registry, setupOf(say), githubOnce({ scope }) -> (say, work), clock })
 */
function createSiteTrash({ home, registry, setupOf, githubOnce, clock = Date.now }) {
  const trashDir = path.join(home, 'trash');
  return {
    async moveToTrash(dir) {
      const to = path.join(trashDir, `${clock()}-${path.basename(dir)}`);
      await fsp.mkdir(trashDir, { recursive: true });
      await fsp.rename(dir, to);
      return to;
    },
    async moveBack(from, to) {
      if (fs.existsSync(to)) throw Object.assign(new Error(`${to} is taken`), { code: FOLDER_TAKEN });
      await fsp.mkdir(path.dirname(to), { recursive: true });
      await fsp.rename(from, to);
    },
    removeFolder: (dir) => fsp.rm(dir, { recursive: true, force: true }),
    trashDrive: (root, say) => setupOf(say).trashFolder(root),
    restoreDrive: (root, say) => setupOf(say).restoreFolder(root),
    purgeDrive: (root, say) => setupOf(say).deleteFolder(root),
    deleteRepo: (site, say) => githubOnce({ scope: DELETE_SCOPE })(say, (github) => github.deleteRepo(site.github.owner, site.github.repo)),
    // the site's previews and its history of builds, under its name in the service
    async forget(site) {
      const named = serviceSites(registry.list()).find((s) => s.root === site.root);
      if (!named) return;
      await fsp.rm(path.join(home, 'workspace', named.name), { recursive: true, force: true });
      await fsp.rm(path.join(home, 'history', `${named.name}.jsonl`), { force: true });
    },
  };
}

module.exports = { createSiteTrash, DELETE_SCOPE, FOLDER_TAKEN };
