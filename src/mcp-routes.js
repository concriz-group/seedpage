'use strict';

/**
 * SeedPage's MCP server over HTTP (Streamable HTTP, JSON answers): `POST /seedpage/mcp` on this
 * computer's own address, with the agents' key. A browser page cannot reach it: any Origin
 * is refused, and so is a host name other than this computer's (DNS rebinding).
 */

const { SERVICE_PATH } = require('./service-path');

const MCP_PATH = `${SERVICE_PATH}/mcp`;
const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]']);

const plain = (status, text = '') => ({ status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }, body: text });
const hostName = (host) => String(host || '').replace(/:\d+$/, '').toLowerCase();
const bearer = (headers) => String(headers.authorization || '').match(/^Bearer (\S+)$/)?.[1];

/** createMcpRoutes({ access, protocol }) -> { handle({ method, path, headers, body }) -> response or null } */
function createMcpRoutes({ access, protocol }) {
  return {
    async handle({ method, path, headers = {}, body = '' }) {
      if (path !== MCP_PATH) return null;
      if (headers.origin || !LOCAL.has(hostName(headers.host))) return plain(403, 'forbidden');
      if (!(await access.allows(bearer(headers)))) return plain(401, 'unauthorized');
      if (method !== 'POST') return { ...plain(405, 'method not allowed'), headers: { ...plain(405).headers, allow: 'POST' } };
      let message;
      try {
        message = JSON.parse(body);
      } catch {
        return { status: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify(protocol.parseError()) };
      }
      const answer = await protocol.handle(message);
      return answer ? { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(answer) } : plain(202);
    },
  };
}

module.exports = { createMcpRoutes, MCP_PATH };
