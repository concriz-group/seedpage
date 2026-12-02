'use strict';

/**
 * A Git site's sync from the console (site-sync.js), on the author address:
 *   GET  /seedpage/api/sync            -> { state } (null: not a Git site), state as site-sync's
 *   POST /seedpage/api/sync            bring in and send everything now -> { state }
 *   GET  /seedpage/api/sync/conflicts  -> { conflicts: [{ file, at, ours, theirs }] }
 *   POST /seedpage/api/sync/resolve    { file, at, side: 'ours' | 'theirs' } -> { state }
 */

const { SERVICE_PATH } = require('./service-path');

const PATH = `${SERVICE_PATH}/api/sync`;
const SIDES = ['ours', 'theirs'];

const json = (status, body) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body: JSON.stringify(body) });
const failure = (status, code) => json(status, { error: { code } });

function parse(body) {
  try {
    return JSON.parse(body || '{}');
  } catch {
    return null;
  }
}

function createSyncRoutes({ sync }) {
  return {
    async handle(site, { method, path, headers, body }) {
      if (path !== PATH && !path.startsWith(`${PATH}/`)) return null;
      if (!site) return failure(404, 'unknown_site');
      if (method === 'GET' && path === PATH) return json(200, { state: await sync.state(site) });
      if (method === 'GET' && path === `${PATH}/conflicts`) return json(200, { conflicts: sync.conflicts(site) });
      if (method !== 'POST') return failure(405, 'bad_request');
      // the same rule as the console's other writes: only its own page may change things
      if (headers.origin !== `http://${headers.host}`) return failure(403, 'forbidden');
      if (!(await sync.state(site))) return failure(409, 'not_git');
      if (path === PATH) {
        await sync.now(site);
        return json(200, { state: await sync.state(site) });
      }
      const ask = parse(body);
      if (path !== `${PATH}/resolve` || !ask || typeof ask.file !== 'string' || !Array.isArray(ask.at) || !SIDES.includes(ask.side)) return failure(400, 'bad_request');
      await sync.resolve(site, ask.file, ask.at, ask.side);
      return json(200, { state: await sync.state(site) });
    },
  };
}

module.exports = { createSyncRoutes };
