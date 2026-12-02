'use strict';

/**
 * An answer that takes a while, as one JSON event per line (NDJSON): { status, headers, stream(write) }.
 * A failure inside comes out as { type: 'error', code, params? } and { type: 'done' }, so the page always ends.
 */
const streamed = (run) => ({
  status: 200,
  headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' },
  stream: async (write) => {
    const emit = (event) => write(`${JSON.stringify(event)}\n`);
    try {
      await run(emit);
    } catch (err) {
      emit({ type: 'error', code: err.code || 'failed', ...(err.details && Object.keys(err.details).length ? { params: err.details } : {}) });
      emit({ type: 'done' });
    }
  },
});

module.exports = { streamed };
