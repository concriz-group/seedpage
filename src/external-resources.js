'use strict';

/**
 * Extra CSS and JS a site loads from elsewhere (`conf/resources`): an address
 * and where it loads, as glob path patterns (`*` one level, `**` any depth, `**`
 * alone every page) or `template:<name>`. No code lives in Drive.
 */

const { records, list } = require('./sheet-tabs');
const { escapeHtml } = require('./html');

const PATTERN = /^(\*\*|\/(?:[^*\s]*\/)?(?:\*\*?)?)$/;
const TEMPLATE = /^template:([a-z0-9-]+)$/;
const KIND = /\.(css|js|mjs)(?:[?#].*)?$/i;

function kindOf(address) {
  const m = address.match(KIND);
  if (!m) return null;
  return m[1].toLowerCase() === 'css' ? 'style' : 'script';
}

/** resourcesOf(rows) -> { resources: [{ address, kind, host, where }], warnings } */
function resourcesOf(rows = []) {
  const resources = [];
  const warnings = [];
  for (const row of records(rows)) {
    const address = row.address;
    if (!address) continue;
    let url = null;
    try {
      url = new URL(address);
    } catch {
      url = null;
    }
    const kind = kindOf(address);
    if (!url || url.protocol !== 'https:' || !kind) {
      warnings.push({ code: 'invalid_resource', address });
      continue;
    }
    const where = list(row.where);
    const bad = where.filter((w) => !PATTERN.test(w) && !TEMPLATE.test(w));
    for (const value of bad) warnings.push({ code: 'invalid_resource_where', address, value });
    const good = where.filter((w) => !bad.includes(w));
    if (!good.length) warnings.push({ code: 'resource_loads_nowhere', address });
    resources.push({ address, kind, host: url.origin, where: good });
  }
  return { resources, warnings };
}

function matches(pattern, path) {
  if (pattern === '**') return true;
  if (pattern.endsWith('/**')) return path.startsWith(pattern.slice(0, -2));
  if (pattern.endsWith('/*')) {
    const base = pattern.slice(0, -1);
    return path.startsWith(base) && /^[^/]+\/$/.test(path.slice(base.length));
  }
  return pattern === path;
}

/**
 * resourcesFor(resources, { paths, template }) -> the resources a page loads, once each.
 * paths: the page's address and its address inside its language, so one pattern serves every language.
 */
function resourcesFor(resources, { paths, template }) {
  return resources.filter((r) =>
    r.where.some((w) => {
      const t = w.match(TEMPLATE);
      return t ? t[1] === template : paths.some((p) => matches(w, p));
    })
  );
}

/** resourceTags(resources) -> { head, bodyEnd }: stylesheets in the head, scripts deferred at the end. */
function resourceTags(resources) {
  const styles = resources.filter((r) => r.kind === 'style').map((r) => `<link rel="stylesheet" href="${escapeHtml(r.address)}">`);
  const scripts = resources.filter((r) => r.kind === 'script').map((r) => `<script src="${escapeHtml(r.address)}" defer></script>`);
  return { head: styles.join('\n'), bodyEnd: scripts.join('\n') };
}

/** The hosts each kind loads from, for the Content Security Policy. */
const resourceHosts = (resources) => ({
  scripts: [...new Set(resources.filter((r) => r.kind === 'script').map((r) => r.host))],
  styles: [...new Set(resources.filter((r) => r.kind === 'style').map((r) => r.host))],
});

module.exports = { resourcesOf, resourcesFor, resourceTags, resourceHosts };
