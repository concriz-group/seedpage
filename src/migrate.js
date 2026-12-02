#!/usr/bin/env node
'use strict';

/**
 * Converts a site made before the core model, in Drive, as the person signed in.
 *
 *   npm run migrate -- --root <folderId> [--locale <tag>]
 */

const { createMigration } = require('./migrate-site');
const { parseMigrateArgs, cliTranslator, describeError } = require('./cli');
const { readEnvironment, readGoogleAccess } = require('./config');
const { createSiteDrive } = require('./google-clients');

const args = parseMigrateArgs(process.argv.slice(2));
const t = cliTranslator({ locale: args.locale, env: readEnvironment() });

async function main() {
  if (args.invalid || !args.root) {
    console.error(t('cli.migrate.usage'));
    process.exit(2);
  }
  const drive = await createSiteDrive({ ...readGoogleAccess(), root: args.root });
  const report = await createMigration({ drive, log: (step) => console.log(t(`cli.migrate.step.${step}`)) }).migrate(args.root);
  console.log(t('cli.migrate.done', { templates: report.templates.length, pages: report.pages.length, fragments: report.fragments.length, moved: report.moved.length }));
}

main().catch((err) => {
  const key = `cli.migrate.${err.code}`;
  console.error(t('cli.migrate.failed', { error: err.code && t(key) !== key ? t(key) : describeError(err, t) }));
  process.exit(1);
});
