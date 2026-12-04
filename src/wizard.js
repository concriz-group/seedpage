#!/usr/bin/env node
'use strict';

/**
 * The setup wizard (feature 024) in the browser: a page on this computer that
 * signs the person in, lets them pick and customize a starter, creates it in
 * their Drive, connects it and shows it. `npm start` serves the same
 * page.
 *
 *   node src/wizard.js [--port <n>] [--locale <tag>]
 */

const { readGoogleAccess, readGitHubClient, readCloudflareApi, readEnvironment } = require('./config');
const { parseWizardArgs, cliTranslator, describeError } = require('./cli');
const { startWizard } = require('./wizard-server');
const { openUrl } = require('./open-url');
const { settleHome } = require('./home-move');

const args = parseWizardArgs(process.argv.slice(2));
const t = cliTranslator({ locale: args.locale, env: readEnvironment() });

async function main() {
  if (args.invalid) {
    console.error(t('cli.wizard.failed', { error: 'usage: wizard.js [--port <n>] [--locale <tag>]' }));
    process.exit(2);
  }
  const { url } = await startWizard({ port: args.port, t, google: settleHome(readGoogleAccess(), (key, params) => console.log(t(key, params))), openUrl, githubClient: readGitHubClient(), cloudflareApi: readCloudflareApi() });
  console.log(t('cli.wizard.open', { url }));
  openUrl(url);
}

main().catch((err) => {
  console.error(t('cli.wizard.failed', { error: describeError(err, t) }));
  process.exit(1);
});
