'use strict';

const { createDriveStore } = require('./drive-store');
const { createFilesStore } = require('./files-store');
const { createSiteSync } = require('./site-sync');
const { createGitRepo } = require('./git-repo');
const { createOutbox } = require('./outbox');
const { createSyncRoutes } = require('./sync-routes');

/**
 * The service behind node:http: the previews kept up to date from Drive (build queue and
 * runner, history), the author interface, the list of sites, the AI chat, publishing and the
 * MCP server. `npm start` (local-service.js) starts it on the person's computer.
 *
 *   SEEDPAGE_SITES_FILE=sites.json SEEDPAGE_DEPLOY_TOKEN=... node src/serve.js
 */

const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs/promises');
const { execFile } = require('child_process');
const { promisify } = require('util');

const { isFragmentAddress, FRAGMENT_PREFIX } = require('./fragment-target');
const { createBuildQueue } = require('./build-queue');
const { createBuildRunner } = require('./build-runner');
const { createBuildService } = require('./build-service');
const { build } = require('./pipeline');
const { writeFiles } = require('./output-fs');
const { createWorkspace } = require('./workspace-fs');
const { createThemeSources } = require('./theme-sources');
const { createPreviewRoutes } = require('./preview-routes');
const { createDriveWatch } = require('./drive-watch');
const { createBuildTracker } = require('./build-tracker');
const { codeStamp } = require('./code-stamp');
const { createTranslator } = require('./i18n');
const { CATALOGS, LOCALES_DIR } = require('./locales');
const { createTranslationFiles } = require('./translation-files');
const { servedSite } = require('./sites-config');
const { createAuthorRoutes } = require('./author-routes');
const { SERVICE_PATH } = require('./service-path');
const { authorFiles, authorTexts } = require('./author-files');
const { createHubRoutes } = require('./hub-routes');
const { createMcpRoutes } = require('./mcp-routes');
const { createMcpProtocol } = require('./mcp-protocol');
const { createMcpTools, errorText } = require('./mcp-tools');
const { createChat } = require('./ai-chat');
const { createAiRoutes } = require('./ai-routes');
const { createPublishRoutes } = require('./publish-routes');
const { createCachedDrive } = require('./cached-drive');
const { createFileStore } = require('./file-store');

// the author interface sends a component's rows
const MAX_BODY = 256 * 1024;
// a file the author interface sends to the site's assets (10 MB, as base64 in JSON)
const MAX_UPLOAD_BODY = 15 * 1024 * 1024;
const UPLOAD_PATH = `${SERVICE_PATH}/api/assets`;
// the wizard's calls: a preview and a new site carry the starter's choices as JSON
const WIZARD_API = '/api/';
const WIZARD_BUILD = /^b-[0-9a-f]+\.localhost:\d+$/;

const refusal = (code) => ({ error: { code } });

