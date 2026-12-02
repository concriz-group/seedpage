'use strict';

/** What a page is, for search engines: schema.org objects in JSON-LD, from facts the build already has. */

const CONTEXT = 'https://schema.org';

const typed = (type, fields) => Object.fromEntries(Object.entries({ '@context': CONTEXT, '@type': type, ...fields }).filter(([, v]) => v !== undefined && v !== ''));

/**
 * pageStructuredData({ name, address, path, language, homePath, title, date, image, logo, home, trail }) -> objects
 * address: the site's absolute address with its base path, '' without a domain (then nothing that needs an address);
 * trail: breadcrumbTrail() items below the language's home.
 */
function pageStructuredData({ name, address, path, language, homePath = '/', title = '', date = null, image = null, logo = null, home = false, trail = [] }) {
  const url = (p) => (address ? `${address}${p}` : undefined);
  const out = [];
  if (home && address) {
    out.push(typed('WebSite', { name, url: url(path), inLanguage: language }));
    out.push(typed('Organization', { name, url: url('/'), logo: logo || undefined }));
  }
  if (date) out.push(typed('Article', { headline: title, datePublished: date, inLanguage: language, image: image || undefined, mainEntityOfPage: url(path) }));
  const levels = trail.filter((l) => l.path);
  if (address && levels.length) {
    const items = [{ name, path: homePath }, ...levels.map((l) => ({ name: l.text, path: l.path }))];
    out.push(typed('BreadcrumbList', { itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: url(it.path) })) }));
  }
  return out;
}

// written as \uXXXX so the content can never end the script element nor break a line in old parsers
const SAFE = { '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029' };

/** jsonLdTag(objects) -> one <script type="application/ld+json">, '' for none; a data block, never run, so the CSP allows it */
function jsonLdTag(objects) {
  if (!objects.length) return '';
  return `<script type="application/ld+json">${JSON.stringify(objects).replace(/[<>&\u2028\u2029]/g, (c) => SAFE[c])}</script>`;
}

module.exports = { pageStructuredData, jsonLdTag };
