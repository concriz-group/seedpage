'use strict';

/**
 * npm run bench:build [-- --pages 3000] [--reads-per-minute 300]
 *
 * Times four builds of a generated site (scripts/bench-site.js), on a folder site and on a
 * fake Drive: the first (full) build, the header's menu changed, one page's text changed,
 * one page added. For each: the time, pages rendered, Docs and Sheets read, and for the
 * Drive site the time Google's read limit would add (reads at that rate).
 */

const os = require('os');
const fs = require('fs/promises');
const path = require('path');
const { build } = require('../src/pipeline');
const { createFilesStore } = require('../src/files-store');
const { createDriveStore } = require('../src/drive-store');
const { createCachedDrive } = require('../src/cached-drive');
const bench = require('./bench-site');

const arg = (name, fallback) => (process.argv.includes(name) ? Number(process.argv[process.argv.indexOf(name) + 1]) : fallback);
const PAGES = arg('--pages', 3000);
const RATE = arg('--reads-per-minute', 300);

const STEPS = [
  ['full build', (pkg) => pkg],
  ['header changed', bench.withHeaderChanged],
  ['page changed', bench.withPageChanged],
  ['page added', bench.withPageAdded],
];

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

async function run(kind, storeFor) {
  let pkg = bench.benchPackage(PAGES);
  let state;
  const rows = [];
  for (const [name, change] of STEPS) {
    pkg = change(pkg);
    const { store, reads, waitMs } = await storeFor(pkg);
    const started = Date.now();
    const out = await build({ store, previousState: state, images: { enabled: false } });
    const ms = Date.now() - started;
    state = out.state;
    rows.push({ kind, step: name, time: seconds(ms), pages: out.report.pages.length, pieces: out.report.pieces ?? 0, reads: reads(), google: waitMs ? seconds(waitMs()) : '' });
  }
  return rows;
}

async function main() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'seedpage-bench-'));
  const folder = await run('folder', async (pkg) => {
    await bench.writeFolderSite(dir, pkg);
    const store = bench.countingStore(createFilesStore({ dir }));
    return { store, reads: store.reads };
  });
  // keep: the Docs and Sheets read are kept between builds, as SeedPage's service does
  const onDrive = (kind, keep) => {
    let previous = null;
    const entries = new Map();
    const store = { get: (id) => entries.get(id) || null, set: (id, e) => entries.set(id, e), delete: (id) => entries.delete(id) };
    return run(kind, async (pkg) => {
      const site = bench.driveSite(pkg, previous, new Date(Date.now()).toISOString());
      previous = site;
      const fake = bench.countingDrive(site, RATE);
      const drive = keep ? createCachedDrive(fake, { store }) : fake;
      return { store: createDriveStore({ drive, rootFolderId: site.rootId }), reads: fake.reads, waitMs: fake.googleWaitMs };
    });
  };
  const drive = await onDrive('drive', false);
  const kept = await onDrive('drive, kept', true);
  await fs.rm(dir, { recursive: true, force: true });
  console.log(`${PAGES} pages, Google at ${RATE} reads per minute`);
  console.table([...folder, ...drive, ...kept]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
