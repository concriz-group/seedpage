'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createJobs } = require('./jobs');

const settle = () => new Promise((resolve) => setImmediate(resolve));

test('createJobs: steps as they happen, the result, or a known error with its details', async () => {
  const jobs = createJobs(new Set(['known']));
  const done = jobs.start(async (say) => (say('one', { n: 1 }), say('two'), 'ok'));
  assert.strictEqual(jobs.get(done).status, 'running');
  await settle();
  assert.deepStrictEqual(jobs.get(done), { status: 'done', steps: [{ code: 'one', params: { n: 1 } }, { code: 'two', params: {} }], result: 'ok', error: null });
  const known = jobs.start(async () => { throw Object.assign(new Error('why'), { code: 'known', details: { root: 'R' } }); });
  const other = jobs.start(async () => { throw Object.assign(new Error('boom'), { code: 'weird' }); });
  await settle();
  assert.deepStrictEqual([jobs.get(known).error, jobs.get(other).error], [{ root: 'R', code: 'known', message: 'why' }, { code: 'failed', message: 'boom' }]);
  assert.strictEqual(jobs.get('nope'), null);
  assert.strictEqual(createJobs().get('x'), null);
});
