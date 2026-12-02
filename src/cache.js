'use strict';

/**
 * Incremental build state, kept as build-state.json next to the output:
 *
 *   { version, builtAt, files: { fileId: stamp }, deps: { pageId: [fileId] },
 *     summaryDeps: { pageId: [fileId] }, summaries: { fileId: hash },
 *     search: { pageId: { language, entry } | null }, blocks: { pageId: [type] } }
 *
 * `deps` are files a page includes (settings, fragments, images, collections): any
 * change rebuilds it. `summaryDeps` are pages it only shows a summary of
 * (lists, teasers, related): their change rebuilds it only when the summary
 * itself changed, which the pipeline checks against `summaries`. `search` and `blocks` are what
 * each page gave the search index and the stylesheet, so a build of some pages rewrites both whole.
 *
 * stamp = md5Checksum when Drive provides one, otherwise modifiedTime.
 * Native Docs have no md5, so pages normally use modifiedTime.
 */

const STATE_VERSION = 2;

function emptyState() {
  return { version: STATE_VERSION, builtAt: null, files: {}, deps: {} };
}

function stampOf(entry) {
  if (!entry) return null;
  return entry.md5 || entry.md5Checksum || entry.modifiedTime || null;
}

/**
 * planBuild(siteMap, previousState) -> {
 *   pages: [page],       // pages to rebuild
 *   reason: { fileId: reason },
 *   full: boolean,       // true = full rebuild
 *   removed: [path],     // pages gone from Drive
 *   globalReasons: [string],
 *   pending: [{ page, ids }] // rebuilt only if the summary of one of `ids` changed
 * }
 */
function planBuild(siteMap, previousState, { externals = {} } = {}) {
  const prev = previousState && previousState.version === STATE_VERSION
    ? previousState
    : emptyState();

  const reason = {};
  const isNew = Object.keys(prev.files).length === 0;

  const changed = (id, entry) => {
    const before = prev.files[id];
    const now = stampOf(entry);
    return !before || before !== now;
  };

  // site-wide changes force a full rebuild
  let full = isNew;
  const globalReasons = [];

  // site settings, policies, resources and templates: every page may show them
  for (const entry of siteMap.global || []) {
    if (changed(entry.fileId, entry)) {
      full = true;
      globalReasons.push(`${entry.name || entry.fileId} changed`);
    }
  }

  for (const [fileId, entry] of Object.entries(externals)) {
    if (changed(fileId, entry)) {
      full = true;
      globalReasons.push(`${fileId} changed`);
    }
  }

  const pages = [];
  const pending = [];
  // a summary dependency may name only part of a summary (`t:<fileId>`, its title); the file is the same
  // looked up once per dependency of every page: an index, not a walk of the site each time
  const entries = byIdIndex(siteMap);
  const changedOrGone = (depId) => {
    const fileId = depId.replace(/^t:/, '');
    const entry = entries.get(fileId);
    return entry ? changed(fileId, entry) : true; // a vanished dependency forces a rebuild
  };
  for (const page of siteMap.pages) {
    if (full) {
      pages.push(page);
      reason[page.fileId] = globalReasons[0] || 'first build';
      continue;
    }
    if (changed(page.fileId, page)) {
      pages.push(page);
      reason[page.fileId] = 'page changed';
      continue;
    }
    const deps = prev.deps[page.fileId] || [];
    const dirty = deps.find(changedOrGone);
    if (dirty) {
      pages.push(page);
      reason[page.fileId] = `dependency changed (${dirty})`;
      continue;
    }
    const shown = (prev.summaryDeps?.[page.fileId] || []).filter(changedOrGone);
    if (shown.length) pending.push({ page, ids: shown });
  }

  // addresses no page has any more: pages deleted, or moved to another path
  const currentPaths = new Set(siteMap.pages.map((p) => p.path));
  const removed = [...new Set(Object.values(prev.pathOf || {}))].filter((path) => !currentPaths.has(path));

  return { pages, reason, full, removed, globalReasons, pending };
}

const KINDS = ['fragments', 'fragmentSettings', 'pageSettings', 'templates', 'assets', 'data'];

/** byIdIndex(siteMap) -> fileId => its entry (a page first, then the other kinds, then the global files) */
function byIdIndex(siteMap) {
  const index = new Map();
  const add = (entry) => {
    if (entry?.fileId && !index.has(entry.fileId)) index.set(entry.fileId, entry);
  };
  siteMap.pages.forEach(add);
  for (const kind of KINDS) Object.values(siteMap[kind] || {}).forEach(add);
  (siteMap.global || []).forEach(add);
  return index;
}

/**
 * State after a build. `deps` maps page -> files it consumes (fragments,
 * template). Only rebuilt entries are overwritten; the rest is preserved.
 */
function nextState(siteMap, previousState, builtDeps, now = new Date(), { externals = {}, summaryDeps = {}, summaries = {}, summaryData = {}, search = {}, blocks = {} } = {}) {
  const prev = previousState && previousState.version === STATE_VERSION
    ? previousState
    : emptyState();

  const files = { ...prev.files };
  const record = (entry) => {
    if (entry?.fileId) files[entry.fileId] = stampOf(entry);
  };

  siteMap.pages.forEach(record);
  (siteMap.global || []).forEach(record);
  for (const kind of KINDS) Object.values(siteMap[kind] || {}).forEach(record);
  for (const [fileId, entry] of Object.entries(externals)) files[fileId] = stampOf(entry);

  // what a page that no longer exists consumed is forgotten
  const current = new Set(siteMap.pages.map((p) => p.fileId));
  const ofPages = (map) => Object.fromEntries(Object.entries(map).filter(([id]) => current.has(id)));
  return {
    version: STATE_VERSION,
    builtAt: now.toISOString(),
    files,
    // each page's address, so a later build can unpublish the ones that go away
    pathOf: Object.fromEntries(siteMap.pages.map((p) => [p.fileId, p.path])),
    deps: ofPages({ ...prev.deps, ...builtDeps }),
    summaryDeps: ofPages({ ...prev.summaryDeps, ...summaryDeps }),
    summaries: { ...prev.summaries, ...summaries },
    // what each page shows of itself in lists and teasers, reused while it is unchanged
    summaryData: ofPages({ ...prev.summaryData, ...summaryData }),
    search: ofPages({ ...prev.search, ...search }),
    blocks: ofPages({ ...prev.blocks, ...blocks }),
  };
}

module.exports = { emptyState, planBuild, nextState, stampOf, STATE_VERSION };
