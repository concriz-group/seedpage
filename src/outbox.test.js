'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createOutbox, isTransient, backoff } = require('./outbox');

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cms-outbox-')), 'outbox.db');
const failure = (props) => Object.assign(new Error('x'), props);

test('outbox: work merged while it waits, done one at a time, recorded per site', async () => {
  const done = [];
  let at = 0;
  const outbox = createOutbox({ file: tmpFile(), run: async (job) => done.push(`${job.kind}:${job.site}`), now: () => (at += 1) });
  await outbox.send('a', 'push');
  await outbox.send('a', 'push');
  await outbox.send('b', 'push');
  await outbox.send('a', 'pull');
  await outbox.drain();
  assert.deepStrictEqual(done.sort(), ['pull:a', 'push:a', 'push:b']);
  assert.deepStrictEqual(outbox.state('a'), { busy: false, error: null, at: 3 });
  assert.deepStrictEqual(outbox.state('c'), { busy: false, error: null, at: null });
});

test('outbox: work asked again while it runs runs once more after', async () => {
  let runs = 0;
  const outbox = createOutbox({
    file: tmpFile(),
    run: async () => {
      runs += 1;
      if (runs === 1) await outbox.send('a', 'push');
    },
  });
  await outbox.send('a', 'push');
  await outbox.drain();
  assert.strictEqual(runs, 2);
});

test('outbox: a transient failure is tried again after a wait, without losing the work', async () => {
  const waits = [];
  let runs = 0;
  const outbox = createOutbox({
    file: tmpFile(),
    run: async () => {
      runs += 1;
      if (runs < 3) throw failure({ status: 429 });
    },
    wait: (n) => (waits.push(n), 0),
  });
  await outbox.send('a', 'push');
  while (runs < 3) await outbox.drain();
  assert.deepStrictEqual(waits, [0, 1]);
  assert.strictEqual(outbox.state('a').error, null);
});

test('outbox: any other failure is kept as the site\'s error and the work dropped', async () => {
  let runs = 0;
  const outbox = createOutbox({ file: tmpFile(), run: async () => { runs += 1; throw failure({ code: 'auth' }); } });
  await outbox.send('a', 'push');
  await outbox.drain();
  await outbox.drain();
  assert.strictEqual(runs, 1);
  assert.strictEqual(outbox.state('a').error, 'auth');
});

test('outbox: its folder is made when the workspace is not there yet', async () => {
  const file = path.join(path.dirname(tmpFile()), 'workspace', 'outbox.db');
  await createOutbox({ file, run: async () => {} }).send('a', 'push');
  assert.ok(fs.existsSync(file));
});

test('outbox: work left when SeedPage closed is done when it opens again', async () => {
  const file = tmpFile();
  await createOutbox({ file, run: async () => {} }).send('a', 'push');
  const done = [];
  const outbox = createOutbox({ file, run: async (job) => done.push(job.site) });
  outbox.start();
  outbox.start();
  for (let i = 0; i < 50 && !done.length; i += 1) await new Promise((ok) => setTimeout(ok, 20));
  outbox.stop();
  outbox.stop();
  assert.deepStrictEqual(done, ['a']);
});

test('outbox: what counts as transient, and the waits', () => {
  assert.ok(isTransient(failure({ status: 503 })));
  assert.ok(isTransient(failure({ code: 'ENOTFOUND' })));
  assert.ok(isTransient(failure({ transient: true })));
  assert.ok(!isTransient(failure({ status: 401 })));
  assert.ok(!isTransient(null));
  assert.deepStrictEqual([0, 1, 2].map((n) => backoff(n)), [2000, 4000, 8000]);
  assert.strictEqual(backoff(20), 5 * 60 * 1000);
  assert.strictEqual(backoff(0, { retryAfterMs: 60000 }), 60000);
});
