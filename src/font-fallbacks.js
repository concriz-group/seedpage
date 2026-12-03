'use strict';

/**
 * Fallback faces sized like a theme's fonts. Theme fonts use `font-display: optional`: on a
 * first visit the page shows in the fallback font, and the theme's from the next page on.
 * A local Arial (Times New Roman for a serif) scaled to the font's average letter width and
 * line metrics takes the same room, so the change between the two is hardly seen.
 */

const { fontMetrics } = require('./font-metrics');

// the local fonts' own metrics (fontMetrics of their files): the scale is measured against them
const LOCAL = {
  sans: { names: ['Arial', 'ArialMT'], unitsPerEm: 2048, xWidthAvg: 904 },
  serif: { names: ['Times New Roman', 'TimesNewRomanPSMT'], unitsPerEm: 2048, xWidthAvg: 819 },
};

const FACE_RE = /@font-face\s*\{([^}]*)\}/g;
const URL_RE = /url\(\s*(['"]?)([^'")]+)\1\s*\)/;
const unquote = (s) => s.trim().replace(/^(['"])(.*)\1$/, '$2');
const descriptor = (body, name) => body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i'))?.[1].trim();

const fallbackName = (family) => `${family} Fallback`;
const percent = (n) => `${(n * 100).toFixed(2)}%`;

/** fontFaces(css) -> [{ family, style, src }]: the faces a stylesheet declares, src its first url() */
function fontFaces(css) {
  return [...css.matchAll(FACE_RE)].map(([, body]) => ({
    family: unquote(descriptor(body, 'font-family') || ''),
    style: (descriptor(body, 'font-style') || 'normal').toLowerCase(),
    src: (descriptor(body, 'src') || '').match(URL_RE)?.[2] || null,
  })).filter((f) => f.family && f.src);
}

/** fallbackFace(family, metrics, { serif }) -> the @font-face of "<family> Fallback" */
function fallbackFace(family, metrics, { serif = metrics.serif } = {}) {
  const local = serif ? LOCAL.serif : LOCAL.sans;
  const scale = (metrics.xWidthAvg / metrics.unitsPerEm) / (local.xWidthAvg / local.unitsPerEm);
  const em = (value) => percent(Math.abs(value) / metrics.unitsPerEm / scale);
  return `@font-face { font-family: "${fallbackName(family)}"; src: ${local.names.map((n) => `local("${n}")`).join(', ')}; `
    + `size-adjust: ${percent(scale)}; ascent-override: ${em(metrics.ascent)}; descent-override: ${em(metrics.descent)}; line-gap-override: ${em(metrics.lineGap)}; }`;
}

/** serifFamilies(tokens) -> family names (lower case) whose font stacks end in the generic serif */
function serifFamilies(tokens = {}) {
  const out = new Set();
  for (const [key, value] of Object.entries(tokens)) {
    if (!key.startsWith('font-')) continue;
    const stack = String(value).split(',').map(unquote);
    if (stack.at(-1)?.toLowerCase() === 'serif') stack.forEach((f) => out.add(f.toLowerCase()));
  }
  return out;
}

/**
 * fallbackFaces(css, bytesOf, tokens) -> { css, families }: a fallback face for each family the
 * stylesheet declares with an upright face (its first), and those families' names.
 * bytesOf(src) -> the font file's bytes, or null; a file it cannot read gets no fallback.
 */
function fallbackFaces(css, bytesOf, tokens = {}) {
  const serifs = serifFamilies(tokens);
  const faces = [];
  const families = [];
  for (const face of fontFaces(css)) {
    if (face.style !== 'normal' || families.includes(face.family)) continue;
    let metrics;
    try {
      const bytes = bytesOf(face.src);
      metrics = bytes && fontMetrics(bytes);
    } catch {
      metrics = null;
    }
    if (!metrics) continue;
    families.push(face.family);
    faces.push(fallbackFace(face.family, metrics, { serif: serifs.has(face.family.toLowerCase()) || metrics.serif }));
  }
  return { css: faces.join('\n'), families };
}

/** withFallbacks(stack, families) -> the font stack with "<family> Fallback" right after each family that has one */
function withFallbacks(stack, families) {
  if (!families.length) return stack;
  const names = new Set(families.map((f) => f.toLowerCase()));
  const parts = String(stack).split(',').map((p) => p.trim());
  const out = [];
  for (const part of parts) {
    out.push(part);
    const name = unquote(part);
    if (names.has(name.toLowerCase()) && !parts.some((p) => unquote(p) === fallbackName(name))) out.push(`"${fallbackName(name)}"`);
  }
  return out.join(', ');
}

/** fontTokensWithFallbacks(tokens, families) -> the tokens, their font stacks with the fallbacks in */
function fontTokensWithFallbacks(tokens = {}, families = []) {
  return Object.fromEntries(Object.entries(tokens).map(([k, v]) => [k, k.startsWith('font-') ? withFallbacks(v, families) : v]));
}

module.exports = { fontFaces, fallbackFace, fallbackFaces, withFallbacks, fontTokensWithFallbacks };
