'use strict';

/**
 * A page's theme stylesheets joined into one file: each stylesheet is a request
 * that holds the first paint, and on a phone network five of them cost the main
 * image about 200 ms. Pages that load the same stylesheets share the file.
 */

const crypto = require('crypto');
const path = require('path');

const BUNDLE_DIR = '/assets/theme/pages';
const URL_RE = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;

/** The stylesheet's url() references, relative to the bundle instead of to it. */
function rebase(css, sheetPath) {
  const from = path.posix.dirname(sheetPath);
  return css.replace(URL_RE, (whole, quote, ref) => {
    if (/^(data:|[a-z][a-z0-9+.-]*:|\/|#)/i.test(ref)) return whole;
    return `url(${quote}${path.posix.relative(BUNDLE_DIR, path.posix.join(from, ref))}${quote})`;
  });
}

/** bundleStyles([{ path, content, media }]) -> { path, integrity, content } */
function bundleStyles(sheets) {
  const css = sheets.map(({ path: sheetPath, content, media }) => {
    const rebased = rebase(content.toString('utf8'), sheetPath);
    return media && media !== 'all' ? `@media ${media} {\n${rebased}\n}\n` : rebased;
  }).join('\n');
  const content = Buffer.from(css);
  const digest = crypto.createHash('sha256').update(content);
  const hex = digest.copy().digest('hex').slice(0, 10);
  return { path: `${BUNDLE_DIR}/styles-${hex}.css`, integrity: `sha256-${digest.digest('base64')}`, content };
}

module.exports = { bundleStyles, BUNDLE_DIR };
