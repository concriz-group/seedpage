'use strict';

/**
 * The local service settings file (`~/seedpage-local/serve.env`): NAME=value lines,
 * `~` expanded. It holds no secret; the deploy token comes from `gh` at start.
 */

function parseEnvFile(text, { home }) {
  const out = {};
  for (const line of String(text).split('\n')) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    out[match[1]] = match[2].replace(/^"(.*)"$/, '$1').replace(/^~(?=\/|$)/, home);
  }
  return out;
}

const LOCAL_DEFAULTS = `# Settings of the local build service (npm run serve:local). No secrets here:
# the GitHub token is read from \`gh auth token\` when the service starts.
PORT=8787
SEEDPAGE_SITES_FILE=~/seedpage-local/sites.json
SEEDPAGE_HISTORY_LOCATION=~/seedpage-local/history
SEEDPAGE_WORKSPACE=~/seedpage-local/workspace
`;

module.exports = { parseEnvFile, LOCAL_DEFAULTS };
