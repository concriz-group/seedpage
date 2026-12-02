'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { createBuildQueue } = require('./build-queue');

function harness() {
  const timers = [];
  const runs = [];
  let now = 0;
  let n = 0;
  const queue = createBuildQueue({
    run: (key, requests) =>
      new Promise((resolve, reject) => runs.push({ key, requests, resolve, reject })),
    schedule: (fn) => timers.push(fn),
    clock: () => now,
    ids: () => `b${++n}`,
    settleMs: 1000,
    keepMs: 3600000,
  });
  const fire = () => timers.splice(0).forEach((fn) => fn());
  const flush = () => new Promise((r) => setImmediate(r));
  return { queue, runs, fire, flush, advance: (ms) => (now += ms) };
}

test('presses during the settle time share one build', async () => {
  const { queue, runs, fire, flush } = harness();
  const a = queue.enqueue('senda/live', { by: 'ana' });
  const b = queue.enqueue('senda/live', { by: 'ben' });
  assert.deepStrictEqual([a, b], [{ id: 'b1', joined: false }, { id: 'b1', joined: true }]);
  assert.strictEqual(queue.get('b1').status, 'queued');
  fire();
  assert.strictEqual(runs.length, 1);
  assert.deepStrictEqual(runs[0].requests.map((r) => r.by), ['ana', 'ben']);
  assert.strictEqual(queue.get('b1').status, 'running');
  runs[0].resolve({ status: 'published', pages: 2 });
  await flush();
  assert.deepStrictEqual(queue.get('b1'), { id: 'b1', key: 'senda/live', status: 'published', result: { status: 'published', pages: 2 } });
});

test('presses while a build runs wait for one follow-up build', async () => {
  const { queue, runs, fire, flush } = harness();
  queue.enqueue('senda/live', { by: 'ana' });
  fire();
  const c = queue.enqueue('senda/live', { by: 'carl' });
  const d = queue.enqueue('senda/live', { by: 'dora' });
  assert.deepStrictEqual([c, d], [{ id: 'b2', joined: false }, { id: 'b2', joined: true }]);
  fire();
  assert.strictEqual(runs.length, 1, 'the follow-up does not start while the first runs');
  runs[0].resolve({ status: 'published' });
  await flush();
  fire();
  assert.strictEqual(runs.length, 2);
  assert.deepStrictEqual(runs[1].requests.map((r) => r.by), ['carl', 'dora']);
});

test('lanes are independent per site and target', () => {
  const { queue, runs, fire } = harness();
  queue.enqueue('senda/live', {});
  queue.enqueue('senda/preview', {});
  queue.enqueue('loja/live', {});
  fire();
  assert.deepStrictEqual(runs.map((r) => r.key), ['senda/live', 'senda/preview', 'loja/live']);
});

test('a failed run is reported with its code and frees the lane', async () => {
  const { queue, runs, fire, flush } = harness();
  queue.enqueue('senda/live', {});
  fire();
  runs[0].reject(Object.assign(new Error('push rejected'), { code: 'publish_failed' }));
  await flush();
  assert.deepStrictEqual(queue.get('b1').result, { status: 'failed', error: { code: 'publish_failed' } });
  queue.enqueue('senda/live', {});
  fire();
  assert.strictEqual(runs.length, 2);
  runs[1].reject(new Error('boom'));
  await flush();
  assert.deepStrictEqual(queue.get('b2').result.error, { code: 'build_failed' });
});

test('finished builds are forgotten after the keep time; unknown ids give null', async () => {
  const { queue, runs, fire, flush, advance } = harness();
  queue.enqueue('senda/live', {});
  fire();
  runs[0].resolve({ status: 'unchanged' });
  await flush();
  advance(3600001);
  assert.strictEqual(queue.get('b1'), null);
  assert.strictEqual(queue.get('nope'), null);
});

test('wait resolves with the build when it ends', async () => {
  const { queue, runs, fire } = harness();
  const { id } = queue.enqueue('senda/live', {});
  const done = queue.wait(id);
  fire();
  runs[0].resolve({ status: 'published' });
  assert.strictEqual((await done).status, 'published');
  assert.strictEqual(await queue.wait('nope'), null);
});

test('a run that throws before starting is reported as failed', async () => {
  const timers = [];
  const queue = createBuildQueue({
    run: () => {
      throw new Error('no work directory');
    },
    schedule: (fn) => timers.push(fn),
    ids: () => 'x1',
  });
  queue.enqueue('senda/live', {});
  timers[0]();
  assert.deepStrictEqual((await queue.wait('x1')).result, { status: 'failed', error: { code: 'build_failed' } });
});
