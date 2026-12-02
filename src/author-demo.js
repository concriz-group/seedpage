#!/usr/bin/env node
'use strict';

/**
 * The author interface on the demo site, in memory: a local service whose only
 * site is the demo with its events (fixtures/site-items.js) on a fake Drive that takes changes,
 * opened at its author interface. Nothing reaches Google; changes last while it runs.
 *
 *   npm run author:demo [-- --port 8787] [--starter restaurant]
 *
 * With --starter, the site is that starter written as a folder of readable files
 * (files-store.js) in a temporary folder, its changes saved there.
 */

const os = require('os');
const path = require('path');
const fs = require('fs');
const { createServiceApp } = require('./serve');
const { authorEntryUrl } = require('./service-path');
const { createWorkspace } = require('./workspace-fs');
const { createFakeDrive } = require('./drive-client');
const { createFsHistory } = require('./history-fs');
const { site: demo } = require('../fixtures/site-items');
const { loadStarter } = require('./starter-files');
const { starterFolder, writeFolder } = require('./files-site');

async function main() {
  const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || 8787;
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-author-demo-'));
  const drive = createFakeDrive({ files: structuredClone(demo.files), docs: structuredClone(demo.docs), sheets: structuredClone(demo.sheets), bytes: demo.bytes });
  const starter = process.argv.includes('--starter') ? process.argv[process.argv.indexOf('--starter') + 1] : null;
  const folder = starter ? path.join(home, 'site') : null;
  if (starter) {
    const pkg = loadStarter(starter);
    await writeFolder(folder, starterFolder(pkg, { images: pkg.photos }));
    console.log(folder);
  }
  const site = { name: 'demo', title: starter || 'Agrocatanho', root: folder || demo.rootId, ...(folder ? { folder } : {}), local: true, targets: {}, origins: [], images: { enabled: false } };
  const settings = {
    port,
    deployToken: null,
    history: { backend: 'fs', location: path.join(home, 'history') },
    workspace: path.join(home, 'workspace'),
    previewUrl: `http://{site}.localhost:${port}`,
    watchSeconds: 0,
    gitEnv: {},
  };
  const app = createServiceApp({ settings, sites: [site], makeDrive: async () => drive, history: createFsHistory({ dir: settings.history.location }) });
  await new Promise((resolve) => app.server.listen(port, '127.0.0.1', resolve));
  await app.start();
  const key = await createWorkspace({ dir: settings.workspace }).forSite('demo').key();
  console.log(authorEntryUrl(settings.previewUrl, 'demo', key));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
