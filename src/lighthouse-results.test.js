'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { readResult, formatResults } = require('./lighthouse-results');

const report = (scores, audits = {}) => ({
  finalDisplayedUrl: 'http://127.0.0.1:9000/shop/en/',
  categories: Object.fromEntries(Object.entries(scores).map(([id, score]) => [id, {
    id,
    score,
    auditRefs: Object.keys(audits).filter((a) => audits[a].category === id).map((a) => ({ id: a, weight: audits[a].weight ?? 1 })),
  }])),
  audits: Object.fromEntries(Object.entries(audits).map(([id, a]) => [id, { id, score: a.score, displayValue: a.displayValue }])),
});

const all = (score) => ({ performance: score, accessibility: score, 'best-practices': score, seo: score });

test('readResult: a page at 100 everywhere passes with no failing audits', () => {
  assert.deepStrictEqual(readResult(report(all(1))), {
    url: 'http://127.0.0.1:9000/shop/en/',
    scores: { performance: 100, accessibility: 100, 'best-practices': 100, seo: 100 },
    failing: [],
    passed: true,
  });
});

test('readResult: names the scored audits that keep a category under 100', () => {
  const result = readResult(report({ ...all(1), accessibility: 0.96 }, {
    'color-contrast': { category: 'accessibility', score: 0 },
    'image-alt': { category: 'accessibility', score: 1 },
    'unweighted': { category: 'accessibility', score: 0, weight: 0 },
    'not-applicable': { category: 'accessibility', score: null },
    'largest-contentful-paint': { category: 'performance', score: 0.9, displayValue: '2.8 s' },
  }));
  assert.strictEqual(result.passed, false);
  assert.deepStrictEqual(result.failing, [
    { category: 'performance', audit: 'largest-contentful-paint', value: '2.8 s' },
    { category: 'accessibility', audit: 'color-contrast', value: '' },
  ]);
});

test('formatResults: one line per page and the failing audits under it', () => {
  const ok = readResult(report(all(1)));
  const bad = readResult(report({ ...all(1), performance: 0.97 }, { 'largest-contentful-paint': { category: 'performance', score: 0.8, displayValue: '2.8 s' } }));
  assert.strictEqual(formatResults([ok, { ...bad, url: 'http://127.0.0.1:9000/shop/en/about/' }]), [
    'ok    100 100 100 100  http://127.0.0.1:9000/shop/en/',
    'FAIL   97 100 100 100  http://127.0.0.1:9000/shop/en/about/',
    '        performance: largest-contentful-paint 2.8 s',
    '',
    '1 of 2 pages under 100 (performance, accessibility, best practices, SEO).',
  ].join('\n'));
});

test('formatResults: says so when every page is at 100', () => {
  assert.match(formatResults([readResult(report(all(1)))]), /All 1 pages at 100/);
});

test('settled: a page passes once a run passes, and fails only when three runs fail', () => {
  const { settled } = require('./lighthouse-results');
  const pass = { passed: true, url: 'p' };
  const fail = { passed: false, url: 'f' };
  assert.deepStrictEqual(settled([pass]), pass);
  assert.strictEqual(settled([fail]), null);
  assert.strictEqual(settled([fail, fail]), null);
  assert.deepStrictEqual(settled([fail, pass]), pass);
  assert.deepStrictEqual(settled([fail, fail, pass]), pass);
  assert.deepStrictEqual(settled([fail, fail, fail]), fail);
});
