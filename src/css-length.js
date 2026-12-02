'use strict';

/**
 * Lengths accepted in grid configuration. rem and em count as 16px: in media
 * queries both resolve against the browser's initial font size. The px value
 * only orders breakpoints; the CSS keeps the text as written.
 */

const PX_PER_UNIT = {
  px: 1,
  rem: 16,
  em: 16,
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
  q: 96 / 101.6,
};

const LENGTH_RE = /^(\d+(?:\.\d+)?|\.\d+)([a-z]+)$/i;

function parseLength(input) {
  const text = String(input ?? '').trim();
  if (text === '0') return { text, px: 0 };
  const m = text.match(LENGTH_RE);
  const factor = m && PX_PER_UNIT[m[2].toLowerCase()];
  return factor ? { text, px: Number(m[1]) * factor } : null;
}

module.exports = { parseLength };
