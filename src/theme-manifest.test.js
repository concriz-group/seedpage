'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { resolveTheme, ThemeError } = require('./theme-manifest');

const bytes = (s = 'x') => Buffer.from(s);

function loader(themes) {
  return (name) => {
    const t = themes[name];
    if (!t) throw new ThemeError('unknown_theme', { theme: name });
    return { manifest: t.manifest, files: new Map(Object.entries(t.files || {}).map(([k, v]) => [k, bytes(v)])) };
  };
}

const valid = {
  name: 'child',
  version: '1.0.0',
  extends: 'parent',
  tokens: { 'color-fg': '#202020' },
  grid: { use: 'tailwind', breakpoints: { xl: '1280px' } },
  variants: { teaser: ['highlight'], fragment: ['sticky'] },
  fonts: [{ id: 'sans', src: 'fonts/sans.woff2', preload: true }],
  styles: [
    { id: 'base', src: 'css/base.css' },
    { id: 'article', src: 'css/article.css', templates: ['article'] },
    { id: 'cards', src: 'css/cards.css', blocks: ['cards'] },
    { id: 'lightbox', src: 'css/lightbox.css', optional: true },
  ],
  scripts: [{ id: 'menu', src: 'js/menu.js', load: 'async', position: 'body-end' }],
};
const files = { 'fonts/sans.woff2': 'f', 'css/base.css': 'a', 'css/article.css': 'b', 'css/cards.css': 'c', 'css/lightbox.css': 'd', 'js/menu.js': 'e' };
const parent = {
  manifest: {
    name: 'parent',
    tokens: { 'color-fg': '#000', radius: '0' },
    variants: { teaser: ['quiet', 'highlight'] },
    styles: [{ id: 'base', src: 'css/p-base.css' }, { id: 'print', src: 'css/print.css', media: 'print' }],
  },
  files: { 'css/p-base.css': 'p', 'css/print.css': 'q' },
};

const codeOf = (fn) => {
  try {
    fn();
  } catch (err) {
    assert.ok(err instanceof ThemeError, String(err));
    return [err.code, err.params];
  }
  return null;
};
const build = (manifest, extra = {}) => loader({ child: { manifest, files }, parent, ...extra });

test('resolveTheme: extends merges parent first and a child entry replaces the parent entry in place', () => {
  const theme = resolveTheme('child', build(valid));
  assert.deepStrictEqual(theme.chain, ['parent', 'child']);
  assert.deepStrictEqual(theme.tokens, { 'color-fg': '#202020', radius: '0' });
  assert.deepStrictEqual(theme.variants, { teaser: ['quiet', 'highlight'], fragment: ['sticky'] });
  assert.deepStrictEqual(theme.grid, { use: 'tailwind', breakpoints: { xl: '1280px' } });
  assert.deepStrictEqual(theme.styles.map((s) => [s.id, s.theme, s.src]), [
    ['base', 'child', 'css/base.css'],
    ['print', 'parent', 'css/print.css'],
    ['article', 'child', 'css/article.css'],
    ['cards', 'child', 'css/cards.css'],
    ['lightbox', 'child', 'css/lightbox.css'],
  ]);
  assert.deepStrictEqual(theme.scripts[0], { id: 'menu', src: 'js/menu.js', load: 'async', position: 'body-end', scope: 'global', theme: 'child' });
  assert.deepStrictEqual(theme.styles[2].scope, 'templates');
  assert.deepStrictEqual(theme.styles[2].templates, ['article']);
  assert.ok(theme.files.get('parent/css/print.css'));
});

test('resolveTheme: entry defaults', () => {
  const theme = resolveTheme('parent', build(valid));
  assert.deepStrictEqual(theme.styles[0], { id: 'base', src: 'css/p-base.css', media: 'all', preload: false, scope: 'global', theme: 'parent' });
  assert.strictEqual(theme.navCollapse, null);
  assert.strictEqual(theme.version, null);
  assert.strictEqual(theme.grid, 'bootstrap');
});

