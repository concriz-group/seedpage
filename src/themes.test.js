'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { loadTheme, THEMES_DIR } = require('./themes');
const { resolveTheme, ThemeError } = require('./theme-manifest');
const { publishTheme } = require('./theme-output');

function tempThemes(tree) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'themes-'));
  for (const [rel, content] of Object.entries(tree)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), content);
  }
  return dir;
}

test('loadTheme: reads the manifest and every file of the theme folder', () => {
  const dir = tempThemes({
    'demo/theme.json': JSON.stringify({ name: 'demo' }),
    'demo/css/base.css': '.a{}',
    'demo/fonts/x.woff2': 'F',
  });
  const theme = loadTheme('demo', dir);
  assert.strictEqual(theme.manifest.name, 'demo');
  assert.deepStrictEqual([...theme.files.keys()].sort(), ['css/base.css', 'fonts/x.woff2']);
  assert.ok(Buffer.isBuffer(theme.files.get('css/base.css')));
});

test('loadTheme: unknown themes list the installed ones; broken JSON is invalid', () => {
  const dir = tempThemes({ 'demo/theme.json': '{ nope', 'other/theme.json': '{}' });
  assert.throws(() => loadTheme('ghost', dir), (e) => e instanceof ThemeError && e.code === 'unknown_theme' && e.params.installed === 'demo, other');
  assert.throws(() => loadTheme('../demo', dir), (e) => e.code === 'unknown_theme');
  assert.throws(() => loadTheme('demo', dir), (e) => e.code === 'invalid_manifest');
  assert.throws(() => loadTheme('x', path.join(dir, 'missing')), (e) => e.params.installed === '');
});

test('base theme: ships with SeedPage, resolves and publishes nothing', () => {
  const theme = resolveTheme('base', (name) => loadTheme(name, THEMES_DIR));
  assert.deepStrictEqual([theme.styles, theme.scripts, theme.fonts], [[], [], []]);
  assert.deepStrictEqual(publishTheme(theme).files, []);
});

test('senda theme: ships with SeedPage, validates and publishes every file it references', () => {
  const theme = resolveTheme('senda', (name) => loadTheme(name, THEMES_DIR));
  assert.deepStrictEqual(theme.chain, ['base', 'senda']);
  assert.strictEqual(theme.navCollapse, 'lg');
  const out = publishTheme(theme);
  const paths = out.files.map((f) => f.path);
  assert.ok(paths.some((p) => /\/assets\/theme\/senda\/fonts\/asar-latin-400-normal-[0-9a-f]{10}\.woff2$/.test(p)));
  assert.ok(paths.some((p) => /\/assets\/theme\/senda\/images\/instagram-[0-9a-f]{10}\.svg$/.test(p)));
  const chrome = out.files.find((f) => f.path === out.byEntry['styles:chrome'].path).content.toString();
  assert.match(chrome, /^@layer theme\.base \{/);
  const sheetDir = require('path').posix.dirname(out.byEntry['styles:chrome'].path);
  const refs = [...chrome.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]).filter((r) => !r.startsWith('data:'));
  assert.ok(refs.length > 0);
  for (const ref of refs) assert.ok(paths.includes(require('path').posix.join(sheetDir, ref.split(/[?#]/)[0])), ref);
});

test('seedpage theme: the brand over launch, keeping its variants and its font', () => {
  const theme = resolveTheme('seedpage', (name) => loadTheme(name, THEMES_DIR));
  assert.deepStrictEqual(theme.chain, ['base', 'clean', 'launch', 'seedpage']);
  for (const v of ['product']) assert.ok(theme.variants.hero.includes(v));
  assert.ok(theme.variants.cards.includes('features'));
  assert.strictEqual(theme.tokens['color-brand'], '#1f9d55', 'the logo green');
  assert.deepStrictEqual(theme.palettes.map((p) => p.name), ['seedpage']);
  const paths = publishTheme(theme).files.map((f) => f.path);
  assert.ok(paths.some((p) => /\/assets\/theme\/launch\/fonts\/inter-latin-variable-[0-9a-f]{10}\.woff2$/.test(p)), 'Inter from launch');
  assert.ok(paths.some((p) => /\/assets\/theme\/seedpage\/css\/seedpage-[0-9a-f]{10}\.css$/.test(p)));
});

test('shipped themes preload no font: a preloaded font takes the bandwidth of the page\'s main image', () => {
  const preloading = fs.readdirSync(THEMES_DIR)
    .filter((name) => fs.existsSync(path.join(THEMES_DIR, name, 'theme.json')))
    .filter((name) => resolveTheme(name, loadTheme).fonts.some((font) => font.preload && font.theme === name));
  assert.deepStrictEqual(preloading, []);
});

test('shipped themes show their fonts with font-display: optional, so a late font never moves the page', () => {
  const swapping = fs.readdirSync(THEMES_DIR).flatMap((name) => {
    const css = path.join(THEMES_DIR, name, 'css');
    return fs.existsSync(css) ? fs.readdirSync(css).filter((f) => f.endsWith('.css')).map((f) => path.join(name, 'css', f)) : [];
  }).filter((rel) => [...fs.readFileSync(path.join(THEMES_DIR, rel), 'utf8').matchAll(/font-display:\s*([a-z]+)/g)].some((m) => m[1] !== 'optional'));
  assert.deepStrictEqual(swapping, []);
});
