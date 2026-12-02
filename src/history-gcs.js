'use strict';

/**
 * The build history in a storage bucket, one object per entry. Names start
 * with an inverted timestamp, so a prefix listing returns the newest first.
 */

const crypto = require('crypto');
const { historyEntry } = require('./history-entry');

const SITE_RE = /^[a-z0-9][a-z0-9-]*$/;
const MAX_TIME = 9999999999999;

function createGcsHistory({ storage, bucket, clock = Date.now, ids = () => crypto.randomUUID() }) {
  const prefixOf = (site) => {
    if (!SITE_RE.test(site || '')) throw new Error(`invalid site: ${site}`);
    return `history/${site}/`;
  };
  return {
    async append(raw) {
      const name = `${prefixOf(raw.site)}${String(MAX_TIME - clock()).padStart(13, '0')}-${raw.id || ids()}.json`;
      await storage.objects.insert({ bucket, name, media: { mimeType: 'application/json', body: JSON.stringify(historyEntry(raw)) } });
    },
    async latest(site, limit) {
      const { data } = await storage.objects.list({ bucket, prefix: prefixOf(site), maxResults: limit });
      const entries = [];
      for (const item of data.items || []) entries.push((await storage.objects.get({ bucket, object: item.name, alt: 'media' })).data);
      return entries;
    },
  };
}

module.exports = { createGcsHistory };
