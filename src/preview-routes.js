'use strict';

/**
 * Serves each site on two addresses built from the preview URL setting
 * (`http://{site}.localhost:8787` by default; service-path.js): its preview, the site at the
 * root as on its own domain, and the author interface at `author.{site}`. Two origins keep
 * the site's scripts away from the interface, which changes Drive.
 *
 * `/seedpage/enter?key=…&to=…` checks the site's key and sets a cookie for that address only;
 * every other path needs it. The preview says noindex; the author address serves the
 * interface (author-routes.js) and, for its canvas, the preview's files but no page.
 */

const { previewFile, contentTypeOf } = require('./preview-file');
const { escapeHtml } = require('./html');
const { SERVICE_PATH, AUTHOR_LABEL, HUB_SITE, authorEntryUrl, hubEntryUrl, previewEntryUrl } = require('./service-path');

const COOKIE = 'seedpage_preview';
const LABEL_RE = /^[a-z0-9][a-z0-9-]*$/;

const cookieOf = (headers) =>
  String(headers.cookie || '')
    .split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === COOKIE)?.[1] || null;

const notFound = () => ({ status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'Not found' });

// only a path on this address: `//host` would leave it
const safeTarget = (to) => (typeof to === 'string' && to.startsWith('/') && !to.startsWith('//') ? to : '/');

