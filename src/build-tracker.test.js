'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createBuildTracker } = require('./build-tracker');

test('build tracker: a site is building from the moment a build is queued until the last one ends', () => {
  const tracker = createBuildTracker();
  assert.deepStrictEqual(tracker.stateOf('senda'), { building: false, last: null });
  tracker.queued('senda');
  tracker.queued('senda');
  assert.strictEqual(tracker.stateOf('senda').building, true);
  tracker.ended('senda', { status: 'published' });
  assert.strictEqual(tracker.stateOf('senda').building, true, 'another build is still waiting');
  tracker.ended('senda', { status: 'failed', error: { code: 'build_failed' } });
  assert.deepStrictEqual(tracker.stateOf('senda'), { building: false, last: { status: 'failed', error: { code: 'build_failed' } } });
  assert.strictEqual(tracker.stateOf('loja').building, false);
});
