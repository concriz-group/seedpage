'use strict';

/** Site-wide files of a published site: the sitemap, robots.txt, llms.txt and the root that leads to the home page. */

const { escapeHtml } = require('./html');

/**
 * sitemapXml(pages, address, alternatesOf) -> sitemap.xml of the pages (noindex ones left out by the caller);
 * alternatesOf(page) -> [{ tag, path }] of its versions on a site in several languages.
 */
function sitemapXml(pages, address = '', alternatesOf = null) {
  const domain = String(address || '').replace(/\/$/, '');
  const links = (p) => {
    const versions = alternatesOf ? alternatesOf(p).filter((a) => a.path) : [];
    return versions.length < 2 ? '' : versions.map((a) => `\n    <xhtml:link rel="alternate" hreflang="${a.tag}" href="${domain}${a.path}"/>`).join('');
  };
  const urls = pages.map((p) => `  <url>\n    <loc>${domain}${p.address}</loc>\n    <lastmod>${(p.modifiedTime || '').slice(0, 10)}</lastmod>${links(p)}\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>`;
}

/** mergeSitemaps(base, extra) -> base with extra's pages added: a site served under another (the library under the starter gallery) listed in its sitemap. */
function mergeSitemaps(base, extra) {
  const urls = extra.match(/ {2}<url>[^]*?<\/url>/g) || [];
  return base.replace(/\n?<\/urlset>$/, `\n${urls.join('\n')}\n</urlset>`);
}

/** The site's root on a site in several languages: it leads to the home page (`home_page`). */
function rootRedirect(target) {
  const href = escapeHtml(target);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${href}</title>
  <link rel="canonical" href="${href}">
  <meta http-equiv="refresh" content="0; url=${href}">
  <meta name="robots" content="noindex">
</head>
<body>
  <a href="${href}">${href}</a>
</body>
</html>`;
}

/** robotsTxt(address) -> every crawler allowed, and where the sitemap is; only served at a host's root */
function robotsTxt(address) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${address}/sitemap.xml\n`;
}

const oneLine = (value) => String(value || '').replace(/\s+/g, ' ').trim();

/**
 * llmsTxt({ name, summary, address, sections: [{ title, pages: [{ path, title, description }] }] })
 * -> /llms.txt (llmstxt.org): the map of the site AI answer engines read; a section per
 * language on a site in several (title null on a site in one).
 */
const domainOf = (address) => String(address || '').replace(/\/$/, '');

/** The two AI files begin alike: the site's name and its summary. */
function llmsHead(name, summary) {
  const parts = [`# ${oneLine(name)}`];
  if (oneLine(summary)) parts.push(`> ${oneLine(summary)}`);
  return parts;
}

function llmsTxt({ name, summary, address, sections }) {
  const domain = domainOf(address);
  const link = (p) => {
    const title = oneLine(p.title).replace(/\[/g, '(').replace(/\]/g, ')');
    const description = oneLine(p.description);
    return `- [${title}](${domain}${p.path})${description ? `: ${description}` : ''}`;
  };
  const parts = llmsHead(name, summary);
  for (const section of sections) {
    if (section.title) parts.push(`## ${oneLine(section.title)}`);
    parts.push(section.pages.map(link).join('\n'));
  }
  return `${parts.join('\n\n')}\n`;
}

/**
 * llmsFullTxt({ name, summary, address, sections: [{ title, pages: [{ path, title, description, text }] }] })
 * -> /llms-full.txt: the pages of llms.txt with their text, for an engine that reads the site in one file.
 */
function llmsFullTxt({ name, summary, address, sections }) {
  const domain = domainOf(address);
  const parts = llmsHead(name, summary);
  for (const section of sections) {
    if (section.title) parts.push(`## ${oneLine(section.title)}`);
    const level = section.title ? '###' : '##';
    for (const p of section.pages) parts.push(`${level} ${oneLine(p.title)}`, `Source: ${domain}${p.path}`, oneLine(p.description), String(p.text || '').trim());
  }
  return `${parts.filter(Boolean).join('\n\n')}\n`;
}

module.exports = { sitemapXml, mergeSitemaps, rootRedirect, robotsTxt, llmsTxt, llmsFullTxt };
