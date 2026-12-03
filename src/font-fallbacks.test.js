'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { fontFaces, fallbackFace, fallbackFaces, withFallbacks, fontTokensWithFallbacks } = require('./font-fallbacks');

const inter = fs.readFileSync(path.join(__dirname, '..', 'themes', 'launch', 'fonts', 'inter-latin-variable.woff2'));
const CSS = `@font-face { font-family: "Inter"; font-style: normal; font-weight: 100 900; font-display: optional; src: url("../fonts/inter.woff2") format("woff2"); }
@font-face { font-family: "Inter"; font-style: italic; src: url("../fonts/inter-italic.woff2") format("woff2"); }
@font-face { font-family: Inter; font-weight: 700; src: url(../fonts/inter-bold.woff2); }
@font-face { font-family: "Broken"; src: url("../fonts/broken.woff2"); }`;

test('fontFaces: each face with its family, style and first file', () => {
  assert.deepStrictEqual(fontFaces(CSS).map((f) => [f.family, f.style, f.src]), [
    ['Inter', 'normal', '../fonts/inter.woff2'],
    ['Inter', 'italic', '../fonts/inter-italic.woff2'],
    ['Inter', 'normal', '../fonts/inter-bold.woff2'],
    ['Broken', 'normal', '../fonts/broken.woff2'],
  ]);
});

test('fallbackFace: a local Arial scaled to the font\'s letter width, its line metrics in that scale', () => {
  const arialLike = { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, xWidthAvg: 904 };
  assert.strictEqual(fallbackFace('Like Arial', arialLike),
    '@font-face { font-family: "Like Arial Fallback"; src: local("Arial"), local("ArialMT"); size-adjust: 100.00%; ascent-override: 90.53%; descent-override: 21.19%; line-gap-override: 3.27%; }');
  const wide = fallbackFace('Wide', { ...arialLike, xWidthAvg: 1808 });
  assert.match(wide, /size-adjust: 200\.00%; ascent-override: 45\.26%/);
  assert.match(fallbackFace('Old Style', { unitsPerEm: 2048, ascent: 1825, descent: -443, lineGap: 87, xWidthAvg: 819 }, { serif: true }), /local\("Times New Roman"\), local\("TimesNewRomanPSMT"\); size-adjust: 100\.00%/);
});

test('fallbackFaces: one per family, from its first upright face; a file it cannot read gets none', () => {
  const read = [];
  const { css, families } = fallbackFaces(CSS, (src) => {
    read.push(src);
    return src.endsWith('inter.woff2') ? inter : src.endsWith('broken.woff2') ? Buffer.from('nope') : null;
  });
  assert.deepStrictEqual(families, ['Inter']);
  assert.deepStrictEqual(read, ['../fonts/inter.woff2', '../fonts/broken.woff2']);
  assert.match(css, /^@font-face \{ font-family: "Inter Fallback"; src: local\("Arial"\)[^}]*size-adjust: 107\.30%;/);
});

test('fallbackFaces: a family the theme\'s tokens stack before the generic serif falls back to Times New Roman', () => {
  const { css } = fallbackFaces(CSS, () => inter, { 'font-heading': '"Inter", Georgia, serif', 'color-fg': '#000' });
  assert.match(css, /"Inter Fallback"; src: local\("Times New Roman"\)/);
  assert.match(fallbackFaces(CSS, () => inter, { 'font-body': 'Inter, sans-serif' }).css, /local\("Arial"\)/);
});

test('withFallbacks: each family\'s fallback right after it, once, and nothing else changed', () => {
  assert.strictEqual(withFallbacks('Inter, system-ui, sans-serif', ['Inter']), 'Inter, "Inter Fallback", system-ui, sans-serif');
  assert.strictEqual(withFallbacks('"Source Sans 3", Asar, serif', ['source sans 3', 'Asar']), '"Source Sans 3", "Source Sans 3 Fallback", Asar, "Asar Fallback", serif');
  assert.strictEqual(withFallbacks('Inter, "Inter Fallback", sans-serif', ['Inter']), 'Inter, "Inter Fallback", sans-serif');
  assert.strictEqual(withFallbacks('Georgia, serif', ['Inter']), 'Georgia, serif');
  assert.strictEqual(withFallbacks('inherit', []), 'inherit');
});

test('fontTokensWithFallbacks: only the font tokens', () => {
  assert.deepStrictEqual(fontTokensWithFallbacks({ 'font-body': 'Inter, sans-serif', 'color-fg': 'Inter' }, ['Inter']), { 'font-body': 'Inter, "Inter Fallback", sans-serif', 'color-fg': 'Inter' });
  assert.deepStrictEqual(fontTokensWithFallbacks(undefined, ['Inter']), {});
});
