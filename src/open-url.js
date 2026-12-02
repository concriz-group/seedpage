'use strict';

/** Opens an address in the person's browser. */

const { execFile } = require('child_process');

function browserCommand(url, platform = process.platform) {
  if (platform === 'darwin') return ['open', [url]];
  if (platform === 'win32') return ['cmd', ['/c', 'start', '""', url]];
  return ['xdg-open', [url]];
}

function openUrl(url, run = execFile) {
  const [cmd, args] = browserCommand(url);
  run(cmd, args, () => {});
}

module.exports = { openUrl, browserCommand };
