'use strict';

/** The contrast of two colors written as #rgb or #rrggbb, as WCAG 2 measures it (1 to 21). */

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const channels = (hex) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16));
};

function luminance(hex) {
  const [r, g, b] = channels(hex).map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const toHex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

/**
 * readableOn(color, background, min) -> the color, mixed toward black (or white
 * on a dark background) in small steps until it reaches `min` contrast.
 */
function readableOn(color, background, min) {
  if (!HEX.test(color) || !HEX.test(background)) return color;
  const target = luminance(background) > 0.18 ? [0, 0, 0] : [255, 255, 255];
  const from = channels(color);
  for (let step = 0; step <= 20; step += 1) {
    const mixed = toHex(from.map((c, i) => c + (target[i] - c) * (step / 20)));
    if (contrastRatio(mixed, background) >= min) return step ? mixed : color;
  }
  return toHex(target);
}

module.exports = { contrastRatio, readableOn };
