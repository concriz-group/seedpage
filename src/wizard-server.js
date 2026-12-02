'use strict';

const { createDriveStore } = require('./drive-store');

/**
 * The setup wizard's server on 127.0.0.1, wired to Google, the starters and the
 * builds. `npm run wizard` and `npm start` both start it.
 *
 *   startWizard({ port, t, google, openUrl }) -> { url, port, close }; createWizard for the service's list of sites
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { desktopClient, googleFiles, createSiteDrive, checkSignIn } = require('./google-clients');
const { createGoogleSetup } = require('./google-setup');
const { createWizardActions } = require('./wizard-actions');
const { createWizardRoutes } = require('./wizard-routes');
const { createSiteRegistry } = require('./site-registry');
const { loadStarter, listStarters, starterThumb } = require('./starter-files');
const { starterImages } = require('./placeholder-image');
const { createFakeDrive } = require('./drive-client');
const { build } = require('./pipeline');
const { CATALOGS } = require('./locales');
const { createOnline, githubSession, githubOnce } = require('./online-setup');
const { cloudflareSession } = require('./cloudflare-session');
const { createCloudflare } = require('./cloudflare');
const { createSiteTrash } = require('./site-trash');
const { createFilesStore } = require('./files-store');
const { createGitSite, createLocalSite, moveToGitHub } = require('./git-site');
const { readFolder } = require('./files-site');
const { resolveTheme } = require('./theme-manifest');
const { loadTheme } = require('./themes');
const { keyValues } = require('./sheet-tabs');

const PAGE_DIR = path.join(__dirname, '..', 'wizard');
const PAGE_TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
// SeedPage's mark, the tab's icon: the author interface's own file
const LOGO = path.join(__dirname, '..', 'author', 'logo.svg');
const MAX_BODY = 4 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) return req.destroy(new Error('request too large'));
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function pageFiles() {
  const files = [...fs.readdirSync(PAGE_DIR).map((file) => path.join(PAGE_DIR, file)), LOGO];
  return Object.fromEntries(files.map((file) => [`/${path.basename(file)}`, { type: PAGE_TYPES[path.extname(file)] || 'text/plain', body: fs.readFileSync(file) }]));
}

function memo(fn) {
  const cache = new Map();
  return (pkg, size = {}) => {
    // the labels drawn on the placeholders are in the starter's language
    const id = `${pkg.manifest.name}:${pkg.manifest.language || ''}:${size.width || ''}`;
    if (!cache.has(id)) cache.set(id, fn(pkg, size));
    return cache.get(id);
  };
}

/** buildDriveSite(makeDrive, applyBasePath) -> (root) -> the files of a site in Drive, read through its store */
const buildDriveSite = (makeDrive, applyBasePath) => async (root) => (await build({ store: createDriveStore({ drive: await makeDrive(root), rootFolderId: root }), applyBasePath })).files;

/** buildFolderSite(applyBasePath) -> (dir) -> the files of a site kept in a folder */
const buildFolderSite = (applyBasePath) => async (dir) => (await build({ store: createFilesStore({ dir }), applyBasePath })).files;

/**
 * themePalettes(pkg) -> the color combinations of a starter's theme, each with the two colors
 * that show it: the one of its dark parts (bands, panels, footer) and its accent
 */
function themePalettes(pkg, load = loadTheme) {
  const name = keyValues(pkg.conf?.site?.site).theme;
  if (!name) return [];
  const theme = resolveTheme(name, load);
  return theme.palettes.map((p) => {
    const tokens = { ...theme.tokens, ...p.tokens };
    return { ...p, swatch: [tokens['color-dark'] || tokens['color-primary'], tokens['color-accent'] || tokens['color-primary']] };
  });
}

/**
 * createWizard({ port, host, t, google, openUrl, githubClient, previewOf, cloudflareApi }) -> { routes, actions, key, account, signIn }:
 * the wizard without a server of its own, for one that answers on `host` (the local service's
 * list of sites). t: the wizard's translator; google: readGoogleAccess(); openUrl: opens an
 * address in the browser; githubClient: the GitHub OAuth App's client id (readGitHubClient);
 * previewOf(root): a site's address in the local service, when one runs; cloudflareApi: Cloudflare's
 * API address (readCloudflareApi)
 */
