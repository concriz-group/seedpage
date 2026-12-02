'use strict';

/**
 * Which pages of a built site the Lighthouse check measures: each home page
 * (one per language) and the first inner page under it, read from sitemap.xml.
 */

const locsOf = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

/** pagesToMeasure(sitemapXml, { from, to }) -> URLs; `from` is replaced by `to` (the local server). */
function pagesToMeasure(xml, { from = '', to = '' } = {}) {
  const locs = locsOf(xml);
  // a home is a page no other page contains: the root, or a language's root
  const homes = locs.filter((loc) => !locs.some((other) => other !== loc && loc.startsWith(other))).sort();
  const pages = homes.flatMap((home) => {
    const inner = locs.find((loc) => loc !== home && loc.startsWith(home));
    return inner ? [home, inner] : [home];
  });
  return from ? pages.map((url) => to + url.slice(from.length)) : pages;
}

module.exports = { pagesToMeasure };
