'use strict';

/**
 * A fingerprint of SeedPage code that renders sites (code, themes, texts,
 * presets). Builds record it, so updating SeedPage rebuilds a site once instead
 * of leaving pages made by the old code.
 */

const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

async function filesUnder(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const nested = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? filesUnder(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
  );
  return nested.flat();
}

/** codeStamp(root, dirs) -> sha1 of the files under those folders (paths and contents) */
async function codeStamp(root, dirs) {
  const files = (await Promise.all(dirs.map((d) => filesUnder(path.join(root, d))))).flat().sort();
  const hash = crypto.createHash('sha1');
  for (const file of files) {
    hash.update(path.relative(root, file));
    hash.update(await fs.readFile(file));
  }
  return hash.digest('hex');
}

module.exports = { codeStamp };
