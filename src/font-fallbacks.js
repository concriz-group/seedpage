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
  sans: {
    normal: {
      regular: { names: ['Arial', 'ArialMT'], unitsPerEm: 2048, xWidthAvg: 904, capWidthAvg: 1364 },
      bold: { names: ['Arial Bold', 'Arial-BoldMT'], unitsPerEm: 2048, xWidthAvg: 977, capWidthAvg: 1380 },
    },
    italic: {
      regular: { names: ['Arial Italic', 'Arial-ItalicMT'], unitsPerEm: 2048, xWidthAvg: 904, capWidthAvg: 1364 },
      bold: { names: ['Arial Bold Italic', 'Arial-BoldItalicMT'], unitsPerEm: 2048, xWidthAvg: 977, capWidthAvg: 1380 },
    },
  },
  serif: {
    normal: {
      regular: { names: ['Times New Roman', 'TimesNewRomanPSMT'], unitsPerEm: 2048, xWidthAvg: 819, capWidthAvg: 1335 },
      bold: { names: ['Times New Roman Bold', 'TimesNewRomanPS-BoldMT'], unitsPerEm: 2048, xWidthAvg: 871, capWidthAvg: 1412 },
    },
    italic: {
      regular: { names: ['Times New Roman Italic', 'TimesNewRomanPS-ItalicMT'], unitsPerEm: 2048, xWidthAvg: 822, capWidthAvg: 1265 },
      bold: { names: ['Times New Roman Bold Italic', 'TimesNewRomanPS-BoldItalicMT'], unitsPerEm: 2048, xWidthAvg: 842, capWidthAvg: 1354 },
    },
  },
};

// each fallback face covers a range of weights with the local regular or bold, so the browser never
// thickens the regular itself, which would widen it on top of its size
const WEIGHTS = { regular: { range: '1 549', at: 400 }, bold: { range: '550 1000', at: 700 } };
const BOLD_FROM = 550;
// a variable font is measured where its text mostly is: by the token the family is the font of, body
// text at 16px, headings at 40px and at their weight (the theme's for h1, else bold)
const OPTICAL_SIZE = { body: 16, heading: 40 };
const HEADING_WEIGHT = 700;
const RULE_RE = /([^{}]+)\{([^{}]*)\}/g;

