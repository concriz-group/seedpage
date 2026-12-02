'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { mapLimit, createLimiter } = require('./map-limit');

const tick = () => new Promise((r) => setImmediate(r));

test('mapLimit: results in input order, at most `limit` running at once', async () => {
  let running = 0;
  let peak = 0;
  const out = await mapLimit([5, 1, 4, 2, 3], 2, async (n) => {
    running += 1;
    peak = Math.max(peak, running);
    for (let i = 0; i < n; i += 1) await tick();
    running -= 1;
    return n * 10;
  });
  assert.deepStrictEqual(out, [50, 10, 40, 20, 30]);
  assert.strictEqual(peak, 2);
});

test('mapLimit: the first rejection rejects, and an empty list resolves at once', async () => {
  await assert.rejects(mapLimit([1, 2, 3], 2, async (n) => {
    if (n === 2) throw new Error('boom');
    return n;
  }), /boom/);
  assert.deepStrictEqual(await mapLimit([], 3, async () => 1), []);
});

test('createLimiter: calls through one limiter never exceed the limit, even when nested', async () => {
  const run = createLimiter(2);
  let running = 0;
  let peak = 0;
  const call = (n) => run(async () => {
    running += 1;
    peak = Math.max(peak, running);
    await tick();
    running -= 1;
    return n;
  });
  const out = await Promise.all([1, 2, 3, 4, 5].map(async (n) => (await call(n)) + (await call(n * 10))));
  assert.deepStrictEqual(out, [11, 22, 33, 44, 55]);
  assert.strictEqual(peak, 2);
});
