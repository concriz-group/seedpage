'use strict';

/**
 * Builds /styles.css: SeedPage's neutral floor, the grid of the theme's CSS
 * framework, the CSS of the components a build used, and the token values of
 * the theme and of the site's `theme` tab.
 *
 * Everything is a token, defaults are deliberately neutral and no strong
 * aesthetic value is hardcoded. An empty theme must still be readable.
 */

const { gridCss } = require('./grid-adapters');
const { fontTokensWithFallbacks } = require('./font-fallbacks');
const { COMPONENTS, componentCss } = require('./components');
const { DEFAULT_TOKENS } = require('./design-tokens');
const { readableOn } = require('./color-contrast');

// Conservative defaults: a floor, not a style.
const BASE = `
*, *::before, *::after { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-fg);
  font-family: var(--font-body);
  font-size: clamp(1rem, 0.96rem + 0.2vw, 1.125rem);
  line-height: 1.6;
}

h1, h2, h3, h4 {
  font-family: var(--font-heading);
  line-height: 1.15;
  text-wrap: balance;
  margin: 0 0 0.5em;
}

h1 { font-size: clamp(1.9rem, 1.5rem + 2vw, 3rem); }
h2 { font-size: clamp(1.4rem, 1.2rem + 1vw, 2rem); margin-top: 1.6em; }
h3 { font-size: 1.2rem; margin-top: 1.4em; }

p, ul, ol { margin: 0 0 1em; }

/* short reading measure only for running text; blocks control their own width */
.text > p, .text > ul, .text > ol { max-width: var(--measure); }

a { color: var(--color-primary); text-decoration-thickness: 1px; text-underline-offset: 2px; }

img { max-width: 100%; height: auto; display: block; }

:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* editors write content, not accessibility: the floor comes from here */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

.button {
  display: inline-block;
  padding: 0.6em 1.2em;
  background: var(--color-primary);
  color: var(--color-on-primary);
  border-radius: var(--radius);
  text-decoration: none;
  font-weight: 600;
}

.button:hover { filter: brightness(0.92); }

/* text for screen readers and search engines only: a search label, a card link's title */
.visually-hidden {
  position: absolute; width: 1px; height: 1px;
  padding: 0; margin: -1px; overflow: hidden;
  clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
`;

const LAYOUT = `
.page-root { overflow-x: clip; }
/* each piece's own width is its layout's (feature 036); the root's row is the grid's (grid-adapters.js) */
.container--width-content, .fragment--width-content { max-width: calc(var(--max-width) + 2 * var(--space)); margin-inline: auto; padding-inline: var(--space); }
/* a band or an edge-to-edge piece inside another container reaches the screen's edges, as its layout asks */
:is(.container, .fragment) :is(.container--width-band, .container--width-full, .fragment--width-band, .fragment--width-full) { width: 100vw; margin-inline: calc(50% - 50vw); }
main { padding-block: var(--space-lg); }
.container, .fragment { container-type: inline-size; }
`;

/** A container's background is one of the theme's colours: `container--bg-<colour>`. */
function backgroundsCss(tokens) {
  return Object.keys(tokens)
    .filter((key) => key.startsWith('color-'))
    .map((key) => `.container--bg-${key.slice('color-'.length)} { background: var(--${key}); }`)
    .join('\n');
}

const LAYER_ORDER = '@layer core.base, core.grid, core.blocks, theme.base, theme.templates, theme.blocks, site;';

function tokensCss(tokens = {}) {
  const lines = Object.entries(tokens).map(([k, v]) => `  --${k}: ${v};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

const layer = (name, ...parts) => {
  const body = parts.filter(Boolean).join('\n').trim();
  return body ? `@layer ${name} {\n${body}\n}` : '';
};

const hasKeys = (o) => Object.keys(o || {}).length > 0;

/**
 * Tokens computed from the others, so a color any theme, palette or site picks
 * stays readable: the accent as text on the page background.
 */
function derivedTokens(tokens) {
  return { 'color-accent-text': readableOn(tokens['color-accent'] || tokens['color-primary'], tokens['color-bg'], 4.5) };
}

/**
 * buildStylesheet({ theme, themeTokens, grid, blocksUsed, navBreakpoint, fontFamilies }) -> CSS
 * `theme` is the site's token tab, which wins over the installed theme's tokens.
 */
function buildStylesheet({ theme: siteTokens = {}, themeTokens: ownTokens = {}, grid = null, blocksUsed = [], navBreakpoint = null, fontFamilies = [] } = {}) {
  // the theme's fonts are followed by their sized fallbacks wherever a font stack names them
  const theme = fontTokensWithFallbacks(siteTokens, fontFamilies);
  const themeTokens = fontTokensWithFallbacks(ownTokens, fontFamilies);
  const used = [...new Set(blocksUsed)].sort();
  const blocks = used
    .map((name) => componentCss(name, { navBreakpoint }))
    .filter(Boolean)
    .join('\n');

  const unknown = used.filter((n) => !(n in COMPONENTS) && n !== 'fragment');

  const css = [
    '/* generated by SeedPage, do not edit. */',
    LAYER_ORDER,
    layer('core.base', tokensCss(DEFAULT_TOKENS), BASE, LAYOUT, backgroundsCss({ ...DEFAULT_TOKENS, ...themeTokens, ...theme })),
    layer('core.grid', grid ? gridCss(grid) : ''),
    layer('core.blocks', blocks),
    hasKeys(themeTokens) ? layer('theme.base', tokensCss(themeTokens)) : '',
    layer('site', hasKeys(theme) ? tokensCss(theme) : '', tokensCss(derivedTokens({ ...DEFAULT_TOKENS, ...themeTokens, ...theme }))),
    unknown.length ? `/* blocks without styles: ${unknown.join(', ')} */` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return css.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** Block types used by a tree, including inside fragments; options add derived names and `type--variant`. */
function collectBlockTypes(tree, into = new Set(), { derived = false, variants = false } = {}) {
  const walk = (blocks) => {
    for (const b of blocks || []) {
      into.add(b.type);
      if (derived) for (const name of b.chain || (b.derived ? [b.derived] : [])) into.add(name);
      if (variants) for (const v of b.variants || []) into.add(`${b.type}--${v}`);
      if (b.resolved?.blocks) walk(b.resolved.blocks);
    }
  };
  for (const r of tree.regions || []) walk(r.blocks);
  return into;
}

module.exports = { buildStylesheet, collectBlockTypes, tokensCss, DEFAULT_TOKENS };
