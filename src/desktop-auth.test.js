'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { signIn, signedInClient } = require('./desktop-auth');

class FakeOAuth2 {
  constructor(id, secret, redirect) {
    Object.assign(this, { id, secret, redirect });
  }
  generateAuthUrl(opts) {
    this.opts = opts;
    FakeOAuth2.last = this;
    return `https://accounts.example/auth?redirect=${encodeURIComponent(this.redirect)}&state=${opts.state}`;
  }
  async getToken({ code, codeVerifier }) {
    return { tokens: { access_token: `token-for-${code}`, verifier: codeVerifier } };
  }
  setCredentials(tokens) {
    this.tokens = tokens;
  }
}

const browser = (query) => async (url) => {
  const u = new URL(url);
  const back = new URL(u.searchParams.get('redirect'));
  const state = query.state === undefined ? u.searchParams.get('state') : query.state;
  const params = new URLSearchParams({ ...query, state });
  await fetch(`${back.origin}/?${params}`).catch(() => {});
};

test('signIn: Google answers on a loopback address with the code; PKCE and offline access are asked', async () => {
  const tokens = await signIn({ client: { client_id: 'C', client_secret: 'S' }, scopes: ['a', 'b'], openUrl: browser({ code: 'XYZ' }), OAuth2: FakeOAuth2 });
  assert.strictEqual(tokens.access_token, 'token-for-XYZ');
  const { opts, redirect } = FakeOAuth2.last;
  assert.match(redirect, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.deepStrictEqual([opts.access_type, opts.code_challenge_method, opts.scope], ['offline', 'S256', ['a', 'b']]);
  assert.ok(tokens.verifier && opts.code_challenge && tokens.verifier !== opts.code_challenge);
});

test('signIn: a refusal is an error; a wrong state is ignored until the right answer or the time limit', async () => {
  await assert.rejects(signIn({ client: {}, scopes: [], openUrl: browser({ error: 'access_denied' }), OAuth2: FakeOAuth2 }), /access_denied/);
  await assert.rejects(signIn({ client: {}, scopes: [], openUrl: browser({ code: 'X', state: 'forged' }), OAuth2: FakeOAuth2, timeoutMs: 300 }), /timed out/);
});

test('signedInClient: stored tokens on the Desktop app client', () => {
  const oauth = signedInClient({ client: { client_id: 'C', client_secret: 'S' }, tokens: { refresh_token: 'R' }, OAuth2: FakeOAuth2 });
  assert.deepStrictEqual([oauth.id, oauth.tokens], ['C', { refresh_token: 'R' }]);
});
