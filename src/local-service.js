'use strict';

/**
 * SeedPage service on this computer (`npm start`): the sites set up on it
 * (the site registry), read with the person's sign-in, previewed and watched as
 * `npm run serve:local` does, with its files in SeedPage home. It starts again when the
 * registry changes (a site created or put online).
 */

const fs = require('fs');
const net = require('net');
const path = require('path');
const { createSiteRegistry } = require('./site-registry');
const { readSecret } = require('./local-secrets');
const { serviceSites } = require('./local-sites');
const { addExisting } = require('./site-add');
const { createWorkspace } = require('./workspace-fs');
const { createAgentAccess } = require('./agent-access');
const { createAiSettings } = require('./ai-settings');
const { createChatStore } = require('./chat-store');
const { createAnthropicProvider } = require('./ai-provider-anthropic');
const { openAiProviders } = require('./ai-provider-openai');
const { previewEntryUrl, authorEntryUrl, hubEntryUrl, HUB_SITE, AUTHOR_LABEL } = require('./service-path');

const PORT = 8787;

const probe = (port, host) =>
  new Promise((resolve, reject) => {
    const server = net.createServer().once('error', reject);
    server.listen(port, host, () => {
      const { port: bound } = server.address();
      server.close(() => resolve(bound));
    });
  });

/**
 * The port asked for when free, else one the system gives. Free means on every address
 * and on this computer's own: another service listening on either takes it.
 */
function freePort(wanted = PORT) {
  return probe(wanted, '127.0.0.1')
    .then(() => probe(wanted))
    .catch(() => probe(0, '127.0.0.1'));
}

/**
 * startLocalService({ home, files, makeDrive, makeWizard, t, onError, shutdown, deps })
 *   shutdown(): stops SeedPage from its list of sites (the browser's way to stop it); null: not offered
 *   files: googleFiles(home); makeDrive(site): the drive the site is read through
 *   makeWizard({ port, host }) -> the setup wizard (wizard-server.js createWizard), in the list of sites
 * -> { port, wizard, agents, sites(), hubUrl(), previewUrl(root, to), authorUrl(root, to) -> address or null, close() }
 */
async function startLocalService({ home, files, makeDrive, makeWizard = () => null, t, onError = () => {}, shutdown = null, deps = {} }) {
  const { createApp = require('./serve').createServiceApp, findPort = freePort, watch = fs.watchFile, unwatch = fs.unwatchFile, createHistory = require('./history-fs').createFsHistory } = deps;
  const registry = createSiteRegistry(files.sites);
  const port = await findPort(PORT);
  const settings = {
    port,
    deployToken: null,
    history: { backend: 'fs', location: path.join(home, 'history') },
    workspace: path.join(home, 'workspace'),
    previewUrl: `http://{site}.localhost:${port}`,
    watchSeconds: 3,
    gitEnv: {},
  };
  let sites = [];
  let app = null;
  const agents = createAgentAccess({ dir: settings.workspace });
  // the console's AI chat, with the person's own key kept in this computer's workspace
  const providers = [createAnthropicProvider(), ...openAiProviders(), createAnthropicProvider({ signin: true })];
  const ai = { providers, settings: createAiSettings({ dir: settings.workspace, providers }), store: createChatStore({ dir: settings.workspace }) };
  // one wizard for the service's life: its jobs go on while the service starts again
  const wizard = makeWizard({ port, host: `${AUTHOR_LABEL}.localhost:${port}` });

  // a site kept on GitHub is sent with the GitHub sign-in publishing keeps on this computer
  const gitToken = () => (files.github ? readSecret(files.github)?.token || null : null);

  async function run() {
    sites = serviceSites(registry.list());
    app = createApp({
      settings,
      sites,
      makeDrive,
      history: createHistory({ dir: settings.history.location }),
      feedKeyOf: (site) => site.root,
      wizard,
      // the list changes in the registry, which starts the service again with the site in it
      addSite: (text) => addExisting({ text, makeDrive, registry, git: { sitesDir: path.join(home, 'sites'), token: gitToken } }),
      onWatchError: onError,
      onRequestError: onError,
      shutdown,
      agents,
      ai,
      gitToken,
      t,
    });
    await new Promise((resolve) => app.server.listen(port, '127.0.0.1', resolve));
    await agents.setPort(port);
    app.start().catch(onError);
  }

  const changed = () => {
    const old = app;
    old.close().then(run).catch(onError);
  };
  watch(files.sites, { interval: 2000 }, changed);
  await run();

  const entryOf = async (entryUrl, root, to) => {
    const site = sites.find((s) => s.root === root);
    return site ? entryUrl(settings.previewUrl, site.name, await createWorkspace({ dir: settings.workspace }).forSite(site.name).key(), to) : null;
  };

  return {
    port,
    wizard,
    // whether AI agents may use SeedPage's MCP server, and their key
    agents,
    sites: () => sites,
    // where the author interface starts: the list of sites, let in with its key
    hubUrl: async () => hubEntryUrl(settings.previewUrl, await createWorkspace({ dir: settings.workspace }).forSite(HUB_SITE).key()),
    // the preview's address, and the author interface's, with the site's key, which lets this browser in
    previewUrl: (root, to = '/') => entryOf(previewEntryUrl, root, to),
    authorUrl: (root, to = '/') => entryOf(authorEntryUrl, root, to),
    close: () => {
      unwatch(files.sites, changed);
      return app.close();
    },
  };
}

module.exports = { startLocalService, freePort };
