'use strict';

/** A page's `<head>` tags from its title, properties and the site settings. Every value is escaped here. */

const { escapeHtml } = require('./html');
const { NOINDEX } = require('./preview-stamp');

const ABSOLUTE = /^https?:\/\//i;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** The document title from the site's `title_template`. */
function pageTitle(title, settings) {
  const own = text(title);
  const name = text(settings.name);
  if (!own || !name) return own || name;
  return settings.titleTemplate.replace(/\{title\}/g, own).replace(/\{site\}/g, name);
}

const metaName = (name, value) => `<meta name="${escapeHtml(name)}" content="${escapeHtml(value)}">`;
const property = (name, value) => `<meta property="${name}" content="${escapeHtml(value)}">`;

/** <link rel="alternate" hreflang> for each version of the page, and x-default for the default language's. */
function alternateTags(alternates, address) {
  const versions = (alternates || []).filter((a) => a.path);
  if (!address || versions.length < 2) return [];
  const link = (lang, path) => `<link rel="alternate" hreflang="${escapeHtml(lang)}" href="${escapeHtml(`${address}${path}`)}">`;
  const main = versions.find((a) => a.main);
  return [...versions.map((a) => link(a.tag, a.path)), ...(main ? [link('x-default', main.path)] : [])];
}

/**
 * headTags({ title, properties, settings, address, path, isIndex, image, imageSize, favicon, noindex, language, alternates }) -> tags
 * address: the site's absolute address with its base path ('' without a domain);
 * isIndex: an `index` Doc, shared as a website, every other page as an article.
 */
function headTags({ title, properties, settings, address = '', path = '/', isIndex = false, image = null, imageSize = null, favicon = null, noindex = false, language = '', alternates = [] }) {
  const description = text(properties.description);
  const canonical = ABSOLUTE.test(text(properties.canonical)) ? text(properties.canonical) : address ? `${address}${path}` : null;
  return [
    `<title>${escapeHtml(pageTitle(title, settings))}</title>`,
    description && metaName('description', description),
    (noindex || properties.noindex) && NOINDEX,
    canonical && `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    ...alternateTags(alternates, address),
    text(title) && property('og:title', text(title)),
    description && property('og:description', description),
    property('og:type', isIndex ? 'website' : 'article'),
    address && property('og:url', `${address}${path}`),
    text(settings.name) && property('og:site_name', text(settings.name)),
    language && property('og:locale', language.replace('-', '_')),
    image && property('og:image', image),
    image && imageSize && property('og:image:width', String(imageSize.width)),
    image && imageSize && property('og:image:height', String(imageSize.height)),
    metaName('twitter:card', image ? 'summary_large_image' : 'summary'),
    // no version: it would tell which known flaws to try
    settings.generator !== false && metaName('generator', 'SeedPage'),
    favicon && `<link rel="icon" href="${escapeHtml(favicon.href)}" type="${escapeHtml(favicon.type)}">`,
    ...Object.entries(properties.meta || {}).filter(([, value]) => text(value)).map(([key, value]) => metaName(key, text(value))),
  ]
    .filter(Boolean)
    .join('\n');
}

module.exports = { headTags, pageTitle };
