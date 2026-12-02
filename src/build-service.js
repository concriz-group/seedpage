'use strict';

/**
 * The build service core: a build asked by SeedPage itself (on start, a Drive change, an
 * author's change) is queued, and recorded in the history when it ends. Queue and history
 * are injected.
 */

const { ServiceError } = require('./service-error');
const { servedSite } = require('./sites-config');

function createBuildService({ sites, queue, history, clock = () => new Date() }) {
  const siteFor = (name, target) => {
    const site = sites.find((s) => s.name === name);
    return site && servedSite(site) && (target === 'preview' || site.targets?.[target]) ? site : null;
  };

  return {
    /** requestAsSystem({ site, target, trigger }) -> { id, status, joined } */
    async requestAsSystem({ site: name, target, trigger }) {
      if (!siteFor(name, target)) throw new ServiceError('unknown_site');
      const request = { requester: { email: null, kind: 'system', trigger }, path: null, requestedAt: clock().toISOString() };
      const { id, joined } = queue.enqueue(`${name}/${target}`, request);
      queue.wait(id).then((job) => {
        const { status, pages, warnings, commit, error, release } = job.result;
        return history.append({ site: name, target, ...request, id, status, durationMs: clock() - Date.parse(request.requestedAt), pages, warnings, commit, error, release });
      });
      return { id, status: queue.get(id).status, joined };
    },
  };
}

module.exports = { createBuildService };
