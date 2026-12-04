'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { fontFaces, fallbackFace, fallbackFaces, headingWeight, withFallbacks, fontTokensWithFallbacks } = require('./font-fallbacks');

const inter = fs.readFileSync(path.join(__dirname, '..', 'themes', 'launch', 'fonts', 'inter-latin-variable.woff2'));
const CSS = `@font-face { font-family: "Inter"; font-style: normal; font-weight: 100 900; font-display: optional; src: url("../fonts/inter.woff2") format("woff2"); }
@font-face { font-family: "Inter"; font-style: italic; src: url("../fonts/inter-italic.woff2") format("woff2"); }
@font-face { font-family: Inter; font-weight: 700; src: url(../fonts/inter-bold.woff2); }
@font-face { font-family: "Broken"; src: url("../fonts/broken.woff2"); }`;

test('fontFaces: each face with its family, style, weights and first file', () => {
  assert.deepStrictEqual(fontFaces(CSS).map((f) => [f.family, f.style, f.weights, f.src]), [
    ['Inter', 'normal', [100, 900], '../fonts/inter.woff2'],
    ['Inter', 'italic', [400, 400], '../fonts/inter-italic.woff2'],
    ['Inter', 'normal', [700, 700], '../fonts/inter-bold.woff2'],
    ['Broken', 'normal', [400, 400], '../fonts/broken.woff2'],
  ]);
  assert.strictEqual(fontFaces('@font-face { font-family: X; font-style: oblique 10deg; src: url(x.woff2); }')[0].style, 'italic');
});

test('fallbackFace: a local Arial scaled to the font\'s letter width, its line metrics in that scale; capitals in a face of their own', () => {
  const arialLike = { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, xWidthAvg: 904, capWidthAvg: 1364 };
  assert.strictEqual(fallbackFace('Like Arial', arialLike),
    '@font-face { font-family: "Like Arial Fallback"; font-weight: 1 549; src: local("Arial"), local("ArialMT"); unicode-range: U+0-40, U+5B-10FFFF; size-adjust: 100.00%; ascent-override: 90.53%; descent-override: 21.19%; line-gap-override: 3.27%; }\n'
    + '@font-face { font-family: "Like Arial Fallback"; font-weight: 1 549; src: local("Arial"), local("ArialMT"); unicode-range: U+41-5A; size-adjust: 100.00%; ascent-override: 90.53%; descent-override: 21.19%; line-gap-override: 3.27%; }');
  const wide = fallbackFace('Wide', { ...arialLike, xWidthAvg: 1808, capWidthAvg: 2728 }).split('\n');
  assert.match(wide[0], /size-adjust: 200\.00%; ascent-override: 45\.26%/);
  assert.match(wide[1], /size-adjust: 200\.00%; ascent-override: 45\.26%/);
  assert.match(fallbackFace('Old Style', { unitsPerEm: 2048, ascent: 1825, descent: -443, lineGap: 87, xWidthAvg: 819, capWidthAvg: 1335 }, { serif: true }), /local\("Times New Roman"\), local\("TimesNewRomanPSMT"\); unicode-range: [^;]+; size-adjust: 100\.00%/);
});

test('fallbackFace: capitals sized to the font\'s capitals, never much smaller than its small letters', () => {
  const sizes = (metrics) => [...fallbackFace('C', { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, ...metrics }).matchAll(/size-adjust: ([\d.]+)%/g)].map((m) => Number(m[1]));
  assert.deepStrictEqual(sizes({ xWidthAvg: 904, capWidthAvg: 1500 }), [100, 109.97]);
  assert.deepStrictEqual(sizes({ xWidthAvg: 904, capWidthAvg: 1300 }), [100, 95.31]);
  // a capital no smaller than 92% of the small letters' scale, so it still reads as one in mixed text
  assert.deepStrictEqual(sizes({ xWidthAvg: 904, capWidthAvg: 1000 }), [100, 92]);
});

