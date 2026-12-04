'use strict';

/**
 * The build service's disk: per site, the incremental build state, the latest
 * release (the live files), its preview (the release stamped) and the preview
 * key. A new release is assembled beside the current one and swapped in, so a
 * reader never sees half of it.
 */

const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { previewOf } = require('./preview-stamp');

const KEY_RE = /^[0-9a-f]{32}$/;
// the files the base path rewrite touches (feature 007): pages, the search index, redirects
const REWRITTEN = (rel) => rel.endsWith('.html') || rel.endsWith('/search-index.json') || rel === '/_redirects';
const STAMPED = (rel) => rel.endsWith('.html') || rel === '/robots.txt' || rel === '/sitemap.xml';

const exists = (p) => fs.access(p).then(() => true, () => false);
const readJson = async (file) => {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return null;
  }
};

async function listFiles(dir, prefix = '') {
  if (!(await exists(dir))) return [];
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const rel = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) out.push(...(await listFiles(path.join(dir, entry.name), rel)));
    else out.push(rel);
  }
  return out.sort();
}

async function writeFile(root, rel, content) {
  const target = path.join(root, rel);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content);
}

async function swap(dir, next) {
  const old = `${dir}.old`;
  await fs.rm(old, { recursive: true, force: true });
  if (await exists(dir)) await fs.rename(dir, old);
  await fs.rename(next, dir);
  await fs.rm(old, { recursive: true, force: true });
}

/** createWorkspace({ dir, randomBytes }) -> { forSite(name) } */
function createWorkspace({ dir, randomBytes = crypto.randomBytes }) {
  // absolute, as readPreviewFile compares it with path.resolve's answers
  const base = path.resolve(dir);
  const siteDir = (name) => path.join(base, name);

  function forSite(name) {
    const root = siteDir(name);
    const releaseDir = path.join(root, 'release');
    const previewDir = path.join(root, 'preview');

    async function buildPreview(from, to) {
      await fs.rm(to, { recursive: true, force: true });
      await fs.cp(from, to, { recursive: true });
      const texts = await Promise.all(
        (await listFiles(from)).filter(STAMPED).map(async (rel) => ({ path: rel, content: await fs.readFile(path.join(from, rel), 'utf8') }))
      );
      await fs.rm(path.join(to, 'sitemap.xml'), { force: true });
      for (const file of previewOf(texts)) await writeFile(to, file.path, file.content);
    }

    return {
      root,
      releaseDir,
      readState: () => readJson(path.join(root, 'state.json')),
      release: () => readJson(path.join(root, 'release.json')),
      releaseFiles: () => listFiles(releaseDir),
      releaseTextFiles: async () =>
        Promise.all(
          (await listFiles(releaseDir)).filter(REWRITTEN).map(async (rel) => ({ path: rel, content: await fs.readFile(path.join(releaseDir, rel), 'utf8') }))
        ),

      // full: the build wrote every file of the site, so nothing of the last release stays
      async applyRelease({ files, removed = [], state, meta, full = false }) {
        const next = `${releaseDir}.next`;
        await fs.rm(next, { recursive: true, force: true });
        await fs.mkdir(root, { recursive: true });
        if (!full && (await exists(releaseDir))) await fs.cp(releaseDir, next, { recursive: true });
        else await fs.mkdir(next, { recursive: true });
        for (const file of files) await writeFile(next, file.path, file.content);
        for (const page of removed) await fs.rm(path.join(next, page, 'index.html'), { force: true });
        await buildPreview(next, `${previewDir}.next`);
        await swap(releaseDir, next);
        await swap(previewDir, `${previewDir}.next`);
        await fs.writeFile(path.join(root, 'state.json'), JSON.stringify(state));
        await fs.writeFile(path.join(root, 'release.json'), JSON.stringify(meta));
      },

      /** A file of the preview by its path inside the site, or null; never outside it. */
      async readPreviewFile(rel) {
        const target = path.resolve(previewDir, rel);
        if (!target.startsWith(previewDir + path.sep)) return null;
        try {
          return await fs.readFile(target);
        } catch {
          return null;
        }
      },

      async key() {
        const file = path.join(root, 'key');
        const known = (await fs.readFile(file, 'utf8').catch(() => '')).trim();
        if (KEY_RE.test(known)) return known;
        const key = randomBytes(16).toString('hex');
        await fs.mkdir(root, { recursive: true });
        await fs.writeFile(file, key);
        return key;
      },
    };
  }

  return { forSite };
}

module.exports = { createWorkspace };
