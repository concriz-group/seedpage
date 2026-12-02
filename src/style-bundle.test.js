'use strict';

const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const { bundleStyles, BUNDLE_DIR } = require('./style-bundle');

const sheet = (path, css, media = 'all') => ({ path, content: Buffer.from(css), media });

test('bundleStyles: a page\'s theme stylesheets become one file, in their order', () => {
  const bundle = bundleStyles([
    sheet('/assets/theme/clean/css/layout-1.css', '@layer theme.base {\n.a { color: red; }\n}\n'),
    sheet('/assets/theme/bistro/css/bistro-2.css', '@layer theme.base {\n.b { color: blue; }\n}\n'),
  ]);
  const css = bundle.content.toString();
  assert.ok(css.indexOf('.a {') < css.indexOf('.b {'));
  assert.match(bundle.path, new RegExp(`^${BUNDLE_DIR}/styles-[0-9a-f]{10}\\.css$`));
  assert.strictEqual(bundle.integrity, `sha256-${crypto.createHash('sha256').update(bundle.content).digest('base64')}`);
});

test('bundleStyles: references relative to each stylesheet still reach their files from the bundle', () => {
  const css = bundleStyles([
    sheet('/assets/theme/bistro/css/fonts-1.css', '@font-face { src: url("../fonts/a-1.woff2") format("woff2"); }'),
    sheet('/assets/theme/clean/css/x-2.css', '.x { background: url(../img/b-2.svg), url(data:image/png;base64,AA), url("/abs.png"); }'),
  ]).content.toString();
  assert.match(css, /url\("\.\.\/bistro\/fonts\/a-1\.woff2"\)/);
  assert.match(css, /url\(\.\.\/clean\/img\/b-2\.svg\)/);
  assert.match(css, /url\(data:image\/png;base64,AA\)/);
  assert.match(css, /url\("\/abs\.png"\)/);
});

test('bundleStyles: a stylesheet for some media only keeps its media inside the bundle', () => {
  const css = bundleStyles([sheet('/assets/theme/t/css/print-1.css', '.p { display: none; }', 'print')]).content.toString();
  assert.match(css, /@media print \{\n\.p \{ display: none; \}\n\}/);
});

test('bundleStyles: the same stylesheets give the same file, others another', () => {
  const a = [sheet('/assets/theme/t/css/a-1.css', '.a{}')];
  assert.strictEqual(bundleStyles(a).path, bundleStyles(a).path);
  assert.notStrictEqual(bundleStyles(a).path, bundleStyles([sheet('/assets/theme/t/css/b-1.css', '.b{}')]).path);
});
