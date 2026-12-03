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

test('planBuild: a page added, moved or removed rebuilds only the pages that watch it', () => {
  const at = (fileId, path, local = path) => ({ fileId, path, local, modifiedTime: 't1' });
  const home = at('H', '/');
  const news = at('N', '/news/');
  const post = at('P', '/news/a/');
  const about = at('A', '/about/');
  const watches = {
    // the home's menu lists the site's first level; the news page lists its folder
    H: ['p:/', 'l:/'],
    N: ['a:/', 'p:/news/', 'l:/news/'],
    P: ['a:/', 'a:/news/', 'l:/news/a/'],
    // the about page links to the post
    A: ['a:/', 'f:P', 'l:/about/'],
  };
  const before = nextState({ ...siteMap, pages: [home, news, post, about] }, emptyState(), { H: [], N: [], P: [], A: [] }, NOW, { externals: GRID, watches });
  const plan = (pages) => planBuild({ ...siteMap, pages }, before, { externals: GRID });
  const rebuilt = (p) => [p.full, p.pages.map((x) => x.fileId).sort()];

  // a second post: itself, the news list and the home's menu (its prefix watches every address)
  assert.deepStrictEqual(rebuilt(plan([home, news, post, about, at('B', '/news/b/')])), [false, ['B', 'H', 'N']]);
  // the post moved: it, the pages that list its folder, and the page linking to it
  assert.deepStrictEqual(rebuilt(plan([home, news, { ...post, path: '/news/c/', local: '/news/c/' }, about])), [false, ['A', 'H', 'N', 'P']]);
  // the post removed: the same pages but itself, and its address goes
  const gone = plan([home, news, about]);
  assert.deepStrictEqual([rebuilt(gone), gone.removed], [[false, ['A', 'H', 'N']], ['/news/a/']]);
  // a translation: the page with the same place in the site shows it in its switcher
  assert.deepStrictEqual(rebuilt(plan([home, news, post, about, at('AP', '/pt/about/', '/about/')])), [false, ['A', 'AP', 'H']]);
  // a state without watches (kept by an older SeedPage) rebuilds everything when the pages change
  const old = { ...before, watches: undefined };
  assert.strictEqual(planBuild({ ...siteMap, pages: [home, news, post, about, at('B', '/news/b/')] }, old, { externals: GRID }).full, true);
  assert.strictEqual(planBuild({ ...siteMap, pages: [home, news, post, about] }, old, { externals: GRID }).full, false);
  // known again once every page was built
  assert.strictEqual(nextState({ ...siteMap, pages: [home, news] }, old, { H: [] }, NOW, { externals: GRID, watches: { H: [] } }).watches, undefined);
  assert.deepStrictEqual(nextState({ ...siteMap, pages: [home, news] }, old, {}, NOW, { externals: GRID, watches: { H: [], N: [] } }).watches, { H: [], N: [] });
});
