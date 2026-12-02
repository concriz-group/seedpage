'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { buildSequence } = require('../fixtures/build-sequence');
const { listStarters, loadStarter } = require('./starter-files');

/** The paths that differ between two outputs: missing, extra or with other bytes. */
function differences(scratch, incremental) {
  const out = [];
  for (const [p, bytes] of scratch) {
    if (!incremental.has(p)) out.push(`missing ${p}`);
    else if (!incremental.get(p).equals(bytes)) out.push(`differs ${p}`);
  }
  for (const p of incremental.keys()) if (!scratch.has(p)) out.push(`extra ${p}`);
  return out;
}

for (const name of listStarters()) {
  test(`build equivalence, starter ${name}: every incremental build equals a build from scratch`, async () => {
    for (const { step, scratch, incremental } of await buildSequence(loadStarter(name))) {
      assert.deepStrictEqual(differences(scratch, incremental), [], step);
    }
  });
}
