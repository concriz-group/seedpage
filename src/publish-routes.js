'use strict';

/**
 * Publishing a site from the console (feature 033): /seedpage/api/publish on the author address.
 * GET -> { url, host, hosts, cloudflare } (url null before the first publish); POST { host? } -> the
 * steps as they happen, one JSON event per line, then { type: 'done', url, host, left? }. One publish
 * at a time per site. /seedpage/api/cloudflare: the Cloudflare token pasted (POST { token, account? })
 * or forgotten (POST …/forget); it is never sent back.
 */

const { SERVICE_PATH } = require('./service-path');
const { streamed } = require('./stream-answer');

const PATH = `${SERVICE_PATH}/api/publish`;
const CLOUDFLARE = `${SERVICE_PATH}/api/cloudflare`;

const json = (status, body) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body: JSON.stringify(body) });
const failure = (status, code) => json(status, { error: { code } });

// GitHub's refusals carry only an HTTP status: a sign-in it no longer accepts is asked again next time
const codeOf = (err) => err.code || (err.status === 401 ? 'github_signed_out' : err.status ? 'github_failed' : 'failed');

const parsed = (body) => {
  try {
    return JSON.parse(body || '{}');
  } catch {
    return null;
  }
};

/**
 * createPublishRoutes({ publish, stateOf, cloudflare, log }) -> { handle(site, { method, path, headers, body }) -> response or null }
 *   publish(site, say(code, params), { host }) -> { url, host, left? }: builds the site and puts it online
 *   stateOf(site) -> { url, host, hosts, cloudflare }: where it is published, fresh from the list of sites
 *   cloudflare: { connect(token, account), forget() } the kept Cloudflare token, null where not offered
 *   log(err): where a failure with no known cause is written, so it can be found later
 */
function createPublishRoutes({ publish, stateOf = (site) => ({ url: site.url || null }), cloudflare = null, log = (err) => console.error(err) }) {
  const underway = new Set();

  async function token(path, request) {
    if (!cloudflare) return failure(404, 'not_found');
    try {
      return json(200, path === CLOUDFLARE ? await cloudflare.connect(request.token, request.account || null) : cloudflare.forget());
    } catch (err) {
      return failure(400, err.code || 'failed');
    }
  }

  return {
    async handle(site, { method, path, headers, body }) {
      if (path !== PATH && path !== CLOUDFLARE && path !== `${CLOUDFLARE}/forget`) return null;
      if (!site) return failure(404, 'unknown_site');
      if (method === 'GET' && path === PATH) return json(200, stateOf(site));
      if (method !== 'POST') return failure(405, 'bad_request');
      // the same rule as the console's other writes: only its own page may change things
      if (headers.origin !== `http://${headers.host}`) return failure(403, 'forbidden');
      const request = parsed(body);
      if (!request) return failure(400, 'bad_request');
      if (path !== PATH) return token(path, request);
      if (underway.has(site.root)) return failure(409, 'busy');
      underway.add(site.root);
      return streamed(async (emit) => {
        try {
          const out = await publish(site, (code, params = {}) => emit({ type: 'step', code, params }), { host: request.host || null });
          emit({ type: 'done', url: out.url, ...(out.host ? { host: out.host } : {}), ...(out.left ? { left: out.left } : {}) });
        } catch (err) {
          const code = codeOf(err);
          if (code === 'failed') log(err);
          throw Object.assign(err, { code });
        } finally {
          underway.delete(site.root);
        }
      });
    },
  };
}

module.exports = { createPublishRoutes };