test('resolveTheme: configuration errors stop the build with a code', () => {
  const cases = [
    [{ ...valid, name: 'other' }, 'invalid_manifest'],
    [{ ...valid, styles: 'nope' }, 'invalid_manifest'],
    [{ ...valid, palettes: {} }, 'invalid_manifest'],
    [{ ...valid, palettes: [{ name: 'Bad', label: {}, tokens: {} }] }, 'invalid_manifest'],
    [{ ...valid, palettes: [{ name: 'a', label: {}, tokens: { radius: '0' } }] }, 'invalid_manifest'],
    [{ ...valid, palettes: [{ name: 'a', label: {}, tokens: { 'color-fg': 'red' } }] }, 'invalid_manifest'],
    [{ ...valid, palettes: [null] }, 'invalid_manifest'],
    [{ ...valid, contrast: [['color-fg', 'color-bg']] }, 'invalid_manifest'],
    [{ ...valid, styles: [{ id: 'Bad Id', src: 'css/base.css' }] }, 'invalid_manifest'],
    [{ ...valid, styles: [{ id: 'x', src: 'css/base.css', blocks: ['cards'], optional: true }] }, 'invalid_manifest'],
    [{ ...valid, scripts: [{ id: 'x', src: 'js/menu.js', load: 'eager' }] }, 'invalid_manifest'],
    [{ ...valid, fonts: [{ id: 'x', src: 'fonts/sans.ttf' }] }, 'invalid_manifest'],
    [{ ...valid, styles: [{ id: 'x', src: 'css/missing.css' }] }, 'missing_file'],
    [{ ...valid, styles: [{ id: 'x', src: '../other/x.css' }] }, 'file_outside_theme'],
    [{ ...valid, styles: [{ id: 'x', src: 'https://cdn.example/x.css' }] }, 'external_reference'],
    [{ ...valid, styles: [{ id: 'x', src: '/abs.css' }] }, 'external_reference'],
    [{ ...valid, styles: [{ id: 'x', src: 'css/base.css' }, { id: 'x', src: 'css/cards.css' }] }, 'duplicate_id'],
    [{ ...valid, styles: [{ id: 'x', src: 'css/base.css', blocks: ['nope'] }] }, 'unknown_block'],
    [{ ...valid, variants: [] }, 'invalid_manifest'],
    [{ ...valid, variants: { teaser: ['Bad Name'] } }, 'invalid_manifest'],
    [{ ...valid, variants: { nope: ['x'] } }, 'unknown_block'],
    [{ ...valid, grid: 12 }, 'invalid_manifest'],
    [{ ...valid, grid: { use: 'bootstrap', breakpoints: 'wide' } }, 'invalid_manifest'],
  ];
  for (const [manifest, code] of cases) {
    const result = codeOf(() => resolveTheme('child', build(manifest)));
    assert.ok(result, code);
    assert.strictEqual(result[0], code, JSON.stringify(manifest.styles || manifest));
    assert.strictEqual(result[1].theme, 'child');
  }
});

test('resolveTheme: unknown themes and extends cycles are errors', () => {
  assert.deepStrictEqual(codeOf(() => resolveTheme('ghost', build(valid))), ['unknown_theme', { theme: 'ghost' }]);
  const a = { manifest: { name: 'a', extends: 'b' } };
  const b = { manifest: { name: 'b', extends: 'a' } };
  assert.deepStrictEqual(codeOf(() => resolveTheme('a', loader({ a, b }))), ['extends_cycle', { theme: 'a', chain: ['a', 'b', 'a'] }]);
});

test('resolveTheme: template scopes accept any name', () => {
  const theme = resolveTheme('child', build({ ...valid, styles: [{ id: 'x', src: 'css/base.css', templates: ['whatever'] }] }));
  assert.deepStrictEqual(theme.styles.find((s) => s.id === 'x').templates, ['whatever']);
});

const withComponents = (components, extra = {}) => build({ ...valid, components, ...extra });

