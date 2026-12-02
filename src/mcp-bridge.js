#!/usr/bin/env node
'use strict';

/**
 * SeedPage's MCP server for agents that start a command (Claude Desktop, or any agent
 * configured with one): each line the agent writes on stdin is posted to the running SeedPage
 * with the agents' key, each answer written back as a line. The port and the key are read
 * from SeedPage home at every message, so a new port or a new key needs no new configuration.
 *
 *   node src/mcp-bridge.js        (with SEEDPAGE_HOME as SeedPage's)
 */

const { MCP_PATH } = require('./mcp-routes');

/** createBridge({ access, fetch, write, t }) -> { line(text) }: one message from the agent relayed */
function createBridge({ access, fetch, write, t }) {
  const failure = (id, key) => write(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: t(key) } }));
  return {
    async line(text) {
      if (!text.trim()) return;
      let id = null;
      try {
        id = JSON.parse(text).id ?? null;
      } catch {
        id = null;
      }
      const [{ on, key }, port] = await Promise.all([access.state(), access.port()]);
      const notification = id === null && /"method"\s*:/.test(text);
      if (!port) return notification ? undefined : failure(id, 'mcp.bridge.notRunning');
      if (!on || !key) return notification ? undefined : failure(id, 'mcp.bridge.refused');
      let res;
      try {
        res = await fetch(`http://127.0.0.1:${port}${MCP_PATH}`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: text });
      } catch {
        return notification ? undefined : failure(id, 'mcp.bridge.notRunning');
      }
      if (res.status === 401 || res.status === 403) return notification ? undefined : failure(id, 'mcp.bridge.refused');
      const body = await res.text();
      if (body) write(body);
    },
  };
}

function main() {
  const path = require('path');
  const readline = require('readline');
  const { readGoogleAccess } = require('./config');
  const { createAgentAccess } = require('./agent-access');
  const { createTranslator } = require('./i18n');
  const { CATALOGS } = require('./locales');
  const bridge = createBridge({
    access: createAgentAccess({ dir: path.join(readGoogleAccess().home, 'workspace') }),
    fetch,
    write: (line) => process.stdout.write(`${line}\n`),
    t: createTranslator({ catalogs: CATALOGS, locale: 'en' }),
  });
  readline.createInterface({ input: process.stdin }).on('line', (text) => bridge.line(text).catch((err) => process.stderr.write(`${err.message}\n`)));
}

if (require.main === module) main();

module.exports = { createBridge };
