'use strict';

/**
 * One build lane per site and target. A build starts after a short settle
 * time, so presses arriving together share it; presses arriving while it runs
 * share one follow-up build, which reads Drive again.
 */

const crypto = require('crypto');

function createBuildQueue({
  run,
  schedule = (fn, ms) => setTimeout(fn, ms),
  clock = Date.now,
  ids = () => crypto.randomUUID(),
  settleMs = 1000,
  keepMs = 60 * 60 * 1000,
}) {
  const lanes = new Map();
  const jobs = new Map();

  const forgetOld = () => {
    for (const [id, job] of jobs) if (job.endedAt !== undefined && clock() - job.endedAt > keepMs) jobs.delete(id);
  };

  const finish = (lane, job, result) => {
    Object.assign(job, { status: result.status, result, endedAt: clock() });
    job.waiters.forEach((resolve) => resolve(view(job)));
    lane.running = null;
    if (lane.next) start(lane);
  };

  const start = (lane) => {
    const job = lane.next;
    schedule(() => {
      lane.next = null;
      lane.running = job;
      job.status = 'running';
      let running;
      try {
        running = Promise.resolve(run(job.key, job.requests));
      } catch (err) {
        running = Promise.reject(err);
      }
      running.then(
          (result) => finish(lane, job, result),
          (err) => finish(lane, job, { status: 'failed', error: { code: err.code || 'build_failed' } })
        );
    }, settleMs);
  };

  const view = (job) => ({ id: job.id, key: job.key, status: job.status, ...(job.result ? { result: job.result } : {}) });

  return {
    enqueue(key, request) {
      forgetOld();
      if (!lanes.has(key)) lanes.set(key, { running: null, next: null });
      const lane = lanes.get(key);
      if (lane.next) {
        lane.next.requests.push(request);
        return { id: lane.next.id, joined: true };
      }
      const job = { id: ids(), key, status: 'queued', requests: [request], waiters: [] };
      jobs.set(job.id, job);
      lane.next = job;
      if (!lane.running) start(lane);
      return { id: job.id, joined: false };
    },
    get(id) {
      forgetOld();
      const job = jobs.get(id);
      return job ? view(job) : null;
    },
    wait(id) {
      const job = jobs.get(id);
      if (!job) return Promise.resolve(null);
      if (job.endedAt !== undefined) return Promise.resolve(view(job));
      return new Promise((resolve) => job.waiters.push(resolve));
    },
  };
}

module.exports = { createBuildQueue };
