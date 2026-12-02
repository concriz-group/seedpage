'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { selectEntries, headTags, bodyEndTags } = require('./theme-assets');

const theme = {
  fonts: [{ id: 'sans', src: 'f.woff2', preload: true }, { id: 'serif', src: 'g.woff2', preload: false }],
  styles: [
    { id: 'base', scope: 'global', media: 'all', preload: true },
    { id: 'article', scope: 'templates', templates: ['article'], media: 'all', preload: false },
    { id: 'cards', scope: 'blocks', blocks: ['cards', 'list-pages'], media: 'all', preload: false },
    { id: 'lightbox', scope: 'optional', media: 'all', preload: false },
    { id: 'print', scope: 'global', media: 'print', preload: false },
  ],
  scripts: [
    { id: 'menu', scope: 'global', load: 'module', position: 'head' },
    { id: 'maps', scope: 'optional', load: 'async', position: 'body-end' },
  ],
};
const ids = (list) => list.map((e) => e.id);

test('selectEntries: a plain page gets only global entries', () => {
  const sel = selectEntries(theme, { template: 'page', blocks: ['text'], optional: {} });
  assert.deepStrictEqual(ids(sel.styles), ['base', 'print']);
  assert.deepStrictEqual(ids(sel.scripts), ['menu']);
  assert.deepStrictEqual(ids(sel.fonts), ['sans']);
  assert.deepStrictEqual(sel.warnings, []);
});

test('selectEntries: template, block and opted-in entries join, in manifest order', () => {
  const sel = selectEntries(theme, {
    template: 'article',
    blocks: ['list-pages'],
    optional: { styles: ['lightbox'], scripts: ['maps'] },
  });
  assert.deepStrictEqual(ids(sel.styles), ['base', 'article', 'cards', 'lightbox', 'print']);
  assert.deepStrictEqual(ids(sel.scripts), ['menu', 'maps']);
});

test('selectEntries: opting into an unknown or non-optional id warns', () => {
  const sel = selectEntries(theme, { template: 'page', blocks: [], optional: { styles: ['cards', 'nope'], scripts: ['menu'] } });
  assert.deepStrictEqual(ids(sel.styles), ['base', 'print']);
  assert.deepStrictEqual(sel.warnings, [
    { code: 'unknown_theme_entry', id: 'cards', kind: 'styles' },
    { code: 'unknown_theme_entry', id: 'nope', kind: 'styles' },
    { code: 'unknown_theme_entry', id: 'menu', kind: 'scripts' },
  ]);
});

const published = {
  'fonts:sans': { path: '/f.woff2', integrity: 'sha256-F' },
  'styles:base': { path: '/base.css', integrity: 'sha256-B' },
  'styles:print': { path: '/print.css', integrity: 'sha256-P' },
  'scripts:menu': { path: '/menu.js', integrity: 'sha256-M' },
  'scripts:maps': { path: '/maps.js', integrity: 'sha256-X' },
};

test('headTags: font and style preloads, stylesheets with integrity and media, head scripts', () => {
  const sel = selectEntries(theme, { template: 'page', blocks: [], optional: { scripts: ['maps'] } });
  const html = headTags(sel, published);
  assert.deepStrictEqual(html.split('\n'), [
    '<link rel="preload" href="/f.woff2" as="font" type="font/woff2" crossorigin integrity="sha256-F">',
    '<link rel="preload" href="/base.css" as="style" integrity="sha256-B">',
    '<link rel="stylesheet" href="/base.css" integrity="sha256-B">',
    '<link rel="stylesheet" href="/print.css" integrity="sha256-P" media="print">',
    '<script type="module" src="/menu.js" integrity="sha256-M"></script>',
  ]);
  assert.strictEqual(bodyEndTags(sel, published), '<script async src="/maps.js" integrity="sha256-X"></script>');
});
