'use strict';

/**
 * The page a host shows at a missing address. A page at /404/ inside its language is that
 * language's not-found page; the main language's is published again as /404.html, which
 * GitHub Pages and Cloudflare Pages serve at any missing address. A site without one gets
 * a plain page of its own.
 */

const { escapeHtml } = require('./html');

const isNotFound = (page) => page.local === '/404/';

/** A not-found page is never indexed nor listed, whatever its settings say. */
const notFoundSettings = (properties) => ({ ...properties, noindex: true, hideInNavigation: true });

/**
 * defaultNotFound({ name, languages: [{ tag, prefix, name }], favicon, translate }) -> HTML
 * translate(tag) -> t: the message in the main language, a way home in each one.
 */
function defaultNotFound({ name, languages, favicon, translate }) {
  const [main] = languages;
  const t = translate(main.tag);
  const title = t('site.not_found.title');
  const several = languages.length > 1;
  const home = (l) => {
    const text = translate(l.tag)('site.not_found.home');
    if (l === main) return `<a href="${escapeHtml(l.prefix)}">${escapeHtml(text)}</a>`;
    const tag = escapeHtml(l.tag);
    return `<a href="${escapeHtml(l.prefix)}" lang="${tag}" hreflang="${tag}">${escapeHtml(text)} (${escapeHtml(l.name)})</a>`;
  };
  const links = (several ? languages : [main]).map((l) => `      <li>${home(l)}</li>`).join('\n');
  return `<!DOCTYPE html>
<html lang="${escapeHtml(main.tag)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · ${escapeHtml(name)}</title>
  <meta name="robots" content="noindex">
${favicon ? `  <link rel="icon" href="${escapeHtml(favicon.href)}" type="${escapeHtml(favicon.type)}">\n` : ''}  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <main class="not-found">
    <p>${escapeHtml(name)}</p>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(t('site.not_found.text'))}</p>
    <ul>
${links}
    </ul>
  </main>
</body>
</html>
`;
}

module.exports = { isNotFound, notFoundSettings, defaultNotFound };
