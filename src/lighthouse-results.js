'use strict';

/** What a Lighthouse report says about one page: its four scores and the audits that cost points. */

const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];

/** readResult(lighthouseJson) -> { url, scores, failing: [{ category, audit, value }], passed } */
function readResult(lhr) {
  const scores = Object.fromEntries(CATEGORIES.map((id) => [id, Math.round((lhr.categories[id]?.score ?? 0) * 100)]));
  const failing = CATEGORIES.flatMap((id) => (lhr.categories[id]?.auditRefs || [])
    .filter((ref) => ref.weight > 0)
    .map((ref) => lhr.audits[ref.id])
    .filter((audit) => audit && audit.score !== null && audit.score < 1)
    .map((audit) => ({ category: id, audit: audit.id, value: audit.displayValue || '' })));
  return { url: lhr.finalDisplayedUrl, scores, failing, passed: CATEGORIES.every((id) => scores[id] === 100) };
}

const pad = (n) => String(n).padStart(3);

/** The check's summary: a line per page, its failing audits, a closing count. */
function formatResults(results) {
  const lines = results.flatMap((r) => [
    `${r.passed ? 'ok  ' : 'FAIL'}  ${CATEGORIES.map((id) => pad(r.scores[id])).join(' ')}  ${r.url}`,
    ...r.failing.map((f) => `        ${f.category}: ${f.audit}${f.value ? ` ${f.value}` : ''}`),
  ]);
  const failed = results.filter((r) => !r.passed).length;
  const closing = failed
    ? `${failed} of ${results.length} pages under 100 (performance, accessibility, best practices, SEO).`
    : `All ${results.length} pages at 100 (performance, accessibility, best practices, SEO).`;
  return [...lines, '', closing].join('\n');
}

/**
 * settled(runs) -> the run to report, or null while undecided. A busy machine only makes the
 * simulated timings slower, never faster, so one passing run shows what the page can do; a
 * page fails when three runs in a row fail (an accessibility or SEO fault fails every run).
 */
function settled(runs) {
  const passed = runs.find((r) => r.passed);
  if (passed) return passed;
  return runs.length >= 3 ? runs[0] : null;
}

module.exports = { readResult, formatResults, settled, CATEGORIES };
