'use strict';

const path = require('path');
const { ConfigError } = require('./config-error');

const GOOGLE_ACCESS = ['service-account', 'user'];

// a setting by its name (SEEDPAGE_HOME), or by its name from before SeedPage (CMS_HOME)
const setting = (env, name) => env[`SEEDPAGE_${name}`] ?? env[`CMS_${name}`];

// the person's folder: HOME, or USERPROFILE in cmd.exe (start.bat), which has no HOME
const userFolder = (env) => env.HOME || env.USERPROFILE || '.';

/**
 * How SeedPage reads Google Drive (feature 023): the person's own sign-in or the
 * builder service account; and where the person's sign-in is kept.
 */
function readGoogleAccess(env = process.env) {
  const access = setting(env, 'GOOGLE_ACCESS') || 'user';
  if (!GOOGLE_ACCESS.includes(access)) throw new ConfigError('cli.google', 'invalid_access', { value: access });
  const home = setting(env, 'HOME') || path.join(userFolder(env), '.seedpage');
  // before USERPROFILE was read there, home was this folder beside SeedPage (home-move.js moves it)
  const formerHome = !setting(env, 'HOME') && !env.HOME && env.USERPROFILE ? '.seedpage' : undefined;
  return { access, home, clientFile: setting(env, 'GOOGLE_CLIENT') || path.join(home, 'google-client.json'), ...(formerHome ? { formerHome } : {}) };
}

// SeedPage's own GitHub OAuth App (owned by concriz-group, device flow on): a client id is public, not a secret
const GITHUB_CLIENT_ID = 'Ov23liSYs33aaQYSaI7e';

/** The GitHub OAuth App the application signs in with: SeedPage's own, or another set in SEEDPAGE_GITHUB_CLIENT_ID. */
const readGitHubClient = (env = process.env) => setting(env, 'GITHUB_CLIENT_ID') || GITHUB_CLIENT_ID;

/** Cloudflare's API address: the real one, or a stand-in set in SEEDPAGE_CLOUDFLARE_API (checks against a fake). */
const readCloudflareApi = (env = process.env) => (setting(env, 'CLOUDFLARE_API') || 'https://api.cloudflare.com/client/v4').replace(/\/$/, '');

function readEnvironment(env = process.env) {
  return {
    lang: env.LANG || null,
    credentials: env.GOOGLE_APPLICATION_CREDENTIALS || null,
  };
}

const HISTORY_BACKENDS = ['fs', 'gcs'];

/** Settings of the build service. The deploy token is returned, never logged. */
// a template naming where a site's preview lives, such as http://{site}.localhost:8787
function previewUrlOf(template) {
  const url = template.replace(/\/$/, '');
  try {
    if (url.includes('{site}') && new URL(url.replace('{site}', 'site')).host.startsWith('site.')) return url;
  } catch {
    // not a URL: reported below
  }
  throw new ConfigError('cli.service', 'invalid_setting', { name: 'SEEDPAGE_PREVIEW_URL' });
}

function readServiceSettings(env = process.env) {
  const required = (name) => {
    if (!setting(env, name)) throw new ConfigError('cli.service', 'missing_setting', { name: `SEEDPAGE_${name}` });
    return setting(env, name);
  };
  const port = env.PORT ? Number(env.PORT) : 8787;
  if (!Number.isInteger(port) || port < 0) throw new ConfigError('cli.service', 'invalid_setting', { name: 'PORT' });
  const backend = setting(env, 'HISTORY') || 'fs';
  if (!HISTORY_BACKENDS.includes(backend)) throw new ConfigError('cli.service', 'invalid_setting', { name: 'SEEDPAGE_HISTORY' });
  const watch = setting(env, 'WATCH_SECONDS');
  const watchSeconds = watch === undefined ? 3 : Number(watch);
  if (!Number.isInteger(watchSeconds) || watchSeconds < 0) throw new ConfigError('cli.service', 'invalid_setting', { name: 'SEEDPAGE_WATCH_SECONDS' });
  return {
    port,
    sitesFile: required('SITES_FILE'),
    deployToken: required('DEPLOY_TOKEN'),
    history: { backend, location: setting(env, 'HISTORY_LOCATION') || '.seedpage-history' },
    workspace: setting(env, 'WORKSPACE') || path.join(userFolder(env), '.seedpage-workspace'),
    previewUrl: previewUrlOf(setting(env, 'PREVIEW_URL') || `http://{site}.localhost:${port}`),
    watchSeconds,
    gitEnv: { PATH: env.PATH || '', HOME: env.HOME || '' },
  };
}

module.exports = { readEnvironment, readServiceSettings, readGoogleAccess, readGitHubClient, readCloudflareApi, GOOGLE_ACCESS };
