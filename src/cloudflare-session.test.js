'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { cloudflareSession } = require('./cloudflare-session');
const { createCloudflare } = require('./cloudflare');
const { createFakeCloudflare } = require('../fixtures/cloudflare-fake');
const { readSecret } = require('./local-secrets');

function setup(options) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cf-')), 'cloudflare.json');
  const fake = createFakeCloudflare(options);
  const session = cloudflareSession({ file, makeCloudflare: ({ token }) => createCloudflare({ token, fetch: fake.fetch }) });
  return { file, fake, session };
}

test('connect: a checked token is kept with its one account; the token is never given back', async () => {
  const { file, session } = setup();
  assert.deepStrictEqual(session.state(), { connected: false });
  assert.deepStrictEqual(await session.connect(' test-token '), { account: { id: 'acc1', name: "Ana's account" } });
  assert.deepStrictEqual(readSecret(file), { token: 'test-token', account: { id: 'acc1', name: "Ana's account" } });
  if (process.platform !== 'win32') assert.strictEqual(fs.statSync(file).mode & 0o777, 0o600);
  assert.deepStrictEqual(session.state(), { connected: true, account: { id: 'acc1', name: "Ana's account" } });
});

test('connect: a token reaching several accounts asks which, and keeps nothing until then', async () => {
  const accounts = [{ id: 'a1', name: 'One' }, { id: 'a2', name: 'Two' }];
  const { file, session } = setup({ tokens: { t: { accounts, pages: true } } });
  assert.deepStrictEqual(await session.connect('t'), { accounts });
  assert.strictEqual(readSecret(file), null);
  assert.deepStrictEqual(await session.connect('t', 'a2'), { account: { id: 'a2', name: 'Two' } });
  await assert.rejects(session.connect('t', 'a9'), { code: 'cloudflare_permission' });
});

test('connect: a token not valid, or without Pages, is refused and not kept', async () => {
  const { file, session } = setup({ tokens: { weak: { accounts: [{ id: 'a1', name: 'A' }], pages: false } } });
  await assert.rejects(session.connect('nope'), { code: 'cloudflare_token_invalid' });
  await assert.rejects(session.connect('weak'), { code: 'cloudflare_permission' });
  await assert.rejects(session.connect('  '), { code: 'cloudflare_token_invalid' });
  assert.strictEqual(readSecret(file), null);
});

test('withCloudflare: work with the kept token; none, or one refused, asks for a token again', async () => {
  const { file, session, fake } = setup();
  await assert.rejects(session.withCloudflare(async () => 'x'), { code: 'cloudflare_token_needed' });
  await session.connect('test-token');
  assert.strictEqual(await session.withCloudflare(async (cf, account) => (await cf.accounts(), account.id)), 'acc1');
  await assert.rejects(session.withCloudflare(async () => {
    throw Object.assign(new Error('revoked'), { status: 401, code: 'cloudflare_token_invalid' });
  }), { code: 'cloudflare_token_needed' });
  assert.deepStrictEqual(readSecret(file), {}, 'forgotten');
  await session.connect('test-token');
  await assert.rejects(session.withCloudflare(async () => {
    throw Object.assign(new Error('boom'), { status: 500, code: 'cloudflare_failed' });
  }), { code: 'cloudflare_failed' });
  assert.strictEqual(session.state().connected, true, 'other failures keep it');
  await assert.rejects(session.withCloudflare(async () => {
    throw Object.assign(new Error('GitHub 401'), { status: 401 });
  }), { status: 401 });
  assert.strictEqual(session.state().connected, true, 'another service refusing its own sign-in keeps it');
});

test('forget: the token leaves this computer', async () => {
  const { file, session } = setup();
  await session.connect('test-token');
  assert.deepStrictEqual(session.forget(), { connected: false });
  assert.deepStrictEqual(readSecret(file), {});
});
