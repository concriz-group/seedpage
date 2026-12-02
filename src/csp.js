'use strict';

/**
 * The sites' Content Security Policy, defined once: the site's own scripts,
 * styles and fonts, images from the site or https, and frames only from the
 * embed allowlist. GitHub Pages ignores header files, so pages also carry it as
 * a <meta> tag; `frame-ancestors` only works as a header.
 */

const { EMBED_HOSTS } = require('./components/embed');

const DIRECTIVES = [
  ['default-src', "'self'"],
  ['script-src', "'self'"],
  ['style-src', "'self'"],
  ['img-src', "'self' https: data:"],
  ['font-src', "'self'"],
  ['connect-src', "'self'"],
  ['media-src', "'self' https:"],
  ['frame-src', EMBED_HOSTS.map((host) => `https://${host}`).join(' ')],
  ['object-src', "'none'"],
  ['base-uri', "'self'"],
  ['form-action', "'self'"],
];

/**
 * The policy text; `header` adds what a meta tag cannot express. hosts: the
 * origins the site's external resources load scripts and styles from.
 */
function contentSecurityPolicy({ header = false, hosts = { scripts: [], styles: [] } } = {}) {
  const extra = { 'script-src': hosts.scripts || [], 'style-src': hosts.styles || [] };
  const directives = (header ? [...DIRECTIVES, ['frame-ancestors', "'self'"]] : DIRECTIVES).map(([name, value]) => [name, [value, ...(extra[name] || [])].join(' ')]);
  return directives.map(([name, value]) => `${name} ${value}`).join('; ');
}

const cspMeta = (hosts) => `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy({ hosts })}">`;

module.exports = { contentSecurityPolicy, cspMeta };
