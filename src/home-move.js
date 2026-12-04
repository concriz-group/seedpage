'use strict';

/**
 * SeedPage home moved from where it was made before USERPROFILE was read (a `.seedpage`
 * folder beside SeedPage, when start.bat ran in cmd.exe, which has no HOME) to the person's
 * folder, with the list of sites pointed at their folders' new places.
 */

const fs = require('fs');
const path = require('path');
const { readSecret, writeSecret } = require('./local-secrets');

// a drive to another drive is not a rename (D:\seedpage to C:\Users\ana)
function moveFolder(from, to, rename) {
  try {
    rename(from, to);
  } catch (err) {
    if (err.code !== 'EXDEV') throw err;
    fs.cpSync(from, to, { recursive: true });
    fs.rmSync(from, { recursive: true, force: true });
  }
}

// paths were written relative to the folder SeedPage ran in: inside the old home they follow
// it, any other becomes absolute so it no longer depends on where SeedPage runs
function pathMover(from, to) {
  const old = path.resolve(from);
  return (p) => {
    const full = path.resolve(p);
    return full === old || full.startsWith(old + path.sep) ? path.join(to, path.relative(old, full)) : full;
  };
}

function movedEntry(entry, move) {
  // a Drive site's root is a folder id, not a path: only a site with a folder has a path root
  if (!entry.folder) return entry;
  return {
    ...entry,
    ...(entry.root === entry.folder ? { root: move(entry.root) } : {}),
    folder: move(entry.folder),
    ...(entry.trashedFolder ? { trashedFolder: move(entry.trashedFolder) } : {}),
  };
}

/**
 * moveHome({ from, to, rename }) -> 'moved'; 'left' when a home is already at `to` (nothing
 * changed); null when there is nothing at `from`
 */
function moveHome({ from, to, rename = fs.renameSync }) {
  if (!fs.existsSync(from)) return null;
  if (fs.existsSync(to)) return 'left';
  const move = pathMover(from, to);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  moveFolder(from, to, rename);
  const file = path.join(to, 'sites.json');
  const list = readSecret(file);
  if (list) writeSecret(file, { ...list, sites: (list.sites || []).map((s) => movedEntry(s, move)), removed: (list.removed || []).map((s) => movedEntry(s, move)) });
  return 'moved';
}

/**
 * settleHome(google, say) -> google: its former home moved first, when it has one, and
 * said with say(key, { from, to })
 */
function settleHome(google, say, move = moveHome) {
  if (!google.formerHome) return google;
  const outcome = move({ from: google.formerHome, to: google.home });
  if (outcome) say(`cli.home.${outcome}`, { from: path.resolve(google.formerHome), to: google.home });
  return google;
}

module.exports = { moveHome, settleHome };
