'use strict';

/**
 * Google clients: the builder (read-only scopes, ADC or a key file) or the
 * person's own sign-in (feature 023).
 */

const path = require('path');
const { ConfigError } = require('./config-error');
const { readSecret, writeSecret } = require('./local-secrets');
const { signedInClient } = require('./desktop-auth');
const { isSignedOut } = require('./google-errors');

const SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
];

async function createBuilderDrive({ keyFile = null, onWait } = {}) {
  const { google } = require('googleapis'); // loaded only on the real-Drive path
  const auth = new google.auth.GoogleAuth({ keyFile: keyFile || undefined, scopes: SCOPES });
  const client = await auth.getClient();
  const { createGoogleDrive } = require('./drive-client');
  return createGoogleDrive({
    drive: google.drive({ version: 'v3', auth: client }),
    docs: google.docs({ version: 'v1', auth: client }),
    sheets: google.sheets({ version: 'v4', auth: client }),
    auth: client,
    onWait,
  });
}

/** The person's own sign-in, with the install's own OAuth client: reads and writes what they may change in Drive. */
const USER_SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
];
const WRITE_SCOPE = 'https://www.googleapis.com/auth/drive';

/** A kept sign-in made before writes were asked for (read scopes only) must be made again. */
const canWrite = (tokens) => !tokens.scope || tokens.scope.split(' ').includes(WRITE_SCOPE);

/** Where the person's sign-ins are kept (outside the repository). */
const googleFiles = (home) => ({
  user: path.join(home, 'google-user.json'),
  sites: path.join(home, 'sites.json'),
  github: path.join(home, 'github.json'),
  cloudflare: path.join(home, 'cloudflare.json'),
});

/** The Desktop app OAuth client, from the file Google Cloud gives. */
function desktopClient(clientFile) {
  const file = readSecret(clientFile);
  if (!file?.installed) throw new ConfigError('cli.google', 'missing_client', { file: clientFile });
  return file.installed;
}

/** Keeps the OAuth client file downloaded from the install's own Google Cloud project where SeedPage reads it. */
function saveDesktopClient(from, to) {
  desktopClient(from);
  writeSecret(to, readSecret(from));
}

/**
 * The Drive a site is read through, as configured (feature 023):
 * - `user` (the default): the person's own sign-in, reading and writing directly;
 * - `service-account`: the builder identity (CI publishing).
 * onWait hears each wait Google asks for (drive-client.js).
 */
async function createSiteDrive({ access, keyFile = null, home, clientFile, onWait }) {
  if (access === 'service-account') return createBuilderDrive({ keyFile, onWait });
  const files = googleFiles(home);
  const tokens = readSecret(files.user);
  if (!tokens || !canWrite(tokens)) throw new ConfigError('cli.google', 'not_signed_in', {});
  const { google } = require('googleapis');
  const auth = signedInClient({ client: desktopClient(clientFile), tokens });
  const { createGoogleDrive } = require('./drive-client');
  return createGoogleDrive({
    drive: google.drive({ version: 'v3', auth }),
    docs: google.docs({ version: 'v1', auth }),
    sheets: google.sheets({ version: 'v4', auth }),
    auth,
    onWait,
  });
}

/**
 * checkSignIn({ home, clientFile, refresh }) -> 'none' (no sign-in kept) | 'ok' | 'signed_out' (Google refuses it:
 * expired or removed) | 'unknown' (no answer, offline): asked once with its refresh token, so the list of sites
 * can say so before a site is opened
 */
async function checkSignIn({ home, clientFile, refresh = (auth) => auth.refreshAccessToken() }) {
  const tokens = readSecret(googleFiles(home).user);
  if (!tokens?.refresh_token) return 'none';
  try {
    await refresh(signedInClient({ client: desktopClient(clientFile), tokens }));
    return 'ok';
  } catch (err) {
    return isSignedOut(err) ? 'signed_out' : 'unknown';
  }
}

/** Storage client for the build history bucket (read and write, nothing else). */
async function createHistoryStorage() {
  const { google } = require('googleapis');
  const auth = new google.auth.GoogleAuth({ scopes: ['https://www.googleapis.com/auth/devstorage.read_write'] });
  return google.storage({ version: 'v1', auth: await auth.getClient() });
}

module.exports = { checkSignIn, saveDesktopClient, canWrite, createBuilderDrive, createSiteDrive, createHistoryStorage, desktopClient, googleFiles, SCOPES, USER_SCOPES };
