'use strict';

/** Whether a site has a build queued or running, and how its last build ended. */
function createBuildTracker() {
  const sites = new Map();
  const of = (site) => {
    if (!sites.has(site)) sites.set(site, { open: 0, last: null });
    return sites.get(site);
  };
  return {
    queued(site) {
      of(site).open += 1;
    },
    ended(site, result) {
      const entry = of(site);
      entry.open = Math.max(0, entry.open - 1);
      entry.last = { status: result.status, ...(result.error ? { error: result.error } : {}) };
    },
    stateOf(site) {
      const entry = sites.get(site);
      return { building: Boolean(entry && entry.open > 0), last: entry ? entry.last : null };
    },
  };
}

module.exports = { createBuildTracker };
