'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadTheme } = require('./themes');
const { resolveTheme } = require('./theme-manifest');
const { DEFAULT_TOKENS } = require('./design-tokens');
const { contrastRatio } = require('./color-contrast');

const THEMES = fs.readdirSync(path.join(__dirname, '..', 'themes')).filter((name) => fs.existsSync(path.join(__dirname, '..', 'themes', name, 'theme.json')));

for (const name of THEMES) {
  const theme = resolveTheme(name, loadTheme);
  if (!theme.palettes.length) continue;
  test(`theme ${name}: every color combination keeps its text readable`, () => {
    const own = Object.fromEntries(Object.entries(theme.palettes[0].tokens).map(([k]) => [k, theme.tokens[k]]));
    assert.deepStrictEqual(theme.palettes[0].tokens, own, 'the first combination is the theme\'s own colors');
    const failing = [];
    for (const palette of theme.palettes) {
      assert.ok(palette.label.en && palette.label['pt-BR'], `${palette.name}: a name in each language`);
      const tokens = { ...DEFAULT_TOKENS, ...theme.tokens, ...palette.tokens };
      const value = (x) => (x.startsWith('#') ? x : tokens[x]);
      for (const [fg, bg, min] of theme.contrast) {
        const ratio = contrastRatio(value(fg), value(bg));
        if (ratio < min) failing.push(`${palette.name}: ${fg} on ${bg} ${ratio.toFixed(2)} < ${min}`);
      }
    }
    assert.deepStrictEqual(failing, []);
  });
}
