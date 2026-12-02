'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { planBuild, nextState, emptyState } = require('./cache');

const page = { fileId: 'P1', path: '/', modifiedTime: 't1' };
const siteMap = { global: [{ fileId: 'CFG', name: 'site', modifiedTime: 'c1' }], pages: [page] };
const NOW = new Date('2026-10-10T00:00:00Z');
const GRID = { SHARED: { modifiedTime: 'g1' } };

const builtOnce = () => nextState(siteMap, emptyState(), { P1: [] }, NOW, { externals: GRID });

test('nextState: records the stamps of external files', () => {
  assert.strictEqual(builtOnce().files.SHARED, 'g1');
});

test('planBuild: unchanged externals keep the build incremental', () => {
  const plan = planBuild(siteMap, builtOnce(), { externals: GRID });
  assert.strictEqual(plan.full, false);
  assert.deepStrictEqual(plan.pages, []);
});

test('planBuild: a changed external forces a full rebuild', () => {
  const plan = planBuild(siteMap, builtOnce(), { externals: { SHARED: { modifiedTime: 'g2' } } });
  assert.strictEqual(plan.full, true);
  assert.deepStrictEqual(plan.globalReasons, ['SHARED changed']);
  assert.deepStrictEqual(plan.pages, [page]);
});

test('planBuild: a new external forces a full rebuild', () => {
  const plan = planBuild(siteMap, builtOnce(), { externals: { ...GRID, OTHER: { modifiedTime: 'o1' } } });
  assert.strictEqual(plan.full, true);
});

test('planBuild: the addresses of deleted and moved pages are removed, and their dependencies forgotten', () => {
  const pages = [page, { fileId: 'P2', path: '/old/', modifiedTime: 't1' }, { fileId: 'P3', path: '/gone/', modifiedTime: 't1' }];
  const before = nextState({ ...siteMap, pages }, emptyState(), { P1: [], P2: ['F'], P3: ['F'] }, NOW, { externals: GRID, summaryData: { P3: { title: 'Gone' } } });
  assert.deepStrictEqual(before.pathOf, { P1: '/', P2: '/old/', P3: '/gone/' });
  const after = { ...siteMap, pages: [page, { fileId: 'P2', path: '/new/', modifiedTime: 't2' }] };
  assert.deepStrictEqual(planBuild(after, before, { externals: GRID }).removed, ['/old/', '/gone/']);
  const next = nextState(after, before, { P2: ['F'] }, NOW, { externals: GRID });
  assert.deepStrictEqual([Object.keys(next.deps), next.summaryData], [['P1', 'P2'], {}]);
  assert.deepStrictEqual(planBuild(after, next, { externals: GRID }).removed, [], 'removed once');
  assert.deepStrictEqual(planBuild(siteMap, emptyState(), { externals: GRID }).removed, []);
});
