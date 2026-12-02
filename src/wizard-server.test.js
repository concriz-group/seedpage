'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { startWizard } = require('./wizard-server');
const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');

test('startWizard: serves the page and its API on 127.0.0.1, with a session key', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'wizard-'));
  const clientFile = path.join(home, 'client.json');
  fs.writeFileSync(clientFile, JSON.stringify({ installed: { client_id: 'C', client_secret: 'S' } }));
  const t = createTranslator({ catalogs: CATALOGS, locale: 'pt-BR' });
  const wizard = await startWizard({ t, google: { home, clientFile }, openUrl: () => {} });
  try {
    const { origin, searchParams } = new URL(wizard.url);
    const page = await fetch(`${origin}/`);
    assert.match(await page.text(), /wizard\.js/);
    // SeedPage's own mark as the tab's icon, the same file as the author interface's
    const icon = await fetch(`${origin}/logo.svg`);
    assert.deepStrictEqual([icon.status, icon.headers.get('content-type'), await icon.text()], [200, 'image/svg+xml', require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'author', 'logo.svg'), 'utf8')]);
    assert.strictEqual(typeof wizard.actions.online, 'function', 'publishing without the page goes through the wizard');
    const state = await (await fetch(`${origin}/api/state`, { headers: { 'x-wizard-key': searchParams.get('k') } })).json();
    assert.deepStrictEqual([state.account, state.starters.map((s) => s.name), state.texts['wizard.title']], [null, ['barber', 'blog', 'business', 'menu', 'ngo', 'portfolio', 'product', 'restaurant', 'shop', 'wellness'], 'Crie seu site']);
    const preview = await fetch(`${origin}/api/preview`, { method: 'POST', headers: { 'x-wizard-key': searchParams.get('k') }, body: JSON.stringify({ starter: 'blog', language: 'pt-BR' }) });
    const { url } = await preview.json();
    assert.match(url, /^http:\/\/b-[0-9a-f]+\.localhost:\d+\/$/);
    const big = await fetch(`${origin}/api/preview`, { method: 'POST', headers: { 'x-wizard-key': searchParams.get('k') }, body: 'x'.repeat(5 * 1024 * 1024) }).catch((err) => err);
    assert.ok(big instanceof Error || big.status >= 400, 'a body over the limit is refused');
  } finally {
    await wizard.close();
  }
});

test('wizard server: a Drive site is built through its store, with the live base path when publishing', async () => {
  const { buildDriveSite } = require('./wizard-server');
  const { createFakeDrive } = require('./drive-client');
  const fake = require('../fixtures/site-fake');
  const drive = createFakeDrive({ files: structuredClone(fake.files), docs: structuredClone(fake.docs), sheets: structuredClone(fake.sheets), bytes: fake.bytes });
  const asked = [];
  const files = await buildDriveSite(async (root) => (asked.push(root), drive), true)(fake.ID.ROOT);
  assert.deepStrictEqual(asked, [fake.ID.ROOT]);
  assert.ok(files.some((f) => f.path === '/index.html'));
});

test('wizard server: a site kept in a folder is built from it', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { buildFolderSite } = require('./wizard-server');
  const { loadStarter } = require('./starter-files');
  const { starterFolder, writeFolder } = require('./files-site');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-folder-'));
  const pkg = loadStarter('restaurant');
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos }));
  const files = await buildFolderSite(false)(dir);
  assert.ok(files.some((f) => f.path === '/en/index.html' || f.path === '/index.html'));
});

test('wizard server: opens without a Google client, for a site kept on GitHub; asking Google says what is missing', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { createWizard } = require('./wizard-server');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-nogoogle-'));
  const wizard = createWizard({ port: 1, host: 'author.localhost:1', t: (k) => k, google: { access: 'user', home, clientFile: path.join(home, 'google-client.json') }, openUrl: () => {}, githubClient: 'CID' });
  assert.deepStrictEqual(wizard.actions.state().storages, ['folder', 'git', 'drive']);
  assert.strictEqual(wizard.actions.state().account, null);
  await assert.rejects(wizard.actions.login(), { code: 'missing_client' });
});

test('wizard server: a starter\'s color combinations from its theme, each drawn by its dark color and its accent', () => {
  const { themePalettes } = require('./wizard-server');
  const { loadStarter } = require('./starter-files');
  const palettes = themePalettes(loadStarter('restaurant'));
  assert.strictEqual(palettes.length, 5);
  assert.deepStrictEqual(palettes[0].swatch, ['#415647', '#d4a548']);
  assert.strictEqual(palettes[0].label['pt-BR'], 'Verde e dourado');
  const canteen = themePalettes(loadStarter('menu'));
  assert.deepStrictEqual(canteen[1].swatch, ['#151614', '#ff9b54'], 'the theme\'s own dark color when a combination keeps it');
  assert.deepStrictEqual(themePalettes({ conf: { site: { site: [['key', 'value']] } } }), []);
});
