'use strict';

/**
 * Setting up a site in the person's Google account, shared by the CLI and the
 * wizard: the person's own sign-in (reads and writes directly), creating a starter
 * in their Drive and writing its settings. Progress goes to `say(code, params)`.
 */

const { readSecret, writeSecret } = require('./local-secrets');
const { signIn, signedInClient } = require('./desktop-auth');
const { USER_SCOPES } = require('./google-clients');
const { writeStarterSite } = require('./drive-writer');
const { starterNameRequests } = require('./starter-names');
const { createGoogleDrive } = require('./drive-client');
const { discoverSite } = require('./discover-site');
const { keyValues } = require('./sheet-tabs');

const folderUrl = (id) => `https://drive.google.com/drive/folders/${id}`;

/** The account e-mail in a sign-in's ID token, or null. */
function emailOf(tokens) {
  try {
    return JSON.parse(Buffer.from(tokens.id_token.split('.')[1], 'base64url').toString()).email || null;
  } catch {
    return null;
  }
}

function createGoogleSetup({
  client,
  files,
  openUrl,
  say = () => {},
  apis = () => require('googleapis').google,
  deps = { signIn, signedInClient, createGoogleDrive, writeStarterSite },
}) {
  const tokens = () => readSecret(files.user);
  // the OAuth client is read when Google is used: a site kept on GitHub needs none
  const clientOf = () => (typeof client === 'function' ? client() : client);

  async function login() {
    say('signIn');
    const fresh = await deps.signIn({ client: clientOf(), scopes: USER_SCOPES, openUrl });
    writeSecret(files.user, fresh);
    return emailOf(fresh);
  }

  async function auth() {
    if (!tokens()) await login();
    return deps.signedInClient({ client: clientOf(), tokens: tokens() });
  }

  // a kept sign-in Google stopped accepting (expired or revoked) is replaced once by a new one
  const directDrive = (auth) => {
    const google = apis();
    return deps.createGoogleDrive({ drive: google.drive({ version: 'v3', auth }), docs: google.docs({ version: 'v1', auth }), sheets: google.sheets({ version: 'v4', auth }) });
  };

  async function signedIn(work) {
    try {
      return await work(await auth());
    } catch (err) {
      if ((err.response?.data?.error || err.message) !== 'invalid_grant') throw err;
      await login();
      return work(await auth());
    }
  }

  /** Writes a starter into the person's Drive -> { rootId, name, url } */
  async function create({ pkg, values, images, parentId = null }) {
    const signedIn = await auth();
    say('creating', { starter: pkg.manifest.title });
    const google = apis();
    const site = await deps.writeStarterSite({
      drive: google.drive({ version: 'v3', auth: signedIn }),
      sheets: google.sheets({ version: 'v4', auth: signedIn }),
      pkg,
      values,
      images,
      parentId,
    });
    // the pieces named as the starter names them, so its layout (spans, widths) finds them (feature 036)
    const drive = directDrive(signedIn);
    for (const { docId, model } of site.docs || []) {
      const requests = starterNameRequests(await drive.getDoc(docId), model);
      if (requests.length) await drive.updateDoc(docId, requests);
    }
    const out = { rootId: site.rootId, name: site.name, url: folderUrl(site.rootId) };
    say('created', { name: out.name, url: out.url, root: out.rootId });
    return out;
  }

  /** Writes a key of a site's settings (conf/site), any site the person may change, not only one SeedPage made */
  async function setSetting(root, key, value) {
    await signedIn(async (auth) => {
      const drive = directDrive(auth);
      const siteMap = await discoverSite(drive, root);
      if (!siteMap.settings) throw Object.assign(new Error('no site settings'), { code: 'missing_site_settings' });
      await drive.setSiteValue(siteMap.settings.fileId, key, value);
    });
  }

  /** A key of a site's settings (conf/site), '' when it has none */
  async function getSetting(root, key) {
    return signedIn(async (auth) => {
      const drive = directDrive(auth);
      const siteMap = await discoverSite(drive, root);
      if (!siteMap.settings) return '';
      return keyValues((await drive.getSheet(siteMap.settings.fileId)).site)[key] || '';
    });
  }

  // a site's folder in Drive: to the trash (Drive keeps it 30 days), back from it, or gone for good
  const onFolder = (action) => (root) => signedIn(async (auth) => directDrive(auth)[action](root));

  return { account: () => (tokens() ? { email: emailOf(tokens()) } : null), login, create, setSetting, getSetting, trashFolder: onFolder('trashFile'), restoreFolder: onFolder('untrashFile'), deleteFolder: onFolder('deleteFile') };
}

module.exports = { createGoogleSetup, emailOf };
