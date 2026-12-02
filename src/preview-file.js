'use strict';

/** Which file of a site's preview a browser path asks for, and its content type. */

const TYPES = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
  pdf: 'application/pdf',
};

/** previewFile('/senda-site/magazine/', '/senda-site') -> 'magazine/index.html', or null */
function previewFile(urlPath, basePath) {
  let rest;
  if (urlPath === basePath) rest = '/';
  else if (urlPath.startsWith(`${basePath}/`)) rest = urlPath.slice(basePath.length);
  else return null;
  let decoded;
  try {
    decoded = decodeURIComponent(rest);
  } catch {
    return null;
  }
  const parts = decoded.split('/').filter(Boolean);
  if (parts.some((p) => p === '..' || p === '.')) return null;
  const last = parts[parts.length - 1] || '';
  if (decoded.endsWith('/') || !last.includes('.')) parts.push('index.html');
  return parts.join('/');
}

const contentTypeOf = (file) => TYPES[(file.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase()] || 'application/octet-stream';

module.exports = { previewFile, contentTypeOf };
