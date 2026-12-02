'use strict';

/**
 * Images load lazily, except the first one of the page's main content: it is
 * usually the largest thing on the first screen, and deferring it delays the
 * page's largest contentful paint.
 */

const LAZY_IMG = /<img\b[^>]*\sloading="lazy"[^>]*>/;

function prioritizeFirstImage(html) {
  const main = html.search(/<main\b/);
  const from = main < 0 ? 0 : main;
  const match = LAZY_IMG.exec(html.slice(from));
  if (!match) return html;
  const start = from + match.index;
  const eager = match[0].replace(' loading="lazy"', ' fetchpriority="high"');
  return html.slice(0, start) + eager + html.slice(start + match[0].length);
}

module.exports = { prioritizeFirstImage };
