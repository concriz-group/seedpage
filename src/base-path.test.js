'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { normalizeBasePath, withBasePath } = require('./base-path');

test('normalizeBasePath: one leading slash, no trailing slash, or empty', () => {
  assert.strictEqual(normalizeBasePath('senda-site'), '/senda-site');
  assert.strictEqual(normalizeBasePath('/senda-site/'), '/senda-site');
  assert.strictEqual(normalizeBasePath('//a//b/'), '/a/b');
  assert.strictEqual(normalizeBasePath('/'), '');
  assert.strictEqual(normalizeBasePath(undefined), '');
});

const html = [
  '<a href="/magazine/">M</a> <a href="https://x.example/">X</a> <a href="#top">T</a> <a href="mailto:a@b">E</a> <a href="tel:+1">P</a>',
  '<img src="/assets/img/a-800.webp" srcset="/assets/img/a-400.webp 400w, /assets/img/a-800.webp 800w" alt="">',
  '<link rel="stylesheet" href="/assets/theme/senda/css/base-1.css" integrity="sha256-x">',
  '<script src="//cdn.example/x.js"></script><form action="/busca/"></form><div data-index="/search-index.json"></div>',
  '<a href="/b/already/">A</a><video poster="/assets/img/p.webp"></video><a href="/">Home</a>',
  '<html lang="en" data-translation-pt-br="/pt-br/surf/">',
].join('\n');

test('withBasePath: site paths in HTML attributes get the base; everything else is untouched', () => {
  const [out] = withBasePath([{ path: '/index.html', content: html }], '/b');
  assert.strictEqual(out.content, [
    '<a href="/b/magazine/">M</a> <a href="https://x.example/">X</a> <a href="#top">T</a> <a href="mailto:a@b">E</a> <a href="tel:+1">P</a>',
    '<img src="/b/assets/img/a-800.webp" srcset="/b/assets/img/a-400.webp 400w, /b/assets/img/a-800.webp 800w" alt="">',
    '<link rel="stylesheet" href="/b/assets/theme/senda/css/base-1.css" integrity="sha256-x">',
    '<script src="//cdn.example/x.js"></script><form action="/b/busca/"></form><div data-index="/b/search-index.json"></div>',
    '<a href="/b/already/">A</a><video poster="/b/assets/img/p.webp"></video><a href="/b/">Home</a>',
    '<html lang="en" data-translation-pt-br="/b/pt-br/surf/">',
  ].join('\n'));
});

test('withBasePath: the search index and redirects get the base; other files and binaries are untouched', () => {
  const files = [
    { path: '/search-index.json', content: JSON.stringify({ count: 1, docs: [{ path: '/magazine/ski/', title: 'Ski' }] }) },
    { path: '/_redirects', content: '/trips  /adventures/  301\nhttps://old.example/x  /x/  301\n' },
    { path: '/styles.css', content: 'a{color:red}' },
    { path: '/assets/img/a.webp', content: Buffer.from('/x'), binary: true },
  ];
  const out = withBasePath(files, '/b');
  assert.deepStrictEqual(JSON.parse(out[0].content), { count: 1, docs: [{ path: '/b/magazine/ski/', title: 'Ski' }] });
  assert.strictEqual(out[1].content, '/b/trips  /b/adventures/  301\nhttps://old.example/x  /b/x/  301\n');
  assert.strictEqual(out[2], files[2]);
  assert.strictEqual(out[3], files[3]);
});

test('withBasePath: without a base the very same files come back', () => {
  const files = [{ path: '/index.html', content: html }];
  assert.strictEqual(withBasePath(files, ''), files);
});

test('basePathOf: the domain path, or an explicit base path that wins and warns when they disagree', () => {
  const { basePathOf } = require('./base-path');
  assert.deepStrictEqual(basePathOf({ domain: 'https://concriz-sistemas.github.io/senda-site/' }), { basePath: '/senda-site', address: 'https://concriz-sistemas.github.io/senda-site', warnings: [] });
  assert.deepStrictEqual(basePathOf({ domain: 'https://senda.example' }), { basePath: '', address: 'https://senda.example', warnings: [] });
  assert.deepStrictEqual(basePathOf({ domain: 'https://senda.example', base_path: 'preview' }), { basePath: '/preview', address: 'https://senda.example/preview', warnings: [] });
  assert.deepStrictEqual(basePathOf({ domain: 'https://x.github.io/a', base_path: '/b/' }), {
    basePath: '/b',
    address: 'https://x.github.io/b',
    warnings: [{ code: 'base_path_mismatch', basePath: '/b', domainPath: '/a' }],
  });
  assert.deepStrictEqual(basePathOf({ domain: 'not a url' }), { basePath: '', address: 'not a url', warnings: [] });
  assert.deepStrictEqual(basePathOf(), { basePath: '', address: '', warnings: [] });
});

test('withBasePath: a redirect page\'s refresh address gets the base too', () => {
  const [out] = withBasePath([{ path: '/old/index.html', content: '<meta http-equiv="refresh" content="0; url=/new/"><a href="/new/">' }], '/b');
  assert.strictEqual(out.content, '<meta http-equiv="refresh" content="0; url=/b/new/"><a href="/b/new/">');
});
