'use strict';

/**
 * The list of sites, where the author interface starts (`author.localhost`, behind its own
 * key; preview-routes.js lets the browser in and opens each site with that site's key): its
 * page, the interface's files and texts, and the sites as JSON.
 */

const { SERVICE_PATH } = require('./service-path');
const { placeOf, hostOf } = require('./site-registry');
const { isSignedOut } = require('./google-errors');
const { AUTHOR_TYPES: TYPES } = require('./author-files');

const ADD_ERRORS = new Set(['invalid_folder', 'no_access', 'not_a_site', 'no_repo']);

const json = (status, body) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body: JSON.stringify(body) });
const notFound = () => json(404, { error: 'not_found' });
// an answer the author interface reads as a refusal (api.js): its error code
const refused = (status, code) => json(status, { error: { code } });

/**
 * createHubRoutes({ sites, files, texts, wizard, addSite, shutdown })
 *   sites() -> [{ name, title?, root, folderUrl?, url? }]; files: the interface's files; texts(lang) -> its catalog
 *   wizard: { routes, key, account, signIn } of the setup wizard (wizard-server.js createWizard), which creates a site from
 *   a starter and signs in to Google (its `login` job); null without it
 *   addSite(text) -> { name }: puts an existing site in the list, by its Drive folder's link, its folder's path or its GitHub address (site-add.js addExisting); null without it
 *   shutdown(): stops SeedPage, once its answer is sent (the command that runs it in the browser); null without it
 *   translations: translation-files.js, SeedPage translated into a language (the page /translate); null without it
 */
// the wizard's own paths, answered by it (its calls also carry its key)
const WIZARD_PATH = /^\/(?:create|wizard\.(?:js|css)|api\/.*|thumbs\/[a-z0-9-]+\/[a-z0-9-]+\.webp|logo\.svg)$/;

