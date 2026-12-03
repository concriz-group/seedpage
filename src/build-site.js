#!/usr/bin/env node
'use strict';

/**
 * Processor CLI.
 *
 *   node src/build-site.js --demo            in-memory fake site, no credentials
 *   node src/build-site.js --root <folderId> real Drive
 *   node src/build-site.js --folder <dir>    a site kept in a folder or a Git checkout
 */

const path = require('path');
const { build } = require('./pipeline');
const { createDriveStore } = require('./drive-store');
const { createFilesStore } = require('./files-store');
const { writeFiles, writeState, readState } = require('./output-fs');
const { formatReport } = require('./report');
const { parseBuildArgs, cliTranslator, describeError, slowDownNotice } = require('./cli');
const { readEnvironment } = require('./config');
const { placeholderImage } = require('./placeholder-image');
const { createCachedDrive } = require('./cached-drive');
const { createFileStore } = require('./file-store');

const env = readEnvironment();

// --cache: the Docs and Sheets read are kept there, and read again only when Drive shows them changed
const kept = (drive) => (args.cache ? createCachedDrive(drive, { store: createFileStore(path.resolve(args.cache)) }) : drive);

async function makeDriveFromArgs(args) {
  if (args.demo) {
    const { makeDrive, ID } = require('../fixtures/site-fake');
    return { drive: kept(makeDrive()), rootFolderId: ID.ROOT };
  }
  const { createSiteDrive } = require('./google-clients');
  const { readGoogleAccess } = require('./config');
  return {
    drive: kept(await createSiteDrive({ ...readGoogleAccess(), root: args.root, keyFile: args.credentials || env.credentials, onWait: slowDownNotice(t) })),
    rootFolderId: args.root,
  };
}

const args = parseBuildArgs(process.argv.slice(2));
const t = cliTranslator({ locale: args.locale, env });

async function main() {
  if (!args.demo && !args.root && !args.folder) {
    console.error(t('cli.build.usage'));
    process.exit(2);
  }

  const outDir = path.resolve(args.out);
  const previousState = args.force ? null : await readState(outDir);

  const imagesOpt = args.noImages
    ? { enabled: false }
    : args.demo
      ? { fetchBytes: placeholderImage }
      : {};

  if (args.watch) {
    const { createWatcher } = require('./watch');
    const { createGitPublisher } = require('./publish');
    const watcher = createWatcher({
      ...(await makeDriveFromArgs(args)),
      outDir,
      images: imagesOpt,
      intervalMs: args.watch,
      t,
      publisher: args.publish
        ? createGitPublisher({ cwd: outDir, branch: args.branch || 'main', dryRun: args.dryRun })
        : null,
    });
    console.log(t('cli.build.watching', { seconds: args.watch / 1000 }));
    watcher.start();
    return; // the loop keeps the process alive
  }

  const started = Date.now();
  const { files, report, state } = await build({
    store: args.folder ? createFilesStore({ dir: path.resolve(args.folder) }) : createDriveStore(await makeDriveFromArgs(args)),
    previousState,
    images: imagesOpt,
  });
  const written = await writeFiles(files, outDir);
  await writeState(state, outDir);

  console.log(formatReport(report));
  console.log(`\n${t('cli.files.written', { count: written, dir: outDir, ms: Date.now() - started })}`);

  if (args.publish) {
    const { createGitPublisher } = require('./publish');
    const r = await createGitPublisher({
      cwd: outDir,
      branch: args.branch || 'main',
      dryRun: args.dryRun,
    }).publish();
    console.log(
      r.published
        ? t('cli.publish.published', { branch: r.branch })
        : t('cli.publish.notPublished', { reason: r.reason })
    );
  }

  // warnings never fail the build
  process.exit(0);
}

main().catch((err) => {
  console.error(t('cli.build.failed', { error: describeError(err, t) }));
  process.exit(1);
});
