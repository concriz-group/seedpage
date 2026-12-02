'use strict';

/**
 * The setup wizard over HTTP, on the person's computer only. The page and its
 * API answer on 127.0.0.1:<port>; every API call carries the session key the
 * wizard opened with. Each build (a starter preview or a created site) is served
 * on its own origin, b-<id>.localhost:<port>, with the site at the root. Other
 * host names are refused, so another web page cannot reach the wizard through
 * DNS rebinding. Long steps run as jobs the page polls.
 */

const crypto = require('crypto');
const { previewFile, contentTypeOf } = require('./preview-file');
const { createJobs: jobsWith } = require('./jobs');

const JSON_TYPE = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const reply = (status, body) => ({ status, headers: JSON_TYPE, body: JSON.stringify(body) });
const ERROR_CODES = new Set(['unknown_starter', 'unknown_site', 'no_github_client', 'access_denied', 'expired_token', 'pages_failed', 'own_domain_path', 'pages_domain_refused', 'invalid_language', 'main_language', 'unknown_palette', 'bad_request', 'folder_taken', 'invalid_owner', 'github_owner', 'move_first', 'invalid_repo', 'repo_taken', 'same_repo', 'partial', 'not_local', 'convert_blocked', 'unknown_host', 'cloudflare_token_needed', 'cloudflare_token_invalid', 'cloudflare_permission', 'cloudflare_failed', 'cloudflare_project_gone', 'cloudflare_too_many_files', 'cloudflare_file_too_big']);

const sameKey = (given, key) => typeof given === 'string' && given.length === key.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(key));

function pageCsp(port) {
  return [
    "default-src 'self'",
    "img-src 'self' data: blob:",
    `frame-src http://*.localhost:${port}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; ');
}

/**
 * createWizardRoutes({ actions, key, port, page, texts, jobs, host })
 *   page: { '/path': { type, body } } (the wizard page files); texts: { key: text }
 *   host: the address it answers on (127.0.0.1:<port>; the list of sites' inside the service)
 *   -> { handle({ method, host, path, headers, body }) -> { status, headers, body } }
 */
const createJobs = () => jobsWith(ERROR_CODES);

function createWizardRoutes({ actions, key, port, page, texts, jobs = createJobs(), host = `127.0.0.1:${port}` }) {
  const wizardHost = host;
  const buildHost = new RegExp(`^b-([0-9a-f]+)\\.localhost:${port}$`);
  const buildUrl = (id) => `http://b-${id}.localhost:${port}/`;
  const withUrl = (result) => (result && typeof result === 'object' && result.build ? { ...result, url: buildUrl(result.build) } : result);

  const JOBS = {
    login: (req, say) => actions.login(say).then((email) => ({ email })),
    create: (req, say) => actions.create(req, say).then(withUrl),
    open: (req, say) => actions.open(req.root, say).then((out) => (out.url ? out : withUrl({ build: out }))),
    online: (req, say) => actions.online(req.root, say, { host: req.host || null }),
    move: (req, say) => actions.move(req.root, req, say),
    remove: (req, say) => actions.remove(req.root, req.mode, say),
    restore: (req, say) => actions.restore(req.root, say),
    purge: (req, say) => actions.purge(req.root, say),
  };

  function serveBuild(id, path) {
    const rel = previewFile(path, '');
    const content = rel === null ? null : actions.store.file(id, `/${rel}`);
    if (content === null) return { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'Not found' };
    return { status: 200, headers: { 'content-type': contentTypeOf(rel), 'cache-control': 'no-store' }, body: content };
  }

  async function api(method, path, body) {
    if (method === 'GET' && path === '/api/state') return reply(200, { ...actions.state(), cloudflare: actions.cloudflareState(), texts });
    if (method === 'GET' && path.startsWith('/api/jobs/')) {
      const job = jobs.get(path.slice('/api/jobs/'.length));
      return job ? reply(200, { ...job, result: withUrl(job.result) }) : reply(404, { error: 'not_found' });
    }
    if (method !== 'POST') return reply(404, { error: 'not_found' });
    let request;
    try {
      request = JSON.parse(body || '{}');
    } catch {
      return reply(400, { error: 'bad_request' });
    }
    if (path === '/api/preview') {
      try {
        return reply(200, { url: buildUrl(await actions.preview(request)) });
      } catch (err) {
        return reply(400, { error: ERROR_CODES.has(err.code) ? err.code : 'failed', message: err.message });
      }
    }
    // the Cloudflare token: pasted here once, checked, kept on this computer and never sent back
    if (path === '/api/cloudflare' || path === '/api/cloudflare/forget') {
      try {
        return reply(200, path === '/api/cloudflare' ? await actions.cloudflareConnect(request.token, request.account || null) : actions.cloudflareForget());
      } catch (err) {
        return reply(400, { error: ERROR_CODES.has(err.code) ? err.code : 'failed' });
      }
    }
    if (path === '/api/jobs' && JOBS[request.type]) return reply(202, { id: jobs.start((say) => JOBS[request.type](request, say)) });
    return reply(404, { error: 'not_found' });
  }

  return {
    async handle({ method, host, path, headers = {}, body = '' }) {
      const build = String(host).match(buildHost);
      if (build) return serveBuild(build[1], path);
      if (host !== wizardHost) return { status: 421, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'Misdirected request' };
      // the starters' pictures in the gallery: shipped with SeedPage, the same for everyone
      const thumb = method === 'GET' && path.match(/^\/thumbs\/([a-z0-9-]+)\/([a-z0-9-]+)\.webp$/);
      if (thumb) {
        const bytes = actions.thumb(thumb[1], thumb[2]);
        if (bytes) return { status: 200, headers: { 'content-type': 'image/webp', 'cache-control': 'max-age=3600', 'x-content-type-options': 'nosniff' }, body: bytes };
      }
      if (path.startsWith('/api/')) return sameKey(headers['x-wizard-key'], key) ? api(method, path, body) : reply(403, { error: 'forbidden' });
      const file = method === 'GET' ? page[path === '/' ? '/index.html' : path] : null;
      if (!file) return { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'Not found' };
      return { status: 200, headers: { 'content-type': file.type, 'cache-control': 'no-store', 'content-security-policy': pageCsp(port), 'x-content-type-options': 'nosniff' }, body: file.body };
    },
  };
}

module.exports = { createWizardRoutes, createJobs, pageCsp };