function createHubRoutes({ sites, files, texts, wizard = null, addSite = null, shutdown = null, translations = null }) {
  const file = (name) => {
    const type = TYPES[name.slice(name.lastIndexOf('.'))];
    return type && name in files ? { status: 200, headers: { 'content-type': type, 'cache-control': 'no-store' }, body: files[name] } : notFound();
  };
  const listed = () =>
    sites().map((s) => ({
      name: s.name,
      root: s.root,
      title: s.title || s.name,
      open: `${SERVICE_PATH}/open?site=${encodeURIComponent(s.name)}`,
      // where the site is kept: Google Drive, GitHub, or a folder only on this computer
      storage: placeOf(s).storage,
      // on GitHub with private sources, the public repository of its published pages beside it
      ...(placeOf(s).sources?.private ? { private: true, pagesUrl: placeOf(s).pages ? `https://github.com/${placeOf(s).pages.owner}/${placeOf(s).pages.repo}` : null } : {}),
      folderUrl: s.folder ? s.folderUrl || null : s.folderUrl || `https://drive.google.com/drive/folders/${s.root}`,
      url: s.url || null,
      // where its pages are served: GitHub Pages or Cloudflare Pages
      host: hostOf(s),
    }));

  // signing in again, as the wizard's job: started only by the list's own page, then followed
  const asWizard = (method, path, headers, body = '') => wizard.routes.handle({ method, host: headers.host, path, headers: { 'x-wizard-key': wizard.key }, body });
  function login({ method, path, headers }) {
    if (method === 'POST' && path === `${SERVICE_PATH}/api/login`) {
      return headers.origin === `http://${headers.host}` ? asWizard('POST', '/api/jobs', headers, JSON.stringify({ type: 'login' })) : json(403, { error: 'forbidden' });
    }
    const job = path.match(/^\/seedpage\/api\/login\/([\w-]+)$/);
    return method === 'GET' && job ? asWizard('GET', `/api/jobs/${job[1]}`, headers) : notFound();
  }

  // a site out of the list, deleted (kept a while), brought back, deleted for good, or moved: the wizard's jobs, followed
  const SITE_JOBS = new Set(['remove', 'restore', 'purge', 'move']);
  const MOVE_FIELDS = ['to', 'visibility', 'owner', 'pagesRepo', 'sourcesRepo'];
  function siteJob({ method, path, headers, body }) {
    if (method === 'POST' && path === `${SERVICE_PATH}/api/site-jobs`) {
      if (headers.origin !== `http://${headers.host}`) return refused(403, 'forbidden');
      let ask;
      try {
        ask = JSON.parse(body || '{}');
      } catch {
        ask = {};
      }
      if (!SITE_JOBS.has(ask.type) || typeof ask.root !== 'string') return refused(400, 'bad_request');
      const fields = ask.type === 'move' ? Object.fromEntries(MOVE_FIELDS.filter((k) => k in ask).map((k) => [k, ask[k]])) : { mode: ask.mode };
      return asWizard('POST', '/api/jobs', headers, JSON.stringify({ type: ask.type, root: ask.root, ...fields }));
    }
    const job = path.match(/^\/seedpage\/api\/site-jobs\/([\w-]+)$/);
    return method === 'GET' && job ? asWizard('GET', `/api/jobs/${job[1]}`, headers) : notFound();
  }

  // a site already in Drive, added by its folder's link
  async function adding({ method, headers, body }) {
    if (method === 'GET') return json(200, {});
    if (method !== 'POST' || headers.origin !== `http://${headers.host}`) return refused(403, 'forbidden');
    try {
      return json(200, await addSite(JSON.parse(body || '{}').folder));
    } catch (err) {
      if (isSignedOut(err)) return refused(401, 'signed_out');
      return ADD_ERRORS.has(err.code) ? refused(400, err.code) : refused(500, 'failed');
    }
  }

  // who is signed in, and whether Google still takes it (asked when the list opens, not when a site fails)
  async function account() {
    if (!wizard) return { email: null, canSignIn: false, signedOut: false };
    const email = wizard.account()?.email || null;
    const signedOut = Boolean(email && wizard.signIn) && (await wizard.signIn()) === 'signed_out';
    return { email, canSignIn: true, signedOut };
  }

  // translating SeedPage: the rows read by anyone with the list's key, written only from the page itself
  const TRANSLATION = `${SERVICE_PATH}/api/translation`;
  async function translating({ method, path, query, headers, body }) {
    const answer = (work) => {
      try {
        return json(200, work());
      } catch (err) {
        if (!err.code) throw err;
        return json(400, { error: { code: err.code, ...(err.details || {}) } });
      }
    };
    if (method === 'GET' && path === TRANSLATION) return answer(() => (query.lang ? translations.view(query.lang) : translations.languages()));
    if (method === 'GET' && path === `${TRANSLATION}/file`) {
      const out = answer(() => translations.file(query.lang));
      if (out.status !== 200) return out;
      const { name, body: content } = JSON.parse(out.body);
      return { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' }, body: content };
    }
    if (method !== 'POST') return notFound();
    if (headers.origin !== `http://${headers.host}`) return refused(403, 'forbidden');
    let request;
    try {
      request = JSON.parse(body || '{}');
    } catch {
      return refused(400, 'bad_request');
    }
    if (path === TRANSLATION) return answer(() => translations.save(request.lang, request.values || {}));
    if (path === `${TRANSLATION}/install`) return answer(() => translations.install(request.lang));
    return notFound();
  }

  return {
    /** handle({ method, path, query }) -> response, or null when the path is not the list's */
    async handle({ method, path, query = {}, headers = {}, body = '' }) {
      if (wizard && WIZARD_PATH.test(path)) return wizard.routes.handle({ method, host: headers.host, path: path === '/create' ? '/' : path, headers, body });
      if (path === `${SERVICE_PATH}/api/create`) return wizard ? json(200, { url: `/create?k=${wizard.key}` }) : notFound();
      if (path === `${SERVICE_PATH}/api/account`) return json(200, await account());
      // SeedPage stopped from its own list, when whoever started it lets it (the command that runs it in the browser)
      if (path === `${SERVICE_PATH}/api/shutdown`) {
        if (method === 'GET') return json(200, { can: Boolean(shutdown) });
        if (!shutdown) return notFound();
        if (headers.origin !== `http://${headers.host}`) return refused(403, 'forbidden');
        shutdown();
        return json(200, {});
      }
      if (wizard && path.startsWith(`${SERVICE_PATH}/api/login`)) return login({ method, path, headers });
      if (wizard && path.startsWith(`${SERVICE_PATH}/api/site-jobs`)) return siteJob({ method, path, headers, body });
      if (wizard && method === 'GET' && path === `${SERVICE_PATH}/api/removed`) return json(200, wizard.actions.removed());
      if (translations && path.startsWith(TRANSLATION)) return translating({ method, path, query, headers, body });
      if (path === `${SERVICE_PATH}/api/add`) return addSite ? adding({ method, headers, body }) : notFound();
      if (method !== 'GET') return notFound();
      if (path === '/') return file('sites.html');
      if (path === '/translate' && translations) return file('translate.html');
      if (path === `${SERVICE_PATH}/api/sites`) return json(200, listed());
      // a site by its folder or Drive root (the wizard knows that, not the name the list gave it): its editor, or the list until it is there
      if (path === `${SERVICE_PATH}/edit`) {
        const site = listed().find((s) => s.root === query.root);
        return { status: 302, headers: { location: site ? site.open : '/' }, body: null };
      }
      if (path === `${SERVICE_PATH}/api/texts`) return json(200, texts(query.lang || 'en'));
      if (path.startsWith(`${SERVICE_PATH}/`)) return file(path.slice(SERVICE_PATH.length + 1));
      return null;
    },
  };
}

module.exports = { createHubRoutes };
