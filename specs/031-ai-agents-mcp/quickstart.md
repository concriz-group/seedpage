# Quickstart: check AI agents through MCP

1. `npm test` — the MCP handler, tools, access and bridge are covered offline.
2. Start the CMS (`npm run cms`), open a site's console, **AI** → **Turn on**. The page
   shows the address, the key (hidden, Copy) and the text for each agent.
3. **Claude Code**: run the command shown (`claude mcp add …`), then in Claude Code `/mcp`
   lists `google-drive-cms` with its tools.
4. Ask: "In <site>, list the pages under /en/ and the components the Standard template
   allows." The agent calls `get_site` only.
5. Ask: "Create /en/test-agent/ with a title and a text component saying hello; show me
   the plan first." It proposes, waits, then calls `create_page` and `insert_component`.
   The console shows the page with its component; the preview shows it.
6. **New key** in the AI page; the agent's next call is refused (401) until it is given the
   new one. **Turn off**: the same.
7. Ask to delete `/en/test-agent/`: the agent asks first (the tool is destructive); the
   page is in Drive's trash afterwards.
8. **Claude Desktop**: paste the JSON shown into its configuration, restart it, and repeat
   step 4 (the bridge carries the calls).
