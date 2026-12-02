'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { previewOf, NOINDEX } = require('./preview-stamp');

const FILES = [
  { path: '/index.html', content: '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n</head><body>Hi</body></html>' },
  { path: '/closed/index.html', content: `<html><head>\n  ${NOINDEX}\n</head></html>` },
  { path: '/robots.txt', content: 'User-agent: *\nAllow: /\n\nSitemap: https://senda.example/sitemap.xml\n' },
  { path: '/sitemap.xml', content: '<urlset/>' },
  { path: '/styles.css', content: 'body{}' },
  { path: '/assets/a.png', content: Buffer.from([1, 2]) },
];

test('previewOf: pages say noindex once, robots closes the site, the sitemap goes', () => {
  const out = previewOf(FILES);
  assert.deepStrictEqual(out.map((f) => f.path), ['/index.html', '/closed/index.html', '/robots.txt', '/styles.css', '/assets/a.png']);
  assert.match(out[0].content, new RegExp(`<head>\\n  ${NOINDEX}\\n  <meta charset`));
  assert.strictEqual(out[1].content.split(NOINDEX).length, 2, 'not twice');
  assert.strictEqual(out[2].content, 'User-agent: *\nDisallow: /\n');
  assert.strictEqual(out[3], FILES[4]);
  assert.strictEqual(out[4], FILES[5]);
});

test('previewOf: a release without robots.txt still gets a closed one; inputs are untouched', () => {
  const release = [{ path: '/index.html', content: '<html><head></head></html>' }];
  const out = previewOf(release);
  assert.deepStrictEqual(out.map((f) => f.path), ['/index.html', '/robots.txt']);
  assert.strictEqual(release[0].content, '<html><head></head></html>');
});
