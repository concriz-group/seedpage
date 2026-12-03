'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { gridOf } = require('./grid-adapters');
const { buildStylesheet, collectBlockTypes, DEFAULT_TOKENS } = require('./styles');
const { COMPONENTS } = require('./components');

test('site theme overrides defaults and keeps the rest', () => {
  const css = buildStylesheet({ theme: { 'color-primary': '#8B1E3F', 'font-body': 'Georgia' } });
  assert.match(css, /--color-primary: #8B1E3F;/);
  assert.match(css, /--font-body: Georgia;/);
  assert.match(css, /--color-bg: #ffffff;/); // not set: falls back to the floor
});

test('empty theme still yields a usable stylesheet', () => {
  const css = buildStylesheet({});
  for (const token of Object.keys(DEFAULT_TOKENS)) {
    assert.ok(css.includes(`--${token}:`), `missing ${token}`);
  }
});

test('only CSS for used blocks is included', () => {
  const css = buildStylesheet({ blocksUsed: ['text', 'cards'] });
  assert.match(css, /\.cards \{/);
  assert.ok(!css.includes('.accordion'));
  assert.ok(!css.includes('.gallery'));
});

test('block without styles becomes a comment, not an error', () => {
  const css = buildStylesheet({ blocksUsed: ['unknown-block'] });
  assert.match(css, /blocks without styles: unknown-block/);
});

test('the theme\'s grid and the container backgrounds are part of the stylesheet', () => {
  const css = buildStylesheet({ grid: gridOf({ use: 'bootstrap', breakpoints: { md: '832px' } }), themeTokens: { 'color-dark': '#202020' } });
  assert.match(css, /\.row \{ display: flex;/);
  assert.match(css, /@media \(min-width: 832px\) \{\n  \.col-md-1 \{/);
  assert.match(css, /\.container--bg-dark \{ background: var\(--color-dark\); \}/);
  assert.doesNotMatch(buildStylesheet({}), /\.row \{/);
});

test('accessibility floor is always present', () => {
  const css = buildStylesheet({});
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
});

test('collects blocks including inside fragments', () => {
  const tree = {
    regions: [
      {
        name: 'main',
        blocks: [
          { type: 'text' },
          { type: 'fragment', resolved: { blocks: [{ type: 'cta' }] } },
        ],
      },
    ],
  };
  const used = [...collectBlockTypes(tree)].sort();
  assert.deepStrictEqual(used, ['cta', 'fragment', 'text']);
});

test('CSS has no repeated blank lines or template leftovers', () => {
  const css = buildStylesheet({ blocksUsed: ['hero', 'cards'] });
  assert.ok(!/\n{3,}/.test(css));
  assert.ok(!css.includes('undefined'));
});

test('containers and fragments are size containers, so blocks respond to their width', () => {
  assert.match(buildStylesheet({}), /\.container, \.fragment \{ container-type: inline-size; \}/);
});

test('no block style depends on the screen width', () => {
  for (const [name, c] of Object.entries(COMPONENTS)) {
    if (name === 'nav') continue; // the site menu collapses by screen width on purpose
    assert.doesNotMatch(String(c.css), /@media/, name);
  }
});

test('hero switches to two columns by the width of its region', () => {
  assert.match(COMPONENTS.hero.css, /@container \(min-width: 46rem\)/);
});

const layerBody = (css, name) => {
  const start = css.indexOf(`@layer ${name} {`);
  if (start < 0) return null;
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') depth -= 1;
    if (depth === 0) return css.slice(start, i + 1);
  }
  return null;
};

test('layers: the order is declared before any rule', () => {
  const css = buildStylesheet({});
  const statement = '@layer core.base, core.grid, core.blocks, theme.base, theme.templates, theme.blocks, site;';
  assert.ok(css.indexOf(statement) >= 0);
  assert.ok(css.indexOf(statement) < css.indexOf('{'));
});

test('layers: SeedPage sections live in their own layers', () => {
  const css = buildStylesheet({ grid: gridOf('tailwind'), blocksUsed: ['cards'] });
  assert.match(layerBody(css, 'core.base'), /--color-fg: #1a1a1a;[\s\S]*:focus-visible/);
  assert.match(layerBody(css, 'core.grid'), /\.grid-cols-12/);
  assert.match(layerBody(css, 'core.blocks'), /\.cards \{/);
  assert.match(layerBody(css, 'site'), /^@layer site \{\s*:root \{\s*--color-accent-text: #[0-9a-f]{6};\s*\}\s*\}$/);
  assert.strictEqual(layerBody(css, 'theme.base'), null);
});

test('layers: theme tokens and site tokens get their own layers, site last', () => {
  const css = buildStylesheet({ theme: { 'color-fg': '#000' }, themeTokens: { 'color-fg': '#202020', 'color-accent': '#ffea00' } });
  assert.match(layerBody(css, 'theme.base'), /:root \{\s*--color-fg: #202020;\s*--color-accent: #ffea00;/);
  assert.match(layerBody(css, 'site'), /:root \{\s*--color-fg: #000;/);
  assert.match(layerBody(css, 'core.base'), /--color-fg: #1a1a1a;/);
});

test('the page root is the whole page, no hidden width, nothing wider than its column unless its layout says', () => {
  const css = buildStylesheet({ grid: gridOf('bootstrap') });
  assert.doesNotMatch(css, /\.page-root[^{]*\{[^}]*max-width/, 'widths come from spans and offsets');
  // only a container or fragment whose layout says band or full reaches the screen's edges (feature 036)
  const wide = css.split('\n').filter((line) => /100vw|50vw/.test(line));
  assert.ok(wide.length && wide.every((line) => /--width-(band|full)/.test(line)), wide.join('\n'));
  assert.match(css, /--max-width: /, 'every theme has a width to keep');
  assert.match(css, /main \{ padding-block: var\(--space-lg\); \}/, 'the main content keeps its room above and below');
});

test('styles: the visually-hidden atom is in every site\'s stylesheet, whatever components it uses', () => {
  assert.match(require('./styles').buildStylesheet({}), /\.visually-hidden \{[^}]*clip: rect\(0 0 0 0\)/);
});

test('styles: --color-accent-text is the accent made readable on the page background, whoever set the colors', () => {
  const { contrastRatio } = require('./color-contrast');
  const css = require('./styles').buildStylesheet({ themeTokens: { 'color-accent': '#c29b47', 'color-bg': '#f3efe6' }, theme: { 'color-accent': '#d4a548' } });
  const value = /--color-accent-text: (#[0-9a-f]{6});/.exec(css.slice(css.lastIndexOf('@layer site')))[1];
  assert.ok(contrastRatio(value, '#f3efe6') >= 4.5);
  assert.notStrictEqual(value, '#d4a548');
  assert.match(require('./styles').buildStylesheet({}), /--color-accent-text: #245b3a;/);
});

test('the theme\'s fonts are followed by their sized fallbacks in the font tokens, the theme\'s and the site\'s', () => {
  const css = buildStylesheet({ themeTokens: { 'font-body': 'Inter, sans-serif' }, theme: { 'font-heading': '"Inter", Georgia, serif' }, fontFamilies: ['Inter'] });
  assert.match(css, /--font-body: Inter, "Inter Fallback", sans-serif;/);
  assert.match(css, /--font-heading: "Inter", "Inter Fallback", Georgia, serif;/);
  assert.match(buildStylesheet({ themeTokens: { 'font-body': 'Inter, sans-serif' } }), /--font-body: Inter, sans-serif;/);
});
