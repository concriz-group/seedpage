'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { previewFile, contentTypeOf } = require('./preview-file');

test('previewFile: site paths under the base path become files of the preview', () => {
  assert.strictEqual(previewFile('/senda-site/', '/senda-site'), 'index.html');
  assert.strictEqual(previewFile('/senda-site', '/senda-site'), 'index.html');
  assert.strictEqual(previewFile('/senda-site/magazine/ski/', '/senda-site'), 'magazine/ski/index.html');
  assert.strictEqual(previewFile('/senda-site/magazine/ski', '/senda-site'), 'magazine/ski/index.html');
  assert.strictEqual(previewFile('/senda-site/theme/senda/main-ab12.css', '/senda-site'), 'theme/senda/main-ab12.css');
  assert.strictEqual(previewFile('/', ''), 'index.html');
  assert.strictEqual(previewFile('/a%20b/', ''), 'a b/index.html');
});

test('previewFile: paths outside the base path or climbing out are refused', () => {
  assert.strictEqual(previewFile('/other/x/', '/senda-site'), null);
  assert.strictEqual(previewFile('/senda-sitex/', '/senda-site'), null);
  assert.strictEqual(previewFile('/senda-site/../state.json', '/senda-site'), null);
  assert.strictEqual(previewFile('/senda-site/%2e%2e/state.json', '/senda-site'), null);
  assert.strictEqual(previewFile('/senda-site/%E0%A4%A', '/senda-site'), null);
});

test('contentTypeOf: by extension, binary by default', () => {
  assert.strictEqual(contentTypeOf('index.html'), 'text/html; charset=utf-8');
  assert.strictEqual(contentTypeOf('a.css'), 'text/css; charset=utf-8');
  assert.strictEqual(contentTypeOf('a.webp'), 'image/webp');
  assert.strictEqual(contentTypeOf('robots.txt'), 'text/plain; charset=utf-8');
  assert.strictEqual(contentTypeOf('x.bin'), 'application/octet-stream');
});
