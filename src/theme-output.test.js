'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const crypto = require('crypto');

const { publishTheme, publishFiles } = require('./theme-output');
const { ThemeError } = require('./theme-manifest');

const files = (o) => new Map(Object.entries(o).map(([k, v]) => [k, Buffer.from(v)]));
const theme = (over = {}) => ({
  name: 'senda',
  fonts: [{ id: 'sans', src: 'fonts/sans.woff2', preload: true, theme: 'senda' }],
  styles: [
    { id: 'base', src: 'css/base.css', scope: 'global', theme: 'senda' },
    { id: 'article', src: 'css/article.css', scope: 'templates', theme: 'senda' },
    { id: 'cards', src: 'css/cards.css', scope: 'blocks', theme: 'senda' },
    { id: 'extra', src: 'css/extra.css', scope: 'optional', theme: 'senda' },
  ],
  scripts: [{ id: 'menu', src: 'js/menu.js', scope: 'global', theme: 'senda' }],
  files: files({
    'senda/fonts/sans.woff2': 'FONT',
    'senda/images/icon.svg': '<svg/>',
    'senda/css/base.css': '@font-face { src: url("../fonts/sans.woff2#x") format("woff2"); }\n.a { background: url(../images/icon.svg); mask: url(data:image/png;base64,AA==); }',
    'senda/css/article.css': '.article {}',
    'senda/css/cards.css': '.cards {}',
    'senda/css/extra.css': '.extra {}',
    'senda/js/menu.js': 'console.log(1)',
  }),
  ...over,
});

const byPath = (out, re) => out.files.find((f) => re.test(f.path));
const text = (f) => f.content.toString('utf8');

test('publishTheme: hashed names under the theme path, with integrity of the published bytes', () => {
  const out = publishTheme(theme());
  const js = byPath(out, /menu-/);
  assert.match(js.path, /^\/assets\/theme\/senda\/js\/menu-[0-9a-f]{10}\.js$/);
  assert.strictEqual(js.integrity, `sha256-${crypto.createHash('sha256').update(js.content).digest('base64')}`);
  assert.strictEqual(js.binary, true);
  assert.deepStrictEqual(out.byEntry['scripts:menu'], { path: js.path, integrity: js.integrity });
  assert.ok(out.byEntry['fonts:sans'].path.endsWith('.woff2'));
});

test('publishTheme: CSS is wrapped in the layer of its scope', () => {
  const out = publishTheme(theme());
  assert.match(text(byPath(out, /base-/)), /^@layer theme\.base \{/);
  assert.match(text(byPath(out, /article-/)), /^@layer theme\.templates \{/);
  assert.match(text(byPath(out, /cards-/)), /^@layer theme\.blocks \{/);
  assert.match(text(byPath(out, /extra-/)), /^@layer theme\.base \{/);
});

test('publishTheme: url() references point to the published files, relative to the stylesheet; data URLs stay', () => {
  const out = publishTheme(theme());
  const sheet = byPath(out, /base-/);
  const css = text(sheet);
  const relativeTo = (file) => path.posix.relative(path.posix.dirname(sheet.path), file);
  const font = relativeTo(out.byEntry['fonts:sans'].path);
  const icon = relativeTo(byPath(out, /icon-/).path);
  assert.match(font, /^\.\.\/fonts\/sans-[0-9a-f]{10}\.woff2$/);
  assert.ok(css.includes(`url("${font}#x")`), css);
  assert.ok(css.includes(`url(${icon})`), css);
  assert.ok(css.includes('url(data:image/png;base64,AA==)'));
  assert.doesNotMatch(css, /url\("?\//, 'no root-relative reference, so the bytes do not depend on a base path');
});

test('publishTheme: names are stable and change only with content', () => {
  const a = publishTheme(theme());
  const b = publishTheme(theme());
  assert.deepStrictEqual(a.files.map((f) => f.path), b.files.map((f) => f.path));
  assert.strictEqual(a.fingerprint, b.fingerprint);
  const changed = theme();
  changed.files.set('senda/js/menu.js', Buffer.from('console.log(2)'));
  const c = publishTheme(changed);
  const diff = c.files.map((f) => f.path).filter((p) => !a.files.some((f) => f.path === p));
  assert.strictEqual(diff.length, 1);
  assert.notStrictEqual(c.fingerprint, a.fingerprint);
});

test('publishTheme: identical files are published once', () => {
  const t = theme();
  t.files.set('senda/css/extra.css', Buffer.from('.cards {}'));
  t.styles[3] = { ...t.styles[3], scope: 'blocks' };
  const out = publishTheme(t);
  assert.strictEqual(out.byEntry['styles:extra'].path, out.byEntry['styles:cards'].path);
  assert.strictEqual(out.files.filter((f) => f.path === out.byEntry['styles:cards'].path).length, 1);
});

test('publishTheme: CSS that imports, escapes the theme or references other hosts fails', () => {
  const cases = [
    ['@import url("x.css");', 'css_import'],
    ['.a { background: url(https://cdn.example/x.png); }', 'external_reference'],
    ['.a { background: url(//cdn.example/x.png); }', 'external_reference'],
    ['.a { background: url(/abs.png); }', 'external_reference'],
    ['.a { background: url(../../outside.png); }', 'file_outside_theme'],
    ['.a { background: url(../images/missing.png); }', 'missing_file'],
  ];
  for (const [css, code] of cases) {
    const t = theme();
    t.files.set('senda/css/base.css', Buffer.from(css));
    assert.throws(() => publishTheme(t), (err) => err instanceof ThemeError && err.code === code, css);
  }
});

test('publishFiles: hashes arbitrary files under a prefix, for SeedPage component scripts', () => {
  const out = publishFiles('/assets/core', [{ key: 'nav', rel: 'nav.js', bytes: Buffer.from('x') }]);
  assert.match(out.byEntry.nav.path, /^\/assets\/core\/nav-[0-9a-f]{10}\.js$/);
  assert.strictEqual(out.files.length, 1);
});

test('publishTheme: a stylesheet declaring a font gets its sized fallback face, and the family is listed', () => {
  const inter = require('fs').readFileSync(path.join(__dirname, '..', 'themes', 'launch', 'fonts', 'inter-latin-variable.woff2'));
  const withFont = theme({
    styles: [{ id: 'fonts', src: 'css/fonts.css', scope: 'global', theme: 'senda' }],
    fonts: [],
    scripts: [],
    tokens: { 'font-body': 'Inter, sans-serif' },
    files: new Map([['senda/fonts/inter.woff2', inter], ['senda/css/fonts.css', Buffer.from('@font-face { font-family: "Inter"; font-display: optional; src: url("../fonts/inter.woff2") format("woff2"); }')]]),
  });
  const out = publishTheme(withFont);
  assert.deepStrictEqual(out.fontFamilies, ['Inter']);
  assert.match(text(byPath(out, /fonts-/)), /src: url\("\.\.\/fonts\/inter-[0-9a-f]{10}\.woff2"\)[^]*@font-face \{ font-family: "Inter Fallback"; font-weight: 1 549; src: local\("Arial"\)[^]*\n\}\n$/);
  assert.deepStrictEqual(publishTheme(theme()).fontFamilies, [], 'a font file it cannot read: no fallback');
});
