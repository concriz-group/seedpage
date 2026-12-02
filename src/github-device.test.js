'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { signInWithCode } = require('./github-device');

function fakeGitHub(answers, start = { device_code: 'D', user_code: 'ABCD-1234', verification_uri: 'https://github.com/login/device', interval: 5, expires_in: 900 }) {
  const seen = [];
  const fetch = async (url, { body }) => {
    seen.push([url, Object.fromEntries(new URLSearchParams(body))]);
    return { json: async () => (url.endsWith('/device/code') ? start : answers.shift()) };
  };
  return { fetch, seen };
}

test('signInWithCode: shows the code, waits while the person allows, slows down when asked', async () => {
  const gh = fakeGitHub([{ error: 'authorization_pending' }, { error: 'slow_down', interval: 10 }, { access_token: 'TOKEN' }]);
  const waits = [];
  const shown = [];
  const token = await signInWithCode({ clientId: 'CID', fetch: gh.fetch, sleep: async (ms) => waits.push(ms), show: (s) => shown.push(s) });
  assert.strictEqual(token, 'TOKEN');
  assert.deepStrictEqual(shown, [{ code: 'ABCD-1234', url: 'https://github.com/login/device' }]);
  assert.deepStrictEqual(waits, [5000, 5000, 10000]);
  assert.deepStrictEqual(gh.seen[0][1], { client_id: 'CID', scope: 'public_repo' });
  assert.strictEqual(gh.seen[1][1].grant_type, 'urn:ietf:params:oauth:grant-type:device_code');
});

test('signInWithCode: refused, unavailable or expired', async () => {
  await assert.rejects(() => signInWithCode({ clientId: 'C', fetch: fakeGitHub([{ error: 'access_denied' }]).fetch, sleep: async () => {}, show: () => {} }), { code: 'access_denied' });
  await assert.rejects(() => signInWithCode({ clientId: 'C', fetch: fakeGitHub([], { error: 'device_flow_disabled' }).fetch, sleep: async () => {}, show: () => {} }), { code: 'device_flow_disabled' });
  await assert.rejects(() => signInWithCode({ clientId: 'C', fetch: fakeGitHub([], {}).fetch, sleep: async () => {}, show: () => {} }), { code: 'device_flow_unavailable' });
  await assert.rejects(() => signInWithCode({ clientId: 'C', fetch: fakeGitHub([{}]).fetch, sleep: async () => {}, show: () => {} }), { code: 'failed' });
  let clock = 0;
  const pending = fakeGitHub(Array(10).fill({ error: 'authorization_pending' }), { device_code: 'D', user_code: 'X', verification_uri: 'u', expires_in: 20 });
  await assert.rejects(() => signInWithCode({ clientId: 'C', fetch: pending.fetch, sleep: async (ms) => { clock += ms; }, show: () => {}, now: () => clock }), { code: 'expired_token' });
  const slow = fakeGitHub([{ error: 'slow_down' }, { access_token: 'T' }]);
  const waits = [];
  await signInWithCode({ clientId: 'C', fetch: slow.fetch, sleep: async (ms) => waits.push(ms), show: () => {} });
  assert.deepStrictEqual(waits, [5000, 10000], 'slow_down without an interval adds five seconds');
});
