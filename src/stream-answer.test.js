'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { streamed } = require('./stream-answer');

const lines = async (answer) => {
  const written = [];
  await answer.stream((line) => written.push(line));
  return written.map((line) => JSON.parse(line));
};

test('streamed: one JSON event per line; a failure ends with its code and done', async () => {
  const ok = streamed((emit) => emit({ type: 'done' }));
  assert.deepStrictEqual([ok.status, ok.headers['content-type']], [200, 'application/x-ndjson; charset=utf-8']);
  assert.deepStrictEqual(await lines(ok), [{ type: 'done' }]);
  assert.deepStrictEqual(await lines(streamed(async () => { throw Object.assign(new Error('x'), { code: 'busy' }); })), [{ type: 'error', code: 'busy' }, { type: 'done' }]);
  assert.deepStrictEqual(await lines(streamed(async () => { throw new Error('x'); })), [{ type: 'error', code: 'failed' }, { type: 'done' }]);
});
