'use strict';

/**
 * Google sign-in for SeedPage on the person's computer: the browser opens
 * Google's own consent screen, which sends the answer back to a one-time
 * address on this machine (loopback), with PKCE. Uses the "Desktop app" OAuth
 * client, whose secret is not a real secret (Google says so for installed apps).
 */

const http = require('http');
const crypto = require('crypto');

const DONE_PAGE = '<!doctype html><meta charset="utf-8"><p style="font-family:sans-serif">Signed in. You can close this tab and go back to SeedPage.</p>';

const googleOAuth2 = () => require('googleapis').google.auth.OAuth2;

/** signIn({ client, scopes, openUrl }) -> tokens ({ access_token, refresh_token, scope, ... }) */
function signIn({ client, scopes, openUrl, OAuth2 = googleOAuth2(), timeoutMs = 5 * 60 * 1000 }) {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    const timer = setTimeout(() => {
      server.close();
      reject(new Error('sign-in timed out'));
    }, timeoutMs);
    server.listen(0, '127.0.0.1', () => {
      const redirect = `http://127.0.0.1:${server.address().port}`;
      const oauth = new OAuth2(client.client_id, client.client_secret, redirect);
      const verifier = crypto.randomBytes(32).toString('base64url');
      const state = crypto.randomBytes(16).toString('hex');
      server.on('request', async (req, res) => {
        const answer = new URL(req.url, redirect);
        if (answer.searchParams.get('state') !== state) {
          res.statusCode = 400;
          res.end();
          return;
        }
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.end(DONE_PAGE);
        clearTimeout(timer);
        server.close();
        const code = answer.searchParams.get('code');
        if (!code) {
          reject(new Error(`sign-in refused: ${answer.searchParams.get('error') || 'no code'}`));
          return;
        }
        try {
          resolve((await oauth.getToken({ code, codeVerifier: verifier })).tokens);
        } catch (err) {
          reject(err);
        }
      });
      openUrl(
        oauth.generateAuthUrl({
          access_type: 'offline',
          prompt: 'consent',
          scope: scopes,
          state,
          code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
          code_challenge_method: 'S256',
        })
      );
    });
  });
}

/** An authenticated OAuth2 client from stored tokens, refreshing them by itself. */
function signedInClient({ client, tokens, OAuth2 = googleOAuth2() }) {
  const oauth = new OAuth2(client.client_id, client.client_secret);
  oauth.setCredentials(tokens);
  return oauth;
}

module.exports = { signIn, signedInClient };
