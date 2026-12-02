'use strict';

/**
 * Long work run in the background and polled: its steps as they happen, then its
 * result or its error (a known code with its details, or "failed").
 */

const crypto = require('crypto');

/** createJobs(codes) -> { start(work), get(id) }; a job is { status: running | done | failed, steps: [{ code, params }], result, error } */
function createJobs(codes = new Set()) {
  const jobs = new Map();
  return {
    start(work) {
      const id = crypto.randomBytes(6).toString('hex');
      const job = { status: 'running', steps: [], result: null, error: null };
      jobs.set(id, job);
      const say = (code, params = {}) => job.steps.push({ code, params });
      Promise.resolve()
        .then(() => work(say))
        .then(
          (result) => Object.assign(job, { status: 'done', result }),
          (err) => Object.assign(job, { status: 'failed', error: { ...(err.details || {}), code: codes.has(err.code) ? err.code : 'failed', message: err.message } })
        );
      return id;
    },
    get: (id) => jobs.get(id) || null,
  };
}

module.exports = { createJobs };
