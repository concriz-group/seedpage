'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const { readEnvironment } = require('./config');

test('readEnvironment reads only the variables SeedPage uses', () => {
  const env = { LANG: 'pt_BR.UTF-8', GOOGLE_APPLICATION_CREDENTIALS: '/k.json', SECRET: 'x' };
  assert.deepStrictEqual(readEnvironment(env), { lang: 'pt_BR.UTF-8', credentials: '/k.json' });
});

test('readEnvironment returns null for missing variables', () => {
  assert.deepStrictEqual(readEnvironment({}), { lang: null, credentials: null });
});

test('readEnvironment defaults to the process environment', () => {
  assert.strictEqual(readEnvironment().lang, process.env.LANG || null);
});

test('readServiceSettings: reads the build service settings from the environment', () => {
  const { readServiceSettings } = require('./config');
  const env = {
    PORT: '8080',
    SEEDPAGE_SITES_FILE: 'sites.json',
    SEEDPAGE_DEPLOY_TOKEN: 'secret',
    SEEDPAGE_HISTORY: 'gcs',
    SEEDPAGE_HISTORY_LOCATION: 'senda-history',
    SEEDPAGE_WORKSPACE: '/srv/cms',
    SEEDPAGE_PREVIEW_URL: 'https://{site}.preview.example/',
    SEEDPAGE_WATCH_SECONDS: '30',
    HOME: '/home/cms',
  };
  assert.deepStrictEqual(readServiceSettings(env), {
    port: 8080,
    sitesFile: 'sites.json',
    deployToken: 'secret',
    history: { backend: 'gcs', location: 'senda-history' },
    workspace: '/srv/cms',
    previewUrl: 'https://{site}.preview.example',
    watchSeconds: 30,
    gitEnv: { PATH: '', HOME: '/home/cms' },
  });
  const local = readServiceSettings({ ...env, PORT: undefined, SEEDPAGE_HISTORY: undefined, SEEDPAGE_HISTORY_LOCATION: undefined, SEEDPAGE_WORKSPACE: undefined, SEEDPAGE_PREVIEW_URL: undefined, SEEDPAGE_WATCH_SECONDS: undefined });
  assert.strictEqual(local.port, 8787);
  assert.deepStrictEqual(local.history, { backend: 'fs', location: '.seedpage-history' });
  assert.deepStrictEqual([local.workspace, local.previewUrl, local.watchSeconds], [path.join('/home/cms', '.seedpage-workspace'), 'http://{site}.localhost:8787', 3]);
});

test('readServiceSettings: missing or invalid settings are configuration errors', () => {
  const { readServiceSettings } = require('./config');
  const base = { SEEDPAGE_SITES_FILE: 's.json', SEEDPAGE_DEPLOY_TOKEN: 't' };
  for (const name of Object.keys(base)) {
    assert.throws(() => readServiceSettings({ ...base, [name]: '' }), (err) => err.namespace === 'cli.service' && err.code === 'missing_setting' && err.params.name === name);
  }
  assert.throws(() => readServiceSettings({ ...base, SEEDPAGE_HISTORY: 'ftp' }), (err) => err.code === 'invalid_setting' && err.params.name === 'SEEDPAGE_HISTORY');
  assert.throws(() => readServiceSettings({ ...base, PORT: 'x' }), (err) => err.code === 'invalid_setting' && err.params.name === 'PORT');
  assert.throws(() => readServiceSettings({ ...base, SEEDPAGE_WATCH_SECONDS: '-1' }), (err) => err.code === 'invalid_setting' && err.params.name === 'SEEDPAGE_WATCH_SECONDS');
  for (const bad of ['http://localhost:8787', 'http://cms/{site}', 'not a url {site}']) {
    assert.throws(() => readServiceSettings({ ...base, SEEDPAGE_PREVIEW_URL: bad }), (err) => err.code === 'invalid_setting' && err.params.name === 'SEEDPAGE_PREVIEW_URL', bad);
  }
});

