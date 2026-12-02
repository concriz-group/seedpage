'use strict';

/**
 * Folder sites kept as Git repositories, in step with GitHub (storage.md, Git): each change
 * the console makes is a commit; commits go out a few seconds after the last change, through
 * the outbox (outbox.js), so closing SeedPage or a slow GitHub loses nothing; others' changes
 * come in when SeedPage starts and every few minutes, and refresh the site's preview.
 *
 *   store(site, store)          the site's store, its writes each made a commit and sent later
 *   state(site)                 -> null (not a Git site, or one without GitHub's address) or { ahead, conflicts, busy, error, at }
 *   now(site)                   bring in and send everything now (the console's sync button, before publishing)
 *   conflicts(site) / resolve(site, file, at, side)   what both changed, and the version kept
 *   start() / stop()
 */

const fs = require('node:fs');
const path = require('node:path');

const PUSH_AFTER_MS = 5000;
const PULL_EVERY_MS = 5 * 60 * 1000;

/** A commit's message from the operation and the page it changed: "Insert /en/", "Site settings". */
function messageOf(op, args) {
  const words = op.replace(/([A-Z])/g, ' $1').toLowerCase();
  const address = typeof args[1] === 'string' ? ` ${args[1]}` : '';
  return `${words[0].toUpperCase()}${words.slice(1)}${address}`;
}

function createSiteSync({ sites, makeOutbox, repoOf, onPulled = () => {}, pushAfterMs = PUSH_AFTER_MS, pullEveryMs = PULL_EVERY_MS, every = setInterval, stopEvery = clearInterval }) {
  const isGit = (site) => Boolean(site?.folder && fs.existsSync(path.join(site.folder, '.git')));
  const gitSites = () => sites().filter(isGit);
  const repos = new Map();
  const repo = (site) => {
    if (!repos.has(site.name)) repos.set(site.name, repoOf(site));
    return repos.get(site.name);
  };
  const byName = (name) => sites().find((s) => s.name === name);
  let timer = null;

  async function run({ site: name, kind }) {
    const site = byName(name);
    if (!isGit(site)) return;
    const r = repo(site);
    if (kind === 'pull') {
      const before = await r.head();
      await r.pull();
      if ((await r.head()) !== before) onPulled(site);
    }
    await r.push();
  }
  // the outbox's file is made only once a Git site needs it
  let box = null;
  const outbox = () => box || (box = makeOutbox(run));

  const pullAll = () => Promise.all(gitSites().map((site) => outbox().send(site.name, 'pull')));

  return {
    store(site, store) {
      if (!isGit(site)) return store;
      return {
        ...store,
        writes: (options) =>
          Object.fromEntries(
            Object.entries(store.writes(options)).map(([op, work]) => [
              op,
              typeof work !== 'function'
                ? work
                : async (...args) => {
                    const out = await work(...args);
                    await repo(site).commit(messageOf(op, args));
                    await outbox().send(site.name, 'push', { delayMs: pushAfterMs });
                    return out;
                  },
            ])
          ),
      };
    },
    async state(site) {
      if (!isGit(site)) return null;
      const r = repo(site);
      // versions kept only on this computer: nothing to send, nothing to tell
      if (!(await r.hasRemote())) return null;
      return { ahead: await r.ahead(), conflicts: r.conflicts().length, ...outbox().state(site.name) };
    },
    async now(site) {
      if (!isGit(site)) return;
      await outbox().send(site.name, 'pull');
      await outbox().drain();
    },
    conflicts: (site) => (isGit(site) ? repo(site).conflicts() : []),
    async resolve(site, file, at, side) {
      await repo(site).resolve(file, at, side);
      onPulled(site);
      await outbox().send(site.name, 'push', { delayMs: pushAfterMs });
    },
    async start() {
      if (!gitSites().length) return;
      outbox().start();
      await pullAll();
      timer = every(() => pullAll().catch(() => {}), pullEveryMs);
    },
    stop() {
      if (timer) stopEvery(timer);
      timer = null;
      box?.stop();
    },
  };
}

module.exports = { createSiteSync, messageOf };
