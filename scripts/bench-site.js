'use strict';

/**
 * A large site for timing builds (feature 056): the blog starter (header with a menu and a
 * language switcher, footer, two languages, a list of posts) with its posts repeated until
 * the site has `pages` pages. The same package becomes a folder site or a fake Drive, and a
 * changed package is applied to either as an edit: only the files whose content differs
 * change (a new md5 on disk, a newer modifiedTime in the fake Drive).
 */

const fs = require('fs/promises');
const path = require('path');
const { loadStarter } = require('../src/starter-files');
const { starterSite } = require('../src/starter-site');
const { starterFolder, withIds } = require('../src/files-site');
const { createFakeDrive } = require('../src/drive-client');

const clone = (value) => JSON.parse(JSON.stringify(value));

/** benchPackage(pages) -> the blog starter with posts repeated to about `pages` pages */
function benchPackage(pages) {
  const pkg = clone({ ...loadStarter('blog'), photos: {} });
  const languages = [...new Set(pkg.pages.map((p) => p.path.split('/')[0]))];
  const extra = Math.max(0, Math.ceil((pages - pkg.pages.length) / languages.length));
  for (const lang of languages) {
    const model = pkg.pages.find((p) => p.path === `${lang}/posts/small-habits`);
    const settings = pkg.pageSettings[`${lang}/posts/small-habits`];
    for (let i = 1; i <= extra; i += 1) {
      const name = `${lang}/posts/post-${i}`;
      const copy = clone(model);
      copy.path = name;
      copy.model.title = `${copy.model.title} ${i}`;
      pkg.pages.push(copy);
      pkg.pageSettings[name] = clone(settings);
    }
  }
  return stableIds(pkg);
}

// each component's id from its file and place, so writing the package again keeps them
function stableIds(pkg) {
  for (const entry of [...pkg.pages, ...pkg.fragments]) {
    let n = 0;
    entry.model = withIds(entry.model, () => `${entry.path.replace(/\W/g, '-')}-${(n += 1)}`);
  }
  return pkg;
}

/** The header's menu with its links in the other order: a change every page shows. */
function withHeaderChanged(pkg) {
  const next = clone(pkg);
  for (const f of next.fragments.filter((x) => x.path.endsWith('/header'))) {
    const nav = f.model.content.find((b) => b.name === 'nav');
    const items = nav.rows.find((r) => r[0] === 'items')[1];
    items.list.reverse();
  }
  return next;
}

/** One post's first paragraph changed. */
function withPageChanged(pkg) {
  const next = clone(pkg);
  const post = next.pages.find((p) => /\/posts\/post-1$/.test(p.path)) || next.pages.find((p) => p.path.includes('/posts/'));
  const paragraph = post.model.content.find((b) => b.p);
  paragraph.p = `${paragraph.p} Changed.`;
  return next;
}

/** One more post in the first language. */
function withPageAdded(pkg) {
  const next = clone(pkg);
  const lang = next.pages[0].path.split('/')[0];
  const model = next.pages.find((p) => p.path === `${lang}/posts/small-habits`);
  const copy = clone(model);
  copy.path = `${lang}/posts/new-post`;
  copy.model.title = 'A new post';
  next.pages.push(copy);
  next.pageSettings[copy.path] = clone(next.pageSettings[model.path]);
  copy.model.content = copy.model.content.map((b) => (b.id ? { ...b, id: b.id.replace('small-habits', 'new-post') } : b));
  return next;
}

/** writeFolderSite(dir, pkg): the package's files, writing only those whose content differs */
async function writeFolderSite(dir, pkg) {
  const files = starterFolder(pkg);
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, ...rel.split('/'));
    const before = await fs.readFile(full).catch(() => null);
    if (before && Buffer.compare(before, Buffer.from(content)) === 0) continue;
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, content);
  }
}

/**
 * driveSite(pkg, previous) -> the fake Drive's input; a file keeps the previous site's
 * modifiedTime when its content is the same, and gets a newer one when it changed.
 */
function driveSite(pkg, previous = null, when = '2026-11-01T00:00:00.000Z') {
  const site = starterSite(pkg);
  const contentOf = (s, id) => JSON.stringify(s.docs[id] ?? s.sheets[id] ?? (s.bytes[id] ? String(s.bytes[id]) : null));
  const timeOf = new Map(previous ? Object.values(previous.files).flat().map((f) => [f.id, f.modifiedTime]) : []);
  for (const entries of Object.values(site.files)) {
    for (const f of entries) {
      const same = previous && timeOf.has(f.id) && contentOf(previous, f.id) === contentOf(site, f.id);
      f.modifiedTime = same ? timeOf.get(f.id) : when;
    }
  }
  return site;
}

/**
 * countingDrive(site, readsPerMinute) -> a fake Drive that counts Doc and Sheet reads; the
 * time Google would make a build wait at that rate is reads / readsPerMinute minutes.
 */
function countingDrive(site, readsPerMinute) {
  const drive = createFakeDrive(site);
  let reads = 0;
  const counted = (fn) => async (...args) => {
    reads += 1;
    return fn(...args);
  };
  return {
    ...drive,
    getDoc: counted(drive.getDoc),
    getSheet: counted(drive.getSheet),
    reads: () => reads,
    googleWaitMs: () => (reads / readsPerMinute) * 60000,
  };
}

/** countingStore(store) -> the store, counting the pages and Sheets it reads */
function countingStore(store) {
  let reads = 0;
  const counted = (fn) => (...args) => {
    reads += 1;
    return fn(...args);
  };
  return { ...store, page: counted(store.page), tabs: counted(store.tabs), reads: () => reads };
}

module.exports = { benchPackage, withHeaderChanged, withPageChanged, withPageAdded, writeFolderSite, driveSite, countingDrive, countingStore };