test('readGoogleAccess: the person\u2019s own sign-in by default; the service account on request; files under ~/.seedpage', () => {
  const { readGoogleAccess } = require('./config');
  assert.deepStrictEqual(readGoogleAccess({ HOME: '/home/ana' }), { access: 'user', home: path.join('/home/ana', '.seedpage'), clientFile: path.join('/home/ana', '.seedpage', 'google-client.json') });
  assert.deepStrictEqual(readGoogleAccess({ HOME: '/h', SEEDPAGE_GOOGLE_ACCESS: 'service-account', SEEDPAGE_HOME: '/data', SEEDPAGE_GOOGLE_CLIENT: '/c.json' }), { access: 'service-account', home: '/data', clientFile: '/c.json' });
  for (const gone of ['magic', 'connector']) assert.throws(() => readGoogleAccess({ SEEDPAGE_GOOGLE_ACCESS: gone }), (err) => err.code === 'invalid_access');
});

// cmd.exe, where start.bat runs, has USERPROFILE but no HOME
test('readGoogleAccess: without HOME, SeedPage home is in USERPROFILE, and the one beside SeedPage is the one to move', () => {
  const { readGoogleAccess, readServiceSettings } = require('./config');
  const google = readGoogleAccess({ USERPROFILE: 'C:\\Users\\ana' });
  assert.strictEqual(google.home, path.join('C:\\Users\\ana', '.seedpage'));
  assert.strictEqual(google.formerHome, '.seedpage');
  assert.strictEqual(readGoogleAccess({ HOME: '/home/ana', USERPROFILE: 'C:\\Users\\ana' }).formerHome, undefined);
  assert.strictEqual(readGoogleAccess({ USERPROFILE: 'C:\\Users\\ana', SEEDPAGE_HOME: 'D:\\sp' }).formerHome, undefined);
  assert.strictEqual(readGoogleAccess({}).home, '.seedpage');
  assert.strictEqual(readGoogleAccess({}).formerHome, undefined);
  assert.strictEqual(readServiceSettings({ USERPROFILE: 'C:\\Users\\ana', SEEDPAGE_SITES_FILE: 's.json', SEEDPAGE_DEPLOY_TOKEN: 't' }).workspace, path.join('C:\\Users\\ana', '.seedpage-workspace'));
});

test('readGitHubClient: SeedPage\'s own GitHub app, or another from the environment', () => {
  const { readGitHubClient } = require('./config');
  assert.strictEqual(readGitHubClient({ SEEDPAGE_GITHUB_CLIENT_ID: 'Iv1.x' }), 'Iv1.x');
  assert.strictEqual(readGitHubClient({}), 'Ov23liSYs33aaQYSaI7e');
});

test('settings keep their names from before SeedPage (CMS_*) when the new one is not set', () => {
  const { readServiceSettings, readGoogleAccess, readGitHubClient } = require('./config');
  assert.strictEqual(readServiceSettings({ CMS_SITES_FILE: 'old.json', CMS_DEPLOY_TOKEN: 't' }).sitesFile, 'old.json');
  assert.strictEqual(readServiceSettings({ SEEDPAGE_SITES_FILE: 'new.json', CMS_SITES_FILE: 'old.json', CMS_DEPLOY_TOKEN: 't' }).sitesFile, 'new.json');
  assert.strictEqual(readGoogleAccess({ CMS_HOME: '/old' }).home, '/old');
  assert.strictEqual(readGitHubClient({ CMS_GITHUB_CLIENT_ID: 'Iv1.old' }), 'Iv1.old');
});

test('readCloudflareApi: Cloudflare\'s own address, or a stand-in from the environment', () => {
  const { readCloudflareApi } = require('./config');
  assert.strictEqual(readCloudflareApi({}), 'https://api.cloudflare.com/client/v4');
  assert.strictEqual(readCloudflareApi({ SEEDPAGE_CLOUDFLARE_API: 'http://127.0.0.1:9/' }), 'http://127.0.0.1:9');
});