/** Reads at most limit + 1 bytes, so oversized bodies are refused without buffering them. */
function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > limit) {
        resolve(body.slice(0, limit + 1));
        req.pause();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function createServiceApp({
  settings,
  sites,
  makeDrive,
  history,
  exec = promisify(execFile),
  onWatchError = () => {},
  // a request whose route failed: told, answered 500, the service kept running
  onRequestError = () => {},
  t = createTranslator({ catalogs: CATALOGS, locale: 'en' }),
  codeVersion = null,
  feedKeyOf = () => 'builder',
  // the setup wizard (wizard-server.js createWizard), in the list of sites: creating a site from a starter
  wizard = null,
  // adding a site already in Drive to the list (site-add.js addExisting), where the list is this computer's
  addSite = null,
  // stopping SeedPage from its list (hub-routes.js), when what started it lets it
  shutdown = null,
  // AI agents' access to the MCP server (agent-access.js); null: no MCP server
  agents = null,
  // the console's AI chat: { settings (ai-settings.js), store (chat-store.js), providers (ai-provider-*.js) }; null: none
  ai = null,
  // the GitHub token a Git site's folder is sent with (null: none yet)
  gitToken = () => null,
}) {
  const workspace = createWorkspace({ dir: settings.workspace });
  // a folder site that is a Git repository is kept in step with GitHub (site-sync.js)
  const sync = createSiteSync({
    sites: () => sites,
    makeOutbox: (run) => createOutbox({ file: path.join(settings.workspace, 'outbox.db'), run }),
    repoOf: (site) => createGitRepo({ dir: site.folder, token: () => gitToken(site) }),
    onPulled: (site) => service.requestAsSystem({ site: site.name, target: 'preview', trigger: 'git' }).catch(onWatchError),
  });
  const syncRoutes = createSyncRoutes({ sync });
  // where a site is kept: a folder of readable files (site.folder) or Google Drive (storage.md)
  const storeOf = async (site, drive = null) => (site.folder ? sync.store(site, createFilesStore({ dir: site.folder })) : createDriveStore({ drive: drive || (await makeDrive(site)), rootFolderId: site.root }));
  // the author interface and the builds read through one cache kept in the workspace: only what changed in Drive is read again
  const authorDrives = new Map();
  const authorDrive = (site) => {
    if (!authorDrives.has(site.name)) authorDrives.set(site.name, Promise.resolve(makeDrive(site)).then((drive) => createCachedDrive(drive, { store: createFileStore(path.join(settings.workspace, 'drive-cache', site.name)) })));
    return authorDrives.get(site.name);
  };
  const authorStore = async (site) => (site.folder ? storeOf(site) : storeOf(site, await authorDrive(site)));
  const themeSources = createThemeSources({ cacheDir: path.join(settings.workspace, 'theme-sources'), exec });
  const runner = createBuildRunner({
    exec,
    build,
    makeStore: authorStore,
    workspace,
    copyDir: (from, to) => fs.cp(from, to, { recursive: true }),
    writeFiles,
    makeTempDir: () => fs.mkdtemp(path.join(os.tmpdir(), 'seedpage-build-')),
    removeDir: (dir) => fs.rm(dir, { recursive: true, force: true }),
    deployToken: settings.deployToken,
    gitEnv: settings.gitEnv,
    codeVersion,
    themeLoaderFor: (site) => themeSources.loaderFor(site.themes),
  });
  // the preview shows a "building" screen from the moment a build is queued until it ends
  const tracker = createBuildTracker();
  const builds = createBuildQueue({
    run: (key, requests) => {
      const [name, target] = key.split('/');
      return runner.run(sites.find((s) => s.name === name), target, requests).then(
        (result) => {
          tracker.ended(name, result);
          return result;
        },
        (err) => {
          tracker.ended(name, { status: 'failed', error: { code: err.code || 'build_failed' } });
          throw err;
        }
      );
    },
  });
  const queue = {
    ...builds,
    enqueue: (key, request) => {
      const answer = builds.enqueue(key, request);
      if (!answer.joined) tracker.queued(key.split('/')[0]);
      return answer;
    },
  };
  const previewUrl = settings.previewUrl || 'http://{site}.localhost';
  const publishingNames = sites.filter(servedSite).map((site) => site.name);
  const authorRoutes = createAuthorRoutes({
    // the bridge by this Node's full path: an agent started from the desktop may not have it on its PATH
    agents: agents ? { access: agents, bridge: { command: process.execPath, script: path.join(__dirname, 'mcp-bridge.js'), home: path.dirname(settings.workspace) } } : null,
    makeStore: authorStore,
    onSignedOut: (site) => authorDrives.delete(site.name),
    loadThemeOf: (site) => themeSources.loaderFor(site.themes),
    render: async (site, address) => {
      const loadTheme = await themeSources.loaderFor(site.themes);
      const target = isFragmentAddress(address) ? { fragment: address.slice(FRAGMENT_PREFIX.length) } : { only: [address] };
      const out = await build({ store: await authorStore(site), ...target, annotate: true, images: { enabled: false }, applyBasePath: false, ...(loadTheme ? { loadTheme } : {}) });
      return out.files[0]?.content ?? null;
    },
    renderTemplate: async (site, name) => {
      const loadTheme = await themeSources.loaderFor(site.themes);
      const out = await build({ store: await authorStore(site), template: name, annotate: true, images: { enabled: false }, applyBasePath: false, ...(loadTheme ? { loadTheme } : {}) });
      return out.files[0]?.content ?? null;
    },
    files: authorFiles(),
    texts: authorTexts,
    // what an author changes shows in the preview too
    onChange: (site) => service.requestAsSystem({ site: site.name, target: 'preview', trigger: 'author' }).catch(onWatchError),
  });
  // agents read English, whatever SeedPage's own language
  const english = createTranslator({ catalogs: CATALOGS, locale: 'en' });
  const mcpRoutes = agents
    ? createMcpRoutes({
        access: agents,
        protocol: createMcpProtocol({
          tools: createMcpTools({ sites: () => sites.filter(servedSite), operations: authorRoutes.operations, t: english }),
          instructions: english('mcp.instructions'),
          errorText: (err) => errorText(english, err),
        }),
      })
    : null;
  // the console's chat works with the same tools as outside agents, in SeedPage's language
  const aiRoutes = ai
    ? createAiRoutes({
        chat: createChat({ providers: ai.providers, settings: ai.settings, store: ai.store, tools: createMcpTools({ sites: () => sites.filter(servedSite), operations: authorRoutes.operations, t }), t }),
        settings: ai.settings,
        providers: ai.providers,
      })
    : null;
  // publishing from the console: the same path as "Publish again" in the list of sites
  const publishRoutes = wizard
    ? createPublishRoutes({
        publish: (site, say, options) => wizard.actions.online(site.root, say, options),
        stateOf: (site) => wizard.actions.publishState(site.root),
        cloudflare: { connect: (token, account) => wizard.actions.cloudflareConnect(token, account), forget: () => wizard.actions.cloudflareForget() },
      })
    : null;
  // translating SeedPage: drafts in SeedPage home, a complete language into this copy's locales/
  const translations = createTranslationFiles({ draftsDir: path.join(path.dirname(settings.workspace), 'translations'), localesDir: LOCALES_DIR, catalogs: CATALOGS });
  const hubRoutes = createHubRoutes({ sites: () => sites.filter(servedSite), files: authorFiles(), texts: authorTexts, wizard, addSite, shutdown, translations });
  const previews = createPreviewRoutes({
    workspace,
    sites: publishingNames,
    previewUrl,
    buildStateOf: tracker.stateOf,
    t,
    author: async (name, request) => {
      const site = sites.find((s) => s.name === name);
      return (aiRoutes && (await aiRoutes.handle(name, request))) || (await syncRoutes.handle(site, request)) || (publishRoutes && (await publishRoutes.handle(site, request))) || authorRoutes.handle(site, request);
    },
    // the list of sites, where the author interface starts
    hub: (request) => hubRoutes.handle(request),
  });
  const service = createBuildService({ sites, queue, history });

  const server = http.createServer((req, res) => {
    answer(req, res).catch((err) => {
      onRequestError(err);
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
      res.end(res.headersSent ? undefined : JSON.stringify(refusal('failed')));
    });
  });
  async function answer(req, res) {
    const url = new URL(req.url, 'http://service');
    const body = req.method === 'POST' ? await readBody(req, url.pathname === UPLOAD_PATH || (wizard && url.pathname.startsWith(WIZARD_API)) ? MAX_UPLOAD_BODY : MAX_BODY) : '';
    // a starter's preview in the wizard, on its own address (b-<id>.localhost)
    if (wizard && WIZARD_BUILD.test(String(req.headers.host))) {
      const out = await wizard.routes.handle({ method: req.method, host: req.headers.host, path: url.pathname, headers: req.headers, body });
      res.writeHead(out.status, out.headers);
      res.end(out.body);
      return;
    }
    const agent = mcpRoutes && (await mcpRoutes.handle({ method: req.method, path: url.pathname, headers: req.headers, body }));
    if (agent) {
      res.writeHead(agent.status, agent.headers);
      res.end(agent.body);
      return;
    }
    const preview = await previews.handle({ method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: req.headers, body });
    if (preview && preview.stream) {
      res.writeHead(preview.status, preview.headers);
      await preview.stream((chunk) => res.write(chunk));
      res.end();
      return;
    }
    if (preview) {
      res.writeHead(preview.status, preview.headers);
      res.end(req.method === 'HEAD' || preview.body === null ? undefined : preview.body);
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(refusal('not_found')));
  }

  // A Drive change to a site rebuilds its preview, as if someone pressed Preview. Sites
  // read through the same identity share one change list; a person's
  // sign-in has its own, so those sites are watched one by one.
  // a folder site is not in Drive: no Drive change list tells of its edits
  const publishingSites = sites.filter((site) => servedSite(site) && !site.folder);
  const feeds = new Map();
  for (const site of publishingSites) {
    const key = feedKeyOf(site);
    feeds.set(key, [...(feeds.get(key) || []), site]);
  }
  const watches =
    settings.watchSeconds > 0
      ? [...feeds.values()].map((group) =>
          createDriveWatch({
            drive: { startChangeToken: async () => (await makeDrive(group[0])).startChangeToken(), listChanges: async (token) => (await makeDrive(group[0])).listChanges(token) },
            sitesOf: async () => {
              const maps = await Promise.all(group.map((site) => storeOf(site).then((store) => store.map()).catch(() => null)));
              return group.map((site, i) => ({ site, siteMap: maps[i] })).filter((entry) => entry.siteMap);
            },
            onChange: (site) => service.requestAsSystem({ site: site.name, target: 'preview', trigger: 'drive' }),
            onError: onWatchError,
            intervalMs: settings.watchSeconds * 1000,
          })
        )
      : [];

  return {
    server,
    service,
    // a restart may find previews older than the code or than Drive: check each one at
    // once (a quick incremental build; a full one only when something requires it)
    start: async () => {
      for (const name of publishingNames) await service.requestAsSystem({ site: name, target: 'preview', trigger: 'start' });
      for (const watch of watches) await watch.start();
      await sync.start();
    },
    close: () => {
      for (const watch of watches) watch.stop();
      sync.stop();
      const closed = new Promise((resolve) => server.close(resolve));
      // a browser's open connections would keep the port taken
      server.closeAllConnections();
      return closed;
    },
  };
}

async function main() {
  const { readServiceSettings, readEnvironment, readGoogleAccess } = require('./config');
  const { parseSites } = require('./sites-config');
  const { createSiteDrive, createHistoryStorage } = require('./google-clients');
  const { createFsHistory } = require('./history-fs');
  const { createGcsHistory } = require('./history-gcs');
  const { cliTranslator, describeError, slowDownNotice } = require('./cli');
  const t = cliTranslator({ env: readEnvironment() });
  try {
    const settings = readServiceSettings();
    const config = parseSites(JSON.parse(await fs.readFile(path.resolve(settings.sitesFile), 'utf8')));
    const google = readGoogleAccess();
    const onWait = slowDownNotice(t);
    const makeDrive = (site) => createSiteDrive({ ...google, root: site.root, keyFile: config.credentials, onWait });
    const feedKeyOf = google.access === 'service-account' ? () => 'builder' : (site) => site.root;
    const app = createServiceApp({
      settings,
      sites: config.sites,
      makeDrive,
      feedKeyOf,
      history:
        settings.history.backend === 'gcs'
          ? createGcsHistory({ storage: await createHistoryStorage(), bucket: settings.history.location })
          : createFsHistory({ dir: settings.history.location }),
      onWatchError: (err) => console.error(t('cli.service.watchFailed', { error: err.message })),
      onRequestError: (err) => console.error(t('cli.service.requestFailed', { error: err.stack || err.message })),
      t,
      codeVersion: await codeStamp(path.join(__dirname, '..'), ['src', 'themes', 'locales']),
    });
    app.server.listen(settings.port, () => console.log(t('cli.service.listening', { port: String(settings.port) })));
    await app.start();
    process.on('SIGTERM', () => app.close().then(() => process.exit(0)));
  } catch (err) {
    console.error(t('cli.service.failed', { error: describeError(err, t) }));
    process.exit(1);
  }
}

if (require.main === module) main();

module.exports = { createServiceApp };
