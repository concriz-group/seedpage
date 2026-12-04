#!/usr/bin/env node
'use strict';

/**
 * SeedPage on this computer, used in the browser (as AEM's quickstart): starts the local service (the list
 * of sites, previews kept up to date from Drive, the author interface), opens the person's browser at the
 * list and runs until it is stopped, with Ctrl+C here or "Shut down" in the list.
 *
 *   node src/start.js [--locale <tag>] [--no-open]
 */

const { readGoogleAccess, readGitHubClient, readCloudflareApi, readEnvironment } = require('./config');
const { cliTranslator, describeError, slowDownNotice } = require('./cli');
const { createWizard } = require('./wizard-server');
const { startLocalService } = require('./local-service');
const { googleFiles, createSiteDrive } = require('./google-clients');
const { openUrl } = require('./open-url');
const { settleHome } = require('./home-move');

const argv = process.argv.slice(2);
const valueOf = (name) => (argv.indexOf(name) >= 0 ? argv[argv.indexOf(name) + 1] : null);
const t = cliTranslator({ locale: valueOf('--locale'), env: readEnvironment() });

async function main() {
  const google = settleHome(readGoogleAccess(), (key, params) => console.log(t(key, params)));
  let service = null;
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    console.log(t('cli.start.stopping'));
    // the answer to "Shut down" leaves first
    setTimeout(() => Promise.resolve(service && service.close()).finally(() => process.exit(0)), 200);
  };
  const onWait = slowDownNotice(t);
  service = await startLocalService({
    home: google.home,
    files: googleFiles(google.home),
    makeDrive: (site) => createSiteDrive({ ...google, root: site.root, onWait }),
    makeWizard: ({ port, host }) => createWizard({ port, host, t, google, openUrl, githubClient: readGitHubClient(), cloudflareApi: readCloudflareApi(), previewOf: (root) => service.previewUrl(root) }),
    t,
    onError: (err) => console.error(err.message),
    shutdown: stop,
  });
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  // the window that started it closed
  process.on('SIGHUP', stop);
  const url = await service.hubUrl();
  // the address with the entry key: opened by hand when no browser opened by itself
  console.log(t('cli.start.running', { url }));
  if (!argv.includes('--no-open')) openUrl(url);
}

main().catch((err) => {
  console.error(t('cli.start.failed', { error: describeError(err, t) }));
  process.exit(1);
});
