'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { checkSignIn, saveDesktopClient, canWrite, createSiteDrive, desktopClient, googleFiles, USER_SCOPES } = require('./google-clients');
const { writeSecret } = require('./local-secrets');

const home = () => fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-home-'));

test('createSiteDrive: the person’s sign-in needs a stored login and the Desktop app client', async () => {
  const dir = home();
  await assert.rejects(createSiteDrive({ access: 'user', root: 'R', home: dir, clientFile: path.join(dir, 'client.json') }), (err) => err.code === 'not_signed_in');
  writeSecret(googleFiles(dir).user, { refresh_token: 'R' });
  await assert.rejects(createSiteDrive({ access: 'user', root: 'R', home: dir, clientFile: path.join(dir, 'client.json') }), (err) => err.code === 'missing_client');
  writeSecret(path.join(dir, 'client.json'), { installed: { client_id: 'C', client_secret: 'S' } });
  const drive = await createSiteDrive({ access: 'user', root: 'R', home: dir, clientFile: path.join(dir, 'client.json') });
  assert.strictEqual(typeof drive.listFolder, 'function');
  assert.deepStrictEqual(desktopClient(path.join(dir, 'client.json')), { client_id: 'C', client_secret: 'S' });
});

test('scopes: the person\'s sign-in reads and writes Drive, Docs and Sheets', () => {
  assert.ok(['drive', 'documents', 'spreadsheets'].every((s) => USER_SCOPES.includes(`https://www.googleapis.com/auth/${s}`)));
  assert.ok(canWrite({ scope: USER_SCOPES.join(' ') }) && canWrite({}));
  assert.ok(!canWrite({ scope: 'openid https://www.googleapis.com/auth/drive.readonly' }), 'a sign-in made before writes is made again');
});

test('saveDesktopClient: keeps a Desktop app client file where SeedPage reads it, refuses anything else', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'client-'));
  const from = path.join(dir, 'download.json');
  const to = path.join(dir, 'cms', 'google-client.json');
  fs.writeFileSync(from, JSON.stringify({ installed: { client_id: 'id' } }));
  saveDesktopClient(from, to);
  assert.deepStrictEqual(desktopClient(to), { client_id: 'id' });
  fs.writeFileSync(from, JSON.stringify({ web: {} }));
  assert.throws(() => saveDesktopClient(from, path.join(dir, 'other.json')), (err) => err.code === 'missing_client');
});

test('checkSignIn: whether Google still takes the stored sign-in, asked once with its refresh token', async () => {
  const dir = home();
  const clientFile = path.join(dir, 'client.json');
  writeSecret(clientFile, { installed: { client_id: 'C', client_secret: 'S' } });
  assert.strictEqual(await checkSignIn({ home: dir, clientFile, refresh: async () => {} }), 'none');
  writeSecret(googleFiles(dir).user, { refresh_token: 'R' });
  const seen = [];
  assert.strictEqual(await checkSignIn({ home: dir, clientFile, refresh: async (auth) => seen.push(auth.credentials.refresh_token) }), 'ok');
  assert.deepStrictEqual(seen, ['R']);
  const refused = Object.assign(new Error('invalid_grant'), { response: { data: { error: 'invalid_grant' } } });
  assert.strictEqual(await checkSignIn({ home: dir, clientFile, refresh: async () => { throw refused; } }), 'signed_out');
  assert.strictEqual(await checkSignIn({ home: dir, clientFile, refresh: async () => { throw new Error('ENOTFOUND oauth2.googleapis.com'); } }), 'unknown', 'offline');
  assert.strictEqual(await checkSignIn({ home: dir, clientFile: path.join(dir, 'none.json'), refresh: async () => {} }), 'unknown', 'no client file');
});