function createWizard({ port, host, t, google, openUrl, githubClient = null, previewOf, cloudflareApi = undefined }) {
  const files = googleFiles(google.home);
  // read when someone signs in with Google, not to open the wizard
  const client = () => desktopClient(google.clientFile);
  const setupOf = (say) => createGoogleSetup({ client, files, openUrl, say });
  const buildFrom = (applyBasePath) => buildDriveSite((root) => createSiteDrive({ ...google, root }), applyBasePath);
  const session = githubSession({ clientId: githubClient, file: files.github, openUrl });
  // the live site under its address's path (github.io/<repo>/); the preview at the root of its own
  // the Cloudflare token kept beside the GitHub sign-in
  const cloudflare = cloudflareSession({ file: files.cloudflare, makeCloudflare: ({ token }) => createCloudflare({ token, api: cloudflareApi }) });
  const publish = createOnline({ files, setupOf, buildDrive: buildFrom(true), buildFolder: buildFolderSite(true), githubClient, openUrl, session, cloudflare });
  // a new site kept on GitHub, its folder in SeedPage home
  const github = githubClient
    ? {
        // private sources need a sign-in that may make private repositories: asked only then
        create: (args, say) => session(say, (gh, token) => createGitSite({ github: gh, token, sitesDir: path.join(google.home, 'sites'), say, ...args }), { scope: args.visibility === 'private' ? 'repo' : null }),
        move: (args, say) => session(say, (gh, token) => moveToGitHub({ github: gh, token, say, ...args }), { scope: args.visibility === 'private' ? 'repo' : null }),
      }
    : null;
  const local = { create: (args, say) => createLocalSite({ sitesDir: path.join(google.home, 'sites'), say, ...args }), read: readFolder };
  const registry = createSiteRegistry(files.sites);
  // deleting a site: kept a while to restore, then gone (site-trash.js)
  const trash = createSiteTrash({ home: google.home, registry, setupOf, githubOnce: ({ scope }) => githubOnce({ clientId: githubClient, openUrl, scope }) });
  const actions = createWizardActions({
    setup: setupOf,
    starters: { list: listStarters, load: loadStarter },
    imagesOf: memo(starterImages),
    buildStarter: async (site) => (await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }) })).files,
    buildDrive: buildFrom(false),
    registry,
    trash,
    locale: t('wizard.lang'),
    publish,
    previewOf,
    github,
    local,
    buildFolder: buildFolderSite(false),
    palettesOf: (pkg) => themePalettes(pkg),
    thumbOf: starterThumb,
    cloudflare,
  });
  // the deleted sites past their time are cleared when SeedPage starts
  actions.expire().catch(() => {});
  const texts = Object.fromEntries(Object.keys(CATALOGS.en.messages).filter((k) => k.startsWith('wizard.')).map((k) => [k, t(k)]));
  const key = crypto.randomBytes(24).toString('base64url');
  return { routes: createWizardRoutes({ actions, key, port, host, page: pageFiles(), texts }), actions, key, account: () => setupOf(() => {}).account(), signIn: () => checkSignIn(google) };
}

/** startWizard(...) -> { url, port, actions, close }: the wizard on a port of its own (`npm run wizard`) */
async function startWizard({ port = 0, ...options }) {
  const server = http.createServer();
  await new Promise((resolve) => server.listen(Number(port) || 0, '127.0.0.1', resolve));
  const bound = server.address().port;
  const { routes, actions, key } = createWizard({ ...options, port: bound });
  server.on('request', async (req, res) => {
    try {
      const url = new URL(req.url, 'http://wizard');
      const out = await routes.handle({ method: req.method, host: req.headers.host, path: url.pathname, headers: req.headers, body: req.method === 'POST' ? await readBody(req) : '' });
      res.writeHead(out.status, out.headers);
      res.end(out.body);
    } catch (err) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(err.message);
    }
  });
  // actions: to publish without the page
  return { url: `http://127.0.0.1:${bound}/?k=${key}`, port: bound, actions, close: () => new Promise((resolve) => server.close(resolve)) };
}

module.exports = { startWizard, createWizard, buildDriveSite, buildFolderSite, themePalettes };