const FACE_RE = /@font-face\s*\{([^}]*)\}/g;
const URL_RE = /url\(\s*(['"]?)([^'")]+)\1\s*\)/;
const unquote = (s) => s.trim().replace(/^(['"])(.*)\1$/, '$2');
const descriptor = (body, name) => body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i'))?.[1].trim();

const fallbackName = (family) => `${family} Fallback`;
const percent = (n) => `${(n * 100).toFixed(2)}%`;

/** headingWeight(css) -> the font weight the stylesheets give h1 (their last rule saying one), else bold */
function headingWeight(css) {
  let weight = HEADING_WEIGHT;
  for (const [, selectors, body] of css.matchAll(RULE_RE)) {
    const value = Number(descriptor(body, 'font-weight'));
    if (value && selectors.split(',').some((s) => s.trim() === 'h1')) weight = value;
  }
  return weight;
}

/** fontFaces(css) -> [{ family, style, weights: [min, max], src }]: the faces a stylesheet declares, src its first url() */
function fontFaces(css) {
  return [...css.matchAll(FACE_RE)].map(([, body]) => {
    const weights = (descriptor(body, 'font-weight') || '').split(/\s+/).map((w) => ({ normal: 400, bold: 700 })[w] || Number(w)).filter((n) => n > 0);
    return {
      family: unquote(descriptor(body, 'font-family') || ''),
      style: /^(italic|oblique)/i.test(descriptor(body, 'font-style') || '') ? 'italic' : 'normal',
      weights: weights.length ? [weights[0], weights.at(-1)] : [WEIGHTS.regular.at, WEIGHTS.regular.at],
      src: (descriptor(body, 'src') || '').match(URL_RE)?.[2] || null,
    };
  }).filter((f) => f.family && f.src);
}

// capital letters get a face of their own, sized to the font's capitals: a font's capitals and small letters are
// not in the same proportion as Arial's, and headings or buttons are often set all in capitals. A capital at most
// this much smaller than the small letters' scale still reads as a capital next to them in mixed text.
const CAPITALS_LEAST = 0.92;
const LETTERS = [
  { width: 'xWidthAvg', range: 'U+0-40, U+5B-10FFFF' },
  { width: 'capWidthAvg', range: 'U+41-5A' },
];

/**
 * fallbackFace(family, metrics, { serif, style, weight }) -> the @font-face rules of "<family> Fallback" for one
 * style (normal, italic) and weight (regular, bold), its metrics measured at that style and weight: one for the
 * capital letters A to Z, one for every other character
 */
function fallbackFace(family, metrics, { serif = metrics.serif, style = 'normal', weight = 'regular' } = {}) {
  const local = (serif ? LOCAL.serif : LOCAL.sans)[style][weight];
  const ratio = (width) => (metrics[width] / metrics.unitsPerEm) / (local[width] / local.unitsPerEm);
  return LETTERS.map(({ width, range }) => {
    const scale = Math.max(ratio(width), ratio('xWidthAvg') * CAPITALS_LEAST);
    // the line metrics in the scaled font's em, so both faces give the line the font's own height
    const em = (value) => percent(Math.abs(value) / metrics.unitsPerEm / scale);
    return `@font-face { font-family: "${fallbackName(family)}"; ${style === 'italic' ? 'font-style: italic; ' : ''}font-weight: ${WEIGHTS[weight].range}; src: ${local.names.map((n) => `local("${n}")`).join(', ')}; `
      + `unicode-range: ${range}; size-adjust: ${percent(scale)}; ascent-override: ${em(metrics.ascent)}; descent-override: ${em(metrics.descent)}; line-gap-override: ${em(metrics.lineGap)}; }`;
  }).join('\n');
}

/** stacks(tokens) -> [{ key, families }]: each font token's family names, lower case */
const stacks = (tokens = {}) => Object.entries(tokens).filter(([key]) => key.startsWith('font-'))
  .map(([key, value]) => ({ key, families: String(value).split(',').map((f) => unquote(f).toLowerCase()) }));

/** role(family, tokens) -> how a family is used: { serif, heading } (heading: in no body token, in a heading one) */
function role(family, tokens) {
  const name = family.toLowerCase();
  const mine = stacks(tokens).filter((s) => s.families.includes(name));
  return {
    serif: mine.some((s) => s.families.at(-1) === 'serif'),
    heading: !mine.some((s) => /body|text/.test(s.key)) && mine.some((s) => /heading|display|title/.test(s.key)),
  };
}

// how far a face's weights are from a weight (0 inside them)
const distance = (face, weight) => Math.max(face.weights[0] - weight, weight - face.weights[1], 0);

/**
 * fallbackFaces(css, bytesOf, tokens, { heading }) -> { css, families }: for each family the stylesheet
 * declares, its fallback faces: upright and italic (when it has an italic face), each regular and bold,
 * measured from its face nearest that weight. bytesOf(src) -> the font file's bytes, or null; a file it
 * cannot read gets no fallback. heading: the weight of the theme's headings (headingWeight of its stylesheets).
 */
function fallbackFaces(css, bytesOf, tokens = {}, { heading = HEADING_WEIGHT } = {}) {
  const declared = fontFaces(css);
  const read = new Map();
  const metricsOf = (face, axes) => {
    if (!read.has(face.src)) {
      try {
        read.set(face.src, bytesOf(face.src) || null);
      } catch {
        read.set(face.src, null);
      }
    }
    try {
      return read.get(face.src) && fontMetrics(read.get(face.src), axes);
    } catch {
      return null;
    }
  };
  const out = [];
  for (const family of [...new Set(declared.map((f) => f.family))]) {
    const used = role(family, tokens);
    let serif = null;
    for (const style of ['normal', 'italic']) {
      const faces = declared.filter((f) => f.family === family && f.style === style);
      for (const weight of faces.length ? ['regular', 'bold'] : []) {
        // headings are measured at their own weight, when it is on this side of bold
        const wanted = used.heading && (heading >= BOLD_FROM) === (weight === 'bold') ? heading : WEIGHTS[weight].at;
        const face = faces.reduce((best, f) => (distance(f, wanted) < distance(best, wanted) ? f : best));
        const metrics = metricsOf(face, { wght: Math.min(face.weights[1], Math.max(face.weights[0], wanted)), opsz: used.heading ? OPTICAL_SIZE.heading : OPTICAL_SIZE.body });
        if (!metrics) continue;
        // every face of a family falls back to the same local family
        if (serif === null) serif = used.serif || metrics.serif;
        out.push({ family, css: fallbackFace(family, metrics, { serif, style, weight }) });
      }
    }
  }
  return { css: out.map((f) => f.css).join('\n'), families: [...new Set(out.map((f) => f.family))] };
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

module.exports = { fontFaces, fallbackFace, fallbackFaces, headingWeight, withFallbacks, fontTokensWithFallbacks };