test('fallbackFace: the bold weights from the local bold, the italic from the local italic', () => {
  const boldLike = { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, xWidthAvg: 977, capWidthAvg: 1380 };
  assert.match(fallbackFace('B', boldLike, { weight: 'bold' }), /"B Fallback"; font-weight: 550 1000; src: local\("Arial Bold"\), local\("Arial-BoldMT"\); unicode-range: [^;]+; size-adjust: 100\.00%[^\n]*\n[^\n]*size-adjust: 100\.00%/);
  assert.match(fallbackFace('B', { ...boldLike, xWidthAvg: 842, capWidthAvg: 1354 }, { serif: true, style: 'italic', weight: 'bold' }), /font-style: italic; font-weight: 550 1000; src: local\("Times New Roman Bold Italic"\)[^;]*; unicode-range: [^;]+; size-adjust: 100\.00%[^\n]*\n[^\n]*size-adjust: 100\.00%/);
});

test('fallbackFaces: per family and style, a regular and a bold face; a file it cannot read gets none, and is read once', () => {
  const read = [];
  const { css, families } = fallbackFaces(CSS, (src) => {
    read.push(src);
    return src.endsWith('broken.woff2') ? Buffer.from('nope') : src.endsWith('.woff2') ? inter : null;
  });
  assert.deepStrictEqual(families, ['Inter']);
  assert.deepStrictEqual(read, ['../fonts/inter.woff2', '../fonts/inter-italic.woff2', '../fonts/broken.woff2']);
  const faces = css.split('\n').filter((f) => !f.includes('U+41-5A'));
  assert.deepStrictEqual(faces.map((f) => f.match(/src: local\("([^"]+)"\)/)[1]), ['Arial', 'Arial Bold', 'Arial Italic', 'Arial Bold Italic']);
  assert.match(faces[0], /size-adjust: 107\.30%;/);
  // Inter measured at its bold, against Arial Bold
  assert.match(faces[1], /size-adjust: 101\.94%;/);
  assert.strictEqual(fallbackFaces(CSS, () => null).css, '');
});

test('fallbackFaces: a bold face is measured from the face nearest bold', () => {
  const read = [];
  fallbackFaces('@font-face { font-family: A; src: url(a.woff2); } @font-face { font-family: A; font-weight: bold; src: url(a-bold.woff2); }', (src) => read.push(src) && inter);
  assert.deepStrictEqual(read, ['a.woff2', 'a-bold.woff2']);
});

test('fallbackFaces: a variable font measured at the weight and optical size of its text, a heading\'s its own', () => {
  const fraunces = fs.readFileSync(path.join(__dirname, '..', 'themes', 'serene', 'fonts', 'fraunces-latin-variable-normal.woff2'));
  const face = '@font-face { font-family: Fraunces; font-weight: 300 600; src: url(f.woff2); }';
  const sizes = (tokens, heading) => [...fallbackFaces(face, () => fraunces, tokens, { heading }).css.matchAll(/U\+0-40[^;]*; size-adjust: ([\d.]+)%/g)].map((m) => Number(m[1]));
  // body text: 400 at 16px, bold at 600 (its heaviest); headings at 40px, a light h1 at its weight
  assert.deepStrictEqual(sizes({ 'font-body': 'Fraunces, serif', 'font-heading': 'Fraunces, serif' }), [115.78, 112.28]);
  assert.deepStrictEqual(sizes({ 'font-heading': 'Fraunces, Georgia, serif' }, 350), [110.78, 109.34]);
});

test('headingWeight: the weight the stylesheets give h1, the last that says one; bold when none does', () => {
  assert.strictEqual(headingWeight('h1, h2 { font-weight: 800; } h1 { color: red; } .x h1 { font-weight: 300; }'), 800);
  assert.strictEqual(headingWeight('h1 { font-weight: 600; }\nh1,h2,h3 { font-weight: 350 }'), 350);
  assert.strictEqual(headingWeight('body { font-weight: 300; }'), 700);
});

test('fallbackFaces: a family the theme\'s tokens stack before the generic serif falls back to Times New Roman', () => {
  const { css } = fallbackFaces(CSS, () => inter, { 'font-heading': '"Inter", Georgia, serif', 'color-fg': '#000' });
  assert.match(css, /"Inter Fallback"; font-weight: 1 549; src: local\("Times New Roman"\)/);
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
