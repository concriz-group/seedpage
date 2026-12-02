'use strict';

/**
 * A preview is its release closed to search engines, and nothing else: every
 * page says noindex, robots.txt disallows everything, and there is no sitemap.
 */

const NOINDEX = '<meta name="robots" content="noindex">';
const CLOSED_ROBOTS = 'User-agent: *\nDisallow: /\n';

function stampPage(file) {
  const html = String(file.content);
  if (html.includes(NOINDEX)) return file;
  return { ...file, content: html.replace('<head>', `<head>\n  ${NOINDEX}`) };
}

/** previewOf(files) -> the same files with the preview stamp */
function previewOf(files) {
  const out = files
    .filter((f) => f.path !== '/sitemap.xml')
    .map((f) => {
      if (f.path === '/robots.txt') return { ...f, content: CLOSED_ROBOTS };
      return f.path.endsWith('.html') ? stampPage(f) : f;
    });
  return out.some((f) => f.path === '/robots.txt') ? out : [...out, { path: '/robots.txt', content: CLOSED_ROBOTS }];
}

module.exports = { previewOf, NOINDEX };
