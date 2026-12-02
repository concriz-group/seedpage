'use strict';

/**
 * Checks a built site's links the way a visitor follows them: every link to a page of the
 * site must reach a file of the output, and every #part must name an element of that page.
 * Links to other sites are not followed. Works on the files the build wrote, whatever wrote
 * the link (a page, a fragment, a theme).
 */

const { decodeEntities } = require('./html');

const HREF = /<a\b[^>]*?\shref="([^"]*)"/g;
const ID = /\sid="([^"]+)"/g;

/** The file a path is served from: /a/ -> a/index.html, /a -> a or a/index.html */
const candidates = (path) => (path.endsWith('/') ? [`${path.slice(1)}index.html`] : [path.slice(1), `${path.slice(1)}/index.html`]);

/** linksOf(html) -> the href of each link, entities decoded */
const linksOf = (html) => [...html.matchAll(HREF)].map((m) => decodeEntities(m[1]));
const idsOf = (html) => new Set([...html.matchAll(ID)].map((m) => decodeEntities(m[1])));

/**
 * checkLinks(files, { origin }) -> [{ page, href, problem }], problem 'missing' or 'anchor'
 * files: { 'en/docs/index.html': html, 'logo.svg': '' } (paths of the output); origin: the
 * site's own address, whose absolute links count as the site's.
 */
function checkLinks(files, { origin = null } = {}) {
  const ids = new Map();
  const idsFor = (file) => {
    if (!ids.has(file)) ids.set(file, idsOf(files[file]));
    return ids.get(file);
  };
  const problems = [];
  for (const [file, html] of Object.entries(files)) {
    if (!file.endsWith('.html')) continue;
    const page = `/${file.replace(/(^|\/)index\.html$/, '$1')}`;
    for (const href of new Set(linksOf(html))) {
      let url;
      try {
        url = new URL(href, `http://site${page}`);
      } catch {
        problems.push({ page, href, problem: 'missing' });
        continue;
      }
      const own = url.origin === 'http://site' || (origin && url.origin === new URL(origin).origin);
      if (!own || !/^https?:$/.test(url.protocol)) continue;
      const target = candidates(decodeURIComponent(url.pathname)).find((f) => f in files);
      if (!target) problems.push({ page, href, problem: 'missing' });
      else if (url.hash.length > 1 && target.endsWith('.html') && !idsFor(target).has(decodeURIComponent(url.hash.slice(1)))) problems.push({ page, href, problem: 'anchor' });
    }
  }
  return problems;
}

module.exports = { checkLinks, linksOf };
