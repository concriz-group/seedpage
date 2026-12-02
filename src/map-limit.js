'use strict';

/** mapLimit(items, limit, fn) -> results in order, with at most `limit` calls in flight. */
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next;
      next += 1;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** createLimiter(limit) -> run(fn): every fn passed to run shares at most `limit` slots. */
function createLimiter(limit) {
  let active = 0;
  const waiting = [];
  // a finished call hands its slot straight to the next waiter, so no newcomer slips in
  const release = () => {
    if (waiting.length) waiting.shift()();
    else active -= 1;
  };
  return async (fn) => {
    if (active >= limit) await new Promise((resolve) => waiting.push(resolve));
    else active += 1;
    try {
      return await fn();
    } finally {
      release();
    }
  };
}

module.exports = { mapLimit, createLimiter };
