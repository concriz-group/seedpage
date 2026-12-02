'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createGoogleSetup, emailOf } = require('./google-setup');
const { readSecret } = require('./local-secrets');
const { starterSite } = require('./starter-site');
const { createFakeDrive } = require('./drive-client');
const { USER_SCOPES } = require('./google-clients');

const idToken = (claims) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
const SITE = starterSite({ manifest: { name: 'm', title: 'M' }, conf: { site: { site: [['key', 'value']] }, templates: {} }, pages: [], fragments: [], pageSettings: {}, fragmentSettings: {}, data: {} });

// expired: how many writes Google refuses as a sign-in it no longer accepts
function setup({ site = SITE, expired = 0, docs = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-'));
  const files = { user: path.join(dir, 'user.json') };
  const said = [];
  const calls = { signIn: 0, scopes: null, write: null, refused: 0 };
  const written = [];
  const deps = {
    signIn: async ({ scopes }) => ((calls.signIn += 1), (calls.scopes = scopes), { access_token: 'A', id_token: idToken({ email: 'ana@example.com' }) }),
    signedInClient: ({ tokens }) => ({ tokens }),
    createGoogleDrive: (clients) => {
      assert.deepStrictEqual(Object.keys(clients), ['drive', 'docs', 'sheets']);
      // one Drive for the whole test, to read what the setup wrote
      if (calls.drive) return calls.drive;
      return (calls.drive = Object.assign(createFakeDrive(site), {
        setSiteValue: async (...args) => {
          if (calls.refused < expired) {
            calls.refused += 1;
            throw Object.assign(new Error('invalid_grant'), { response: { data: { error: 'invalid_grant' } } });
          }
          written.push(args);
        },
      }));
    },
    writeStarterSite: async (args) => ((calls.write = args), { rootId: 'ROOT', name: args.values.name, docs }),
  };
  const apis = () => ({ drive: () => 'DRIVE', docs: () => 'DOCS', sheets: () => 'SHEETS' });
  const g = createGoogleSetup({ client: {}, files, openUrl: () => {}, say: (code, params) => said.push(params ? [code, params] : code), apis, deps });
  return { g, files, said, calls, written };
}

test('emailOf: the e-mail of the ID token, null without one', () => {
  assert.strictEqual(emailOf({ id_token: idToken({ email: 'a@b.c' }) }), 'a@b.c');
  assert.strictEqual(emailOf({}), null);
});

test('login asks to read and write and keeps the sign-in; create signs in once and writes the starter with the person\'s choices', async () => {
  const { g, files, said, calls } = setup();
  assert.strictEqual(g.account(), null);
  const site = await g.create({ pkg: { manifest: { title: 'Bistro Verde' } }, values: { name: 'Mine' }, images: {} });
  assert.deepStrictEqual(site, { rootId: 'ROOT', name: 'Mine', url: 'https://drive.google.com/drive/folders/ROOT' });
  assert.deepStrictEqual([calls.write.drive, calls.write.sheets, calls.write.parentId], ['DRIVE', 'SHEETS', null]);
  assert.deepStrictEqual(g.account(), { email: 'ana@example.com' });
  assert.deepStrictEqual(calls.scopes, USER_SCOPES);
  assert.strictEqual(readSecret(files.user).access_token, 'A');
  await g.create({ pkg: { manifest: { title: 'x' } }, values: { name: 'Again' }, images: {} });
  assert.strictEqual(calls.signIn, 1, 'the sign-in is reused');
  assert.deepStrictEqual(said.slice(0, 3), ['signIn', ['creating', { starter: 'Bistro Verde' }], ['created', { name: 'Mine', url: site.url, root: 'ROOT' }]]);
  assert.strictEqual(await g.login(), 'ana@example.com');
});

test('setSetting: finds the site\'s settings Sheet and writes the setting with the person\'s sign-in', async () => {
  const { g, written } = setup();
  await g.setSetting(SITE.rootId, 'domain', 'https://ana.github.io/m');
  assert.deepStrictEqual(written, [['STARTER_m_conf_site', 'domain', 'https://ana.github.io/m']]);
  const bare = setup({ site: { ...SITE, files: { ...SITE.files, [SITE.rootId]: [] } } });
  await assert.rejects(bare.g.setSetting(SITE.rootId, 'domain', 'x'), /no site settings/);
});

test('getSetting: a key of the site\'s settings, read with the person\'s sign-in; none is empty', async () => {
  const site = starterSite({ manifest: { name: 'm', title: 'M' }, conf: { site: { site: [['key', 'value'], ['domain', 'https://seedpage.uk']] }, templates: {} }, pages: [], fragments: [], pageSettings: {}, fragmentSettings: {}, data: {} });
  const { g } = setup({ site });
  assert.strictEqual(await g.getSetting(site.rootId, 'domain'), 'https://seedpage.uk');
  assert.strictEqual(await g.getSetting(site.rootId, 'theme'), '');
  const bare = setup({ site: { ...SITE, files: { ...SITE.files, [SITE.rootId]: [] } } });
  assert.strictEqual(await bare.g.getSetting(SITE.rootId, 'domain'), '');
});

test('a sign-in Google no longer accepts (invalid_grant) signs in again once, other refusals stop', async () => {
  const once = setup({ expired: 1 });
  await once.g.login();
  await once.g.setSetting(SITE.rootId, 'domain', 'x');
  assert.deepStrictEqual([once.calls.signIn, once.written.length], [2, 1]);
  const twice = setup({ expired: 5 });
  await twice.g.login();
  await assert.rejects(() => twice.g.setSetting(SITE.rootId, 'domain', 'x'), /invalid_grant/);
  assert.strictEqual(twice.calls.signIn, 2, 'signed in again only once');
});

test('create names the pieces of each Doc made from HTML as the starter names them', async () => {
  const { exampleDoc } = require('./example-doc');
  const { parseDocBlocks } = require('./doc-blocks');
  const model = { title: 'Home', content: [{ name: 'main', rows: [] }, { name: 'lead', id: 'lead', rows: [['Welcome']] }, { p: 'Text', id: 'intro' }] };
  const site = { ...SITE, docs: { ...SITE.docs, DOC1: { ...exampleDoc({ documentId: 'DOC1', title: 'Home', blocks: model.content }), namedRanges: {} } } };
  const { g, calls } = setup({ site, docs: [{ docId: 'DOC1', model }, { docId: 'DOC1', model: { content: [] } }] });
  const out = await g.create({ pkg: { manifest: { title: 'x' } }, values: { name: 'Named' }, images: {} });
  assert.deepStrictEqual(Object.keys(out), ['rootId', 'name', 'url']);
  const ids = parseDocBlocks(await calls.drive.getDoc('DOC1')).blocks.map((b) => b.id);
  assert.deepStrictEqual(ids, [null, 'lead', 'intro']);
});
