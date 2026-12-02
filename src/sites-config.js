'use strict';

/**
 * The multi-site file: which Drive folders are sites, where they build to,
 * where their themes come from besides SeedPage's own (`themes`, shared or per
 * site) and, for publishing, their origins and their preview and live targets.
 */

const { ConfigError } = require('./config-error');

const { AUTHOR_LABEL } = require('./service-path');
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const BRANCH_RE = /^(?!-)(?!.*\.\.)[A-Za-z0-9._/-]+$/;
const TARGETS = ['preview', 'live'];

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

/** https, or http on this machine for local development. */
const isSafeUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname));
  } catch {
    return false;
  }
};
const isHttps = (value) => isSafeUrl(value) && new URL(value).protocol === 'https:';
const isOrigin = (value) => isSafeUrl(value) && new URL(value).origin === value;

function parseTarget(site, name, raw) {
  const invalid = (field) => new ConfigError('cli.sites', 'invalid_site', { site: site.name, field: `targets.${name}.${field}` });
  if (!isHttps(raw?.repo)) throw invalid('repo');
  if (!BRANCH_RE.test(raw.branch || '')) throw invalid('branch');
  if (!isSafeUrl(raw.url)) throw invalid('url');
  return { repo: raw.repo, branch: raw.branch, url: raw.url, noindex: Boolean(raw.noindex) };
}

/** A theme source: an https git repository pinned to a tag or branch, or a local folder. */
const isThemeSource = (s) =>
  (s && typeof s.git === 'string' && isHttps(s.git) && BRANCH_RE.test(s.ref || '') && Object.keys(s).length === 2) ||
  (s && typeof s.path === 'string' && s.path.trim() !== '' && Object.keys(s).length === 1);

function parseSite(raw, seen, sharedThemes = []) {
  const name = raw?.name;
  const invalid = (field) => new ConfigError('cli.sites', 'invalid_site', { site: String(name), field });
  // `author` is the address of the list of sites (service-path.js)
  if (!NAME_RE.test(name || '') || name === AUTHOR_LABEL || seen.has(name)) throw invalid('name');
  seen.add(name);
  if (!raw.root) throw invalid('root');
  const origins = raw.origins || [];
  if (!Array.isArray(origins) || !origins.every(isOrigin)) throw invalid('origins');

  const targets = {};
  for (const [key, value] of Object.entries(raw.targets || {})) {
    if (!TARGETS.includes(key)) throw invalid(`targets.${key}`);
    targets[key] = parseTarget(raw, key, value);
  }
  const { preview, live } = targets;
  if (preview && live && preview.repo === live.repo && preview.branch === live.branch) throw invalid('targets');

  const own = raw.themes === undefined ? [] : raw.themes;
  if (!Array.isArray(own) || !Array.isArray(sharedThemes) || ![...sharedThemes, ...own].every(isThemeSource)) throw invalid('themes');

  return { ...raw, origins, targets, themes: [...sharedThemes, ...own] };
}

/** parseSites(json) -> { ...json, sites } or throws ConfigError('cli.sites', ...) */
function parseSites(config) {
  if (!Array.isArray(config?.sites)) throw new ConfigError('cli.sites', 'invalid_sites_file', {});
  const seen = new Set();
  return { ...config, sites: config.sites.map((s) => parseSite(s, seen, config.themes || [])) };
}

/** Whether the service builds and serves a site: one with a target, or a local one (npm start, previewed only). */
const servedSite = (site) => Boolean(site.local) || Object.keys(site.targets || {}).length > 0;

module.exports = { parseSites, servedSite };
