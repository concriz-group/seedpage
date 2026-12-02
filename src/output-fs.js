'use strict';

/**
 * Writes the build result to disk. The only place that touches the filesystem:
 * another target (S3, Cloudflare) is another adapter with the same signature.
 */

const fs = require('fs/promises');
const path = require('path');

async function writeFiles(files, outDir) {
  for (const file of files) {
    const target = path.join(outDir, file.path.replace(/^\//, ''));
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, file.content, file.binary ? undefined : 'utf8');
  }
  return files.length;
}

/** The incremental build state, kept next to the output but never as a site file. */
async function writeState(state, dir) {
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'build-state.json'), JSON.stringify(state, null, 2), 'utf8');
}

async function readState(outDir) {
  try {
    return JSON.parse(await fs.readFile(path.join(outDir, 'build-state.json'), 'utf8'));
  } catch {
    return null; // first build
  }
}

module.exports = { writeFiles, writeState, readState };
