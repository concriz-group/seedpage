'use strict';

/** The audit record of a build request: an allow-list, so secrets cannot leak in. */

const FIELDS = ['id', 'site', 'target', 'path', 'requestedAt', 'status', 'reason', 'durationMs', 'pages', 'commit'];

function historyEntry(raw) {
  const entry = {};
  for (const field of FIELDS) if (raw[field] !== undefined) entry[field] = raw[field];
  if (raw.requester) {
    const { email = null, kind, trigger } = raw.requester;
    entry.requester = trigger ? { email, kind, trigger } : { email, kind };
  }
  if (raw.warnings !== undefined) entry.warnings = Array.isArray(raw.warnings) ? raw.warnings.length : raw.warnings;
  if (raw.error) entry.error = { code: raw.error.code };
  if (raw.release) entry.release = { id: raw.release.id, builtAt: raw.release.builtAt, requester: raw.release.requester ?? null };
  return entry;
}

module.exports = { historyEntry };
