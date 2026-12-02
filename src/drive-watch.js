'use strict';

/**
 * Follows Drive's change list for the builder account and tells which sites
 * changed. Bursts (someone typing) are grouped: a site is reported once, a
 * short while after its last change. Timers are injected.
 */

function createDriveWatch({
  drive,
  sitesOf,
  onChange,
  onError = () => {},
  intervalMs = 3000,
  settleMs = 2000,
  every = (fn, ms) => setInterval(fn, ms),
  stop: stopEvery = (id) => clearInterval(id),
  after = (fn, ms) => setTimeout(fn, ms),
  cancel = (id) => clearTimeout(id),
}) {
  let token = null;
  let timer = null;
  let checking = false;
  const pending = new Map();

  const concerns = ({ siteMap }, change) =>
    Boolean(siteMap.byId?.[change.fileId]) || (change.parents || []).some((id) => (siteMap.folderIds || []).includes(id));

  const settle = (site) => {
    if (pending.has(site.name)) cancel(pending.get(site.name));
    pending.set(
      site.name,
      after(() => {
        pending.delete(site.name);
        return onChange(site);
      }, settleMs)
    );
  };

  async function check() {
    if (checking) return;
    checking = true;
    try {
      const { changes, next } = await drive.listChanges(token);
      token = next;
      if (changes.length === 0) return;
      for (const entry of await sitesOf()) {
        if (changes.some((change) => concerns(entry, change))) settle(entry.site);
      }
    } catch (err) {
      onError(err);
    } finally {
      checking = false;
    }
  }

  return {
    async start() {
      token = await drive.startChangeToken();
      timer = every(check, intervalMs);
    },
    stop() {
      if (timer !== null) stopEvery(timer);
      for (const id of pending.values()) cancel(id);
      pending.clear();
      timer = null;
    },
  };
}

module.exports = { createDriveWatch };