test('components: a theme declares derived components; a child replaces a parent declaration', () => {
  const parentWith = { ...parent, manifest: { ...parent.manifest, components: { 'big-cta': { extends: 'cta', variants: ['big'] } } } };
  const theme = resolveTheme('child', loader({
    child: { manifest: { ...valid, components: { 'article-teaser': { extends: 'teaser', variants: ['featured'], defaults: { action: 'Read more' } }, 'big-cta': { extends: 'cta', variants: ['huge'] } } }, files },
    parent: parentWith,
  }));
  assert.deepStrictEqual(theme.components, {
    'big-cta': { extends: 'cta', variants: ['huge'], defaults: {} },
    'article-teaser': { extends: 'teaser', variants: ['featured'], defaults: { action: 'Read more' } },
  });
});

test('components: blocks scopes may name derived components', () => {
  const theme = resolveTheme('child', withComponents(
    { 'article-teaser': { extends: 'teaser' } },
    { styles: [{ id: 'at', src: 'css/base.css', blocks: ['article-teaser'] }] }
  ));
  assert.deepStrictEqual(theme.styles.find((s) => s.id === 'at').blocks, ['article-teaser']);
});

test('components: invalid declarations stop the build', () => {
  const cases = [
    [{ x: { extends: 'nope' } }, 'unknown_component'],
    [{ a: { extends: 'b' }, b: { extends: 'a' } }, 'invalid_manifest'],
    [{ x: { extends: 'Not An Id' } }, 'invalid_manifest'],
    [{ teaser: { extends: 'cta' } }, 'invalid_manifest'],
    [{ 'Bad Name': { extends: 'cta' } }, 'invalid_manifest'],
    [{ x: { extends: 'cta', defaults: { action: 'Go' } } }, 'invalid_manifest'],
    [{ x: { extends: 'teaser', variants: 'featured' } }, 'invalid_manifest'],
  ];
  for (const [components, code] of cases) {
    const result = codeOf(() => resolveTheme('child', withComponents(components)));
    assert.ok(result, JSON.stringify(components));
    assert.strictEqual(result[0], code, JSON.stringify(components));
  }
});

test('components: a theme component may extend another one, in several steps', () => {
  const theme = resolveTheme('child', withComponents({ 'trip-teaser': { extends: 'teaser', variants: ['wide'] }, 'alps-teaser': { extends: 'trip-teaser' } }));
  assert.deepStrictEqual(theme.components['alps-teaser'], { extends: 'trip-teaser', variants: [], defaults: {} }, 'kept as declared; resolved where used');
});

test('components: a component folder stylesheet becomes a block-scoped style of the theme', () => {
  const theme = resolveTheme('child', (name) => {
    const loaded = withComponents({ 'trip-teaser': { extends: 'teaser' } })(name);
    return name === 'child' ? { ...loaded, files: new Map(loaded.files).set('components/trip-teaser/trip-teaser.css', Buffer.from('.trip-teaser{}')).set('components/teaser/teaser.css', Buffer.from('.teaser{}')).set('components/x/y.css', Buffer.from('')) } : loaded;
  });
  const styles = theme.styles.filter((s) => s.id.startsWith('component-'));
  assert.deepStrictEqual(styles.map((s) => [s.id, s.src, s.blocks]), [
    ['component-teaser', 'components/teaser/teaser.css', ['teaser']],
    ['component-trip-teaser', 'components/trip-teaser/trip-teaser.css', ['trip-teaser']],
  ]);
});

test('resolveTheme: the color combinations of the last theme that has them, the contrast pairs of every one', () => {
  const palettes = [{ name: 'green', label: { en: 'Green' }, tokens: { 'color-primary': '#225522' } }];
  const withParent = { ...parent, manifest: { ...parent.manifest, palettes: [{ name: 'p', label: {}, tokens: {} }], contrast: [['color-fg', 'color-bg', 4.5]] } };
  const theme = resolveTheme('child', build({ ...valid, palettes, contrast: [['#ffffff', 'color-primary', 3]] }, { parent: withParent }));
  assert.deepStrictEqual(theme.palettes, palettes);
  assert.deepStrictEqual(theme.contrast, [['color-fg', 'color-bg', 4.5], ['#ffffff', 'color-primary', 3]]);
  assert.deepStrictEqual(resolveTheme('child', build(valid)).palettes, []);
});
