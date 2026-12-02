'use strict';

/**
 * The Model Context Protocol's messages (JSON-RPC 2.0) as SeedPage answers them: initialize,
 * ping, tools/list and tools/call over a table of tools. Only tools: SeedPage offers no
 * resources or prompts. Pure; the transport is mcp-routes.js.
 */

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const LATEST = VERSIONS[0];

const answer = (id, result) => ({ jsonrpc: '2.0', id, result });
const failure = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

/**
 * createMcpProtocol({ tools, instructions, errorText }) -> { handle(message), parseError() }
 *   tools: [{ name, description, inputSchema, annotations?, run(args) -> value }]; errorText(err) -> what a refusal says
 */
function createMcpProtocol({ tools, instructions, errorText }) {
  const byName = new Map(tools.map((t) => [t.name, t]));
  const listed = tools.map(({ run, ...shown }) => shown);

  async function callTool(id, params = {}) {
    const tool = byName.get(params.name);
    if (!tool) return failure(id, -32602, `Unknown tool: ${params.name}`);
    try {
      const value = await tool.run(params.arguments || {});
      return answer(id, { content: [{ type: 'text', text: JSON.stringify(value ?? {}, null, 2) }] });
    } catch (err) {
      return answer(id, { content: [{ type: 'text', text: errorText(err) }], isError: true });
    }
  }

  return {
    /** handle(message) -> the answer, or null for a notification */
    async handle(message) {
      if (!message || typeof message !== 'object' || Array.isArray(message) || typeof message.method !== 'string') return failure(message?.id ?? null, -32600, 'Invalid Request');
      const { id, method, params } = message;
      if (id === undefined) return null;
      if (method === 'initialize') {
        const asked = params?.protocolVersion;
        return answer(id, { protocolVersion: VERSIONS.includes(asked) ? asked : LATEST, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'seedpage', version: '1' }, instructions });
      }
      if (method === 'ping') return answer(id, {});
      if (method === 'tools/list') return answer(id, { tools: listed });
      if (method === 'tools/call') return callTool(id, params);
      return failure(id, -32601, `Method not found: ${method}`);
    },
    parseError: () => failure(null, -32700, 'Parse error'),
  };
}

module.exports = { createMcpProtocol, LATEST };
