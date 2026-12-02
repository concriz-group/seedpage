'use strict';

/** The build history as JSON lines, one file per site: for local runs and tests. */

const fs = require('fs/promises');
const path = require('path');
const { historyEntry } = require('./history-entry');

const SITE_RE = /^[a-z0-9][a-z0-9-]*$/;

function createFsHistory({ dir }) {
  const fileOf = (site) => {
    if (!SITE_RE.test(site || '')) throw new Error(`invalid site: ${site}`);
    return path.join(dir, `${site}.jsonl`);
  };
  return {
    async append(raw) {
      const file = fileOf(raw.site);
      await fs.mkdir(dir, { recursive: true });
      await fs.appendFile(file, `${JSON.stringify(historyEntry(raw))}\n`);
    },
    async latest(site, limit) {
      const file = fileOf(site);
      const text = await fs.readFile(file, 'utf8').catch((err) => {
        if (err.code === 'ENOENT') return '';
        throw err;
      });
      return text.split('\n').filter(Boolean).map((line) => JSON.parse(line)).reverse().slice(0, limit);
    },
  };
}

module.exports = { createFsHistory };
