'use strict';

/**
 * Sites served under a subfolder: the core emits site paths (`/magazine/`),
 * and this last step adds the base path to every site reference in the
 * output, so no renderer has to know about it.
 */

const ATTRIBUTE_RE = /(\s(?:href|src|action|poster|data-index|data-translation-[a-z0-9-]+)=")(\/[^"]*)"/g;
const SRCSET_RE = /(\ssrcset=")([^"]*)"/g;
// a redirect page: <meta http-equiv="refresh" content="0; url=/to/">
const REFRESH_RE = /(<meta http-equiv="refresh" content="\d+; url=)(\/[^"]*)"/g;

function normalizeBasePath(value) {
  const clean = String(value || '').split('/').filter(Boolean).join('/');
  return clean ? `/${clean}` : '';
}

function prefixer(base) {
  return (value) => {
    if (!value.startsWith('/') || value.startsWith('//')) return value;
    if (value === base || value.startsWith(`${base}/`)) return value;
    return `${base}${value}`;
  };
}

function rewriteHtml(html, prefix) {
  return html
    .replace(ATTRIBUTE_RE, (whole, start, value) => `${start}${prefix(value)}"`)
    .replace(REFRESH_RE, (whole, start, value) => `${start}${prefix(value)}"`)
    .replace(SRCSET_RE, (whole, start, value) => {
      const candidates = value.split(',').map((c) => {
        const [url, ...rest] = c.trim().split(/\s+/);
        return [prefix(url), ...rest].join(' ');
      });
      return `${start}${candidates.join(', ')}"`;
    });
}

function rewriteIndex(json, prefix) {
  const index = JSON.parse(json);
  return JSON.stringify({ ...index, docs: index.docs.map((doc) => ({ ...doc, path: prefix(doc.path) })) });
}

const rewriteRedirects = (text, prefix) =>
  text.replace(/^(\S+)(\s+)(\S+)/gm, (whole, from, gap, to) => `${prefix(from)}${gap}${prefix(to)}`);

/**
 * basePathOf(site) -> { basePath, address, warnings }: an explicit `base_path`
 * wins over the path of `domain`; disagreeing values are reported. `address`
 * is the site's full address (origin and base path) for absolute links.
 */
function basePathOf(site = {}) {
  let domainPath = '';
  try {
    domainPath = site.domain ? normalizeBasePath(new URL(site.domain).pathname) : '';
  } catch {
    domainPath = '';
  }
  const explicit = normalizeBasePath(site.base_path);
  const warnings = explicit && domainPath && explicit !== domainPath ? [{ code: 'base_path_mismatch', basePath: explicit, domainPath }] : [];
  const basePath = explicit || domainPath;
  let address = site.domain || '';
  try {
    address = site.domain ? `${new URL(site.domain).origin}${basePath}` : '';
  } catch {
    address = site.domain;
  }
  return { basePath, address, warnings };
}

/** withBasePath(files, base) -> files with every site reference under `base` */
function withBasePath(files, base) {
  if (!base) return files;
  const prefix = prefixer(base);
  return files.map((file) => {
    if (file.binary) return file;
    if (file.path.endsWith('.html')) return { ...file, content: rewriteHtml(file.content, prefix) };
    if (file.path.endsWith('/search-index.json')) return { ...file, content: rewriteIndex(file.content, prefix) };
    if (file.path === '/_redirects') return { ...file, content: rewriteRedirects(file.content, prefix) };
    return file;
  });
}

module.exports = { normalizeBasePath, basePathOf, withBasePath };
