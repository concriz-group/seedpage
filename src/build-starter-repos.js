#!/usr/bin/env node
'use strict';

/**
 * Writes every starter's repository (starter-repos.js) under --out, one folder each
 * (seedpage-starter-<name>): the site folder, its README, and docs/ with its demo built from
 * that folder. Demos are indexed like any site: whoever measures one sees the 100s the starter has.
 *
 *   node src/build-starter-repos.js --out <dir> [--owner concriz-group] [--locale <tag>]
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const { build } = require('./pipeline');
const { createFilesStore } = require('./files-store');
const { writeFiles } = require('./output-fs');
const { writeFolder } = require('./files-site');
const { loadStarter, listStarters } = require('./starter-files');
const { starterImages } = require('./placeholder-image');
const { starterRepoFiles, starterRepoName } = require('./starter-repos');
const { formatReport } = require('./report');
const { parseStarterReposArgs, cliTranslator, describeError } = require('./cli');
const { readEnvironment } = require('./config');

const args = parseStarterReposArgs(process.argv.slice(2));
const t = cliTranslator({ locale: args.locale, env: readEnvironment() });

async function main() {
  if (args.invalid || !args.out) {
    console.error(t('cli.starterRepos.usage'));
    process.exit(2);
  }
  for (const name of listStarters()) {
    const pkg = loadStarter(name);
    const dir = path.resolve(args.out, starterRepoName(name));
    await fs.rm(dir, { recursive: true, force: true });
    await writeFolder(dir, starterRepoFiles(pkg, { owner: args.owner, images: await starterImages(pkg) }));
    const { files, report } = await build({ store: createFilesStore({ dir }) });
    console.log(`\n${pkg.manifest.title} (${starterRepoName(name)})\n${formatReport(report)}`);
    // .nojekyll: GitHub Pages serves the files as they are
    await writeFiles([...files, { path: '/.nojekyll', content: '' }], path.join(dir, 'docs'));
  }
  console.log(t('cli.starterRepos.written', { dir: path.resolve(args.out) }));
}

main().catch((err) => {
  console.error(t('cli.starterRepos.failed', { error: describeError(err, t) }));
  process.exit(1);
});
