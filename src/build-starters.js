#!/usr/bin/env node
'use strict';

const { createDriveStore } = require('./drive-store');

/**
 * Builds the starter gallery: every starter site under its own folder, and a
 * home page leading to each.
 *
 *   node src/build-starters.js [--out dist/starters] [--address <url>] [--demos <domain>] [--locale <tag>]
 *
 * --address: where the gallery is served (its demos at <address>/<starter>/)
 * --demos: only the gallery, its cards leading to each starter's demo at <name>.<domain> (starter-repos.js)
 */

const path = require('path');
const { build } = require('./pipeline');
const { createFakeDrive } = require('./drive-client');
const { writeFiles } = require('./output-fs');
const { loadStarter, listStarters } = require('./starter-files');
const { starterSite } = require('./starter-site');
const { gallerySite } = require('./starter-gallery');
const { demoAddress } = require('./starter-repos');
const { starterImages } = require('./placeholder-image');
const { formatReport } = require('./report');
const { parseStartersArgs, cliTranslator, describeError } = require('./cli');
const { readEnvironment } = require('./config');

const args = parseStartersArgs(process.argv.slice(2));
const t = cliTranslator({ locale: args.locale, env: readEnvironment() });

async function main() {
  if (args.invalid) {
    console.error(t('cli.starters.usage'));
    process.exit(2);
  }
  const out = path.resolve(args.out);
  const address = (args.address || 'http://localhost').replace(/\/+$/, '');
  const covers = [];
  for (const name of listStarters()) {
    const pkg = loadStarter(name);
    const images = await starterImages(pkg);
    // each starter is served under /<name>/, so the base path comes from its address
    const site = starterSite(pkg, { images, domain: `${address}/${name}` });
    const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }) });
    console.log(`\n${pkg.manifest.title} (${name})\n${formatReport(report)}`);
    if (!args.demos) await writeFiles(files, path.join(out, name));
    covers.push({ name, title: pkg.manifest.title, description: pkg.manifest.description, cover: Object.values(images)[0] });
  }
  const gallery = gallerySite(covers, { domain: args.address ? address : null, ...(args.demos ? { hrefOf: (name) => `${demoAddress(name, args.demos)}/` } : {}) });
  const { files } = await build({ store: createDriveStore({ drive: createFakeDrive(gallery), rootFolderId: gallery.rootId }) });
  await writeFiles(files, out);
  console.log(t('cli.starters.written', { count: covers.length, dir: out }));
}

main().catch((err) => {
  console.error(t('cli.starters.failed', { error: describeError(err, t) }));
  process.exit(1);
});