// Shown instead of a page while the site builds, so an old page never passes for the new
// one. It asks for the build status every second and reloads the page when it ends.
function buildingScreen(t) {
  const text = (key) => escapeHtml(t(key));
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text('preview.building')}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;color:#202020}
.spinner{width:32px;height:32px;border:3px solid #ddd;border-top-color:#1a73e8;border-radius:50%;margin:0 auto 16px;animation:spin 1s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.spinner{animation:none}}main{text-align:center;max-width:32rem;padding:1rem}</style></head>
<body><main><div class="spinner" aria-hidden="true"></div><p id="state" role="status">${text('preview.building')}</p>
<p id="failed" hidden><span id="why"></span> <button type="button" id="previous">${text('preview.showPrevious')}</button></p></main>
<script>
(function () {
  var poll = setInterval(function () {
    fetch('/seedpage/status', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      if (s.building) return;
      clearInterval(poll);
      if (!s.last || s.last.status !== 'failed') return location.reload();
      document.getElementById('state').hidden = true;
      document.getElementById('why').textContent = s.message;
      document.getElementById('failed').hidden = false;
    }).catch(function () {});
  }, 1000);
  document.getElementById('previous').onclick = function () { location.reload(); };
})();
</script></body></html>`;
}

// the preview's files on the author address: style, images and scripts for the canvas,
// never run as a page there (an SVG opened alone, say)
const CANVAS_FILE_POLICY = "default-src 'none'; style-src 'self'; img-src 'self' data:; sandbox";
// no other address may frame the author interface
const AUTHOR_POLICY = "frame-ancestors 'self'";
// the interface's addresses from before it had its own
const OLD_AUTHOR = /^(?:\/\.cms\/author|\/\.cms|\/author)(?=\/|$)/;

function createPreviewRoutes({ workspace, sites, previewUrl, buildStateOf = () => ({ building: false, last: null }), t = (key) => key, author = null, hub = null }) {
  const suffix = new URL(previewUrl.replace('{site}', 'x')).host.slice(1);
  const authorPrefix = `${AUTHOR_LABEL}.`;
  // the site and which of its addresses a host is, or null
  const addressOf = (host = '') => {
    const name = String(host).toLowerCase();
    if (!name.endsWith(suffix)) return null;
    const label = name.slice(0, -suffix.length);
    if (label === AUTHOR_LABEL) return hub ? { site: HUB_SITE, role: 'hub' } : null;
    const role = label.startsWith(authorPrefix) ? 'author' : 'preview';
    const site = role === 'author' ? label.slice(authorPrefix.length) : label;
    return LABEL_RE.test(site) && sites.includes(site) ? { site, role } : null;
  };

  // the list of sites: its own page, and a site opened with that site's key
  async function hubAddress(request) {
    if (request.path === `${SERVICE_PATH}/open`) {
      const site = request.query.site;
      if (!sites.includes(site)) return notFound();
      return { status: 302, headers: { location: authorEntryUrl(previewUrl, site, await workspace.forSite(site).key()) }, body: null };
    }
    const out = await hub(request);
    return out ? { ...out, headers: { 'content-security-policy': AUTHOR_POLICY, ...out.headers } } : notFound();
  }

  async function authorAddress(site, files, request) {
    // back to the list of sites, let in with its key
    if (hub && request.path === `${SERVICE_PATH}/sites`) return { status: 302, headers: { location: hubEntryUrl(previewUrl, await workspace.forSite(HUB_SITE).key(), request.query.signed_out ? '/?signed_out=1' : '/') }, body: null };
    // a page of the site as it is built, on the preview address, in a tab of its own
    if (request.path === `${SERVICE_PATH}/preview`) return { status: 302, headers: { location: previewEntryUrl(previewUrl, site, await workspace.forSite(site).key(), safeTarget(request.query.to)) }, body: null };
    const authored = author && (await author(site, request));
    if (authored) return { ...authored, headers: { 'content-security-policy': AUTHOR_POLICY, ...authored.headers } };
    const rel = request.method === 'GET' || request.method === 'HEAD' ? previewFile(request.path, '') : null;
    const content = rel && !rel.endsWith('.html') && (await files.readPreviewFile(rel));
    if (!content) return notFound();
    return { status: 200, headers: { 'content-type': contentTypeOf(rel), 'cache-control': 'no-store', 'content-security-policy': CANVAS_FILE_POLICY }, body: content };
  }

  async function previewAddress(site, files, key, { method, path, query }) {
    const build = buildStateOf(site);
    if (path === `${SERVICE_PATH}/status`) {
      const message = build.last?.status === 'failed' ? t(`service.error.${build.last.error?.code || 'build_failed'}`) : null;
      return {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
        body: JSON.stringify({ ...build, ...(message ? { message } : {}) }),
      };
    }
    if (method !== 'GET' && method !== 'HEAD') return notFound();

    const rel = previewFile(path, '');
    const isPage = !rel || rel.endsWith('.html');
    const content = rel && (await files.readPreviewFile(rel));
    // an editor's old address, when no page of the site is there now, opens on the author address
    if (!content && OLD_AUTHOR.test(path)) {
      const search = new URLSearchParams(query).toString();
      const to = `${path.replace(OLD_AUTHOR, '') || '/'}${search ? `?${search}` : ''}`;
      return { status: 302, headers: { location: authorEntryUrl(previewUrl, site, key, to) }, body: null };
    }
    if (isPage && build.building) {
      return { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }, body: buildingScreen(t) };
    }
    if (!content) return notFound();
    return { status: 200, headers: { 'content-type': contentTypeOf(rel), 'cache-control': 'no-store' }, body: content };
  }

  return {
    /** handle({ method, path, query, headers, body }) -> response, or null when the request is not for a site's address */
    async handle(request) {
      const { method, path, query = {}, headers = {} } = request;
      const at = addressOf(headers.host);
      if (!at) return null;
      const files = workspace.forSite(at.site);
      const key = await files.key();

      if (path === `${SERVICE_PATH}/enter` && method === 'GET') {
        if (query.key !== key) return notFound();
        return {
          status: 302,
          headers: { location: safeTarget(query.to), 'set-cookie': `${COOKIE}=${key}; HttpOnly; SameSite=Lax; Path=/` },
          body: null,
        };
      }
      if (cookieOf(headers) !== key) return notFound();
      if (at.role === 'hub') return hubAddress({ ...request, query });
      return at.role === 'author' ? authorAddress(at.site, files, { ...request, query }) : previewAddress(at.site, files, key, { method, path, query });
    },
  };
}

module.exports = { createPreviewRoutes };
