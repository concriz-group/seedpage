'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { historyEntry } = require('./history-entry');

test('historyEntry keeps only the audit fields; tokens and other extras never pass', () => {
  const entry = historyEntry({
    id: 'b1',
    site: 'senda',
    target: 'live',
    requester: { email: 'ana@example.com', kind: 'editor', token: 'ya29.secret' },
    path: '/magazine/ski/',
    requestedAt: '2026-10-10T10:00:00.000Z',
    status: 'published',
    durationMs: 30000,
    pages: 3,
    warnings: [{ code: 'broken_link' }, { code: 'missing_alt' }],
    commit: 'abc123',
    authorization: 'Bearer ya29.secret',
  });
  assert.deepStrictEqual(entry, {
    id: 'b1',
    site: 'senda',
    target: 'live',
    requester: { email: 'ana@example.com', kind: 'editor' },
    path: '/magazine/ski/',
    requestedAt: '2026-10-10T10:00:00.000Z',
    status: 'published',
    durationMs: 30000,
    pages: 3,
    warnings: 2,
    commit: 'abc123',
  });
  assert.doesNotMatch(JSON.stringify(entry), /secret/);
});

test('historyEntry: refusals keep their reason and error code only', () => {
  assert.deepStrictEqual(
    historyEntry({ site: 'senda', target: 'live', requester: { email: null, kind: 'editor' }, status: 'refused', reason: 'forbidden', error: { code: 'forbidden', stack: 'x' } }),
    { site: 'senda', target: 'live', requester: { email: null, kind: 'editor' }, status: 'refused', reason: 'forbidden', error: { code: 'forbidden' } }
  );
});

test('historyEntry: system requests keep their trigger', () => {
  assert.deepStrictEqual(historyEntry({ site: 's', requester: { email: null, kind: 'system', trigger: 'poll' } }).requester, { email: null, kind: 'system', trigger: 'poll' });
});

test('historyEntry: the release keeps only its id, build time and requester', () => {
  const entry = historyEntry({ id: 'b1', release: { id: 'r1', builtAt: 't', requester: 'ana@example.com', files: ['x'] } });
  assert.deepStrictEqual(entry.release, { id: 'r1', builtAt: 't', requester: 'ana@example.com' });
});
