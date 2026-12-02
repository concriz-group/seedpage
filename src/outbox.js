'use strict';

/**
 * Work for another service that must not be lost (a site's commits pushed to GitHub, others'
 * changes pulled): kept in a SQLite file in SeedPage home by liteque, so it survives closing
 * SeedPage, done one at a time, the same work asked again while it waits merged into one,
 * and waiting longer each time the service is out of reach or limits requests.
 *
 *   send(site, kind, { delayMs })   queue `kind` for a site ('push', 'pull'); merged with the same waiting work
 *   state(site)                     -> { busy, error, at }: running now, the last failure's code, the last success
 *   start() / stop()                work in the background
 *   drain()                         do what can be done now, then return (tests, before publishing)
 *
 * run({ site, kind }) does the work and is safe to repeat: it brings the site to where it should
 * be, so merged or repeated sends do no harm. A failure marked transient (out of reach, rate
 * limited, server error) is tried again later; any other is kept as the site's error.
 */

const fs = require('node:fs');
const path = require('node:path');
const { buildDBClient, Runner, SqliteQueue, RetryAfterError } = require('liteque');

const QUEUE = 'sync';
const TRANSIENT_STATUS = [408, 429, 500, 502, 503, 504];
const TRANSIENT_CODES = ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'EAI_AGAIN', 'EPIPE'];
const FIRST_WAIT_MS = 2000;
const LONGEST_WAIT_MS = 5 * 60 * 1000;
const POLL_MS = 500;
const TIMEOUT_SECS = 300;

const isTransient = (err) => Boolean(err && (err.transient || TRANSIENT_STATUS.includes(err.status) || TRANSIENT_CODES.includes(err.code)));

/** The wait before the next try: twice the last one, up to five minutes; what the service asked for when it said. */
const backoff = (tries, err) => err?.retryAfterMs || Math.min(FIRST_WAIT_MS * 2 ** tries, LONGEST_WAIT_MS);

function createOutbox({ file, run, wait = backoff, now = Date.now }) {
  // SeedPage home may not have its workspace yet
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const queue = new SqliteQueue(QUEUE, buildDBClient(file, { runMigrations: true }), { defaultJobArgs: { numRetries: 0 }, keepFailedJobs: false });
  const states = new Map();
  const tries = new Map();
  const again = new Set();
  let running = null;
  let worker = null;

  const keyOf = ({ site, kind }) => `${kind}:${site}`;
  const stateOf = (site) => {
    if (!states.has(site)) states.set(site, { busy: false, error: null, at: null });
    return states.get(site);
  };

  async function send(site, kind, { delayMs = 0 } = {}) {
    const job = { site, kind };
    const queued = await queue.enqueue(job, { idempotencyKey: keyOf(job), delayMs });
    // asked while the same work runs, which may be past what changed: it runs once more (the job
    // still holds its key until it ends, so the queue cannot take it)
    if (!queued && running === keyOf(job)) again.add(running);
  }

  const funcs = {
    async run({ data }) {
      const key = keyOf(data);
      running = key;
      stateOf(data.site).busy = true;
      try {
        do await run(data);
        while (again.delete(key));
      } catch (err) {
        if (!isTransient(err)) throw err;
        const n = tries.get(key) || 0;
        tries.set(key, n + 1);
        stateOf(data.site).error = err.code || String(err.status || 'unreachable');
        throw new RetryAfterError(wait(n, err));
      } finally {
        running = null;
        stateOf(data.site).busy = false;
      }
    },
    async onComplete({ data }) {
      const key = keyOf(data);
      tries.delete(key);
      Object.assign(stateOf(data.site), { error: null, at: now() });
    },
    async onError({ data, error }) {
      if (!data) return;
      again.delete(keyOf(data));
      stateOf(data.site).error = error.code || 'failed';
    },
  };
  const runner = () => new Runner(queue, funcs, { concurrency: 1, pollIntervalMs: POLL_MS, timeoutSecs: TIMEOUT_SECS });

  return {
    send,
    state: (site) => ({ ...stateOf(site) }),
    start() {
      if (worker) return;
      worker = runner();
      worker.run();
    },
    stop() {
      worker?.stop();
      worker = null;
    },
    drain: () => runner().runUntilEmpty(),
  };
}

module.exports = { createOutbox, isTransient, backoff };
