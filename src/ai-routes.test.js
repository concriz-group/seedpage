'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createAiRoutes } = require('./ai-routes');
const { createAiSettings } = require('./ai-settings');

const HOST = 'author.demo.localhost:8787';
const SAME = { host: HOST, origin: `http://${HOST}` };
const KEY = 'sk-ant-good-key-1234';

function setup({ chat = {} } = {}) {
  let signedIn = true;
  const providers = [
    {
      id: 'anthropic', label: 'Anthropic', keyPage: 'https://keys.example/anthropic', needsKey: true,
      models: [{ id: 'claude-opus-5-5', label: 'Opus' }, { id: 'claude-haiku-5-5', label: 'Haiku' }],
      test: async (key) => {
        if (key !== KEY) throw Object.assign(new Error('bad'), { code: 'bad_key' });
        return {};
      },
    },
    {
      id: 'openai', label: 'OpenAI', keyPage: 'https://keys.example/openai', needsKey: true, models: null,
      test: async (key) => {
        if (key !== 'sk-openai') throw Object.assign(new Error('bad'), { code: 'bad_key' });
        return { models: [{ id: 'gpt-5', label: 'gpt-5' }] };
      },
    },
    {
      id: 'anthropic-signin', label: 'Anthropic (ant)', keyPage: 'https://docs.example', needsKey: false, models: [{ id: 'claude-opus-5-5', label: 'Opus' }],
      test: async (key) => {
        assert.strictEqual(key, '', 'a sign-in is tested without a key');
        if (!signedIn) throw Object.assign(new Error('none'), { code: 'no_signin' });
        return {};
      },
    },
  ];
  const settings = createAiSettings({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'cms-ai-routes-')), providers });
  const calls = [];
  const fakeChat = {
    view: async (site) => ({ site, shown: [] }),
    clear: async (site) => calls.push(['clear', site]),
    send: async ({ site, message, address, emit }) => {
      calls.push(['send', site, message, address]);
      emit({ type: 'text', text: 'Hi' });
      emit({ type: 'done' });
    },
    apply: async ({ id, emit }) => {
      if (id === 'old') throw Object.assign(new Error('stale'), { code: 'stale_plan' });
      emit({ type: 'step', index: 0, ok: true });
      emit({ type: 'done' });
    },
    cancel: async ({ id }) => {
      if (id === 'old') throw Object.assign(new Error('stale'), { code: 'stale_plan' });
      return { plans: { [id]: { state: 'cancelled' } } };
    },
    ...chat,
  };
  const routes = createAiRoutes({ chat: fakeChat, settings, providers });
  const call = async (method, name, body, headers = SAME) => {
    const out = await routes.handle('demo', { method, path: `/seedpage/api/${name}`, headers, body: body === undefined ? '' : JSON.stringify(body) });
    return out && typeof out.body === 'string' ? { ...out, body: JSON.parse(out.body) } : out;
  };
  const lines = async (out) => {
    const written = [];
    await out.stream((line) => written.push(line));
    return written.map((line) => JSON.parse(line));
  };
  return { call, calls, lines, settings, signOut: () => { signedIn = false; } };
}

test('ai routes: no key at first, a wrong key refused, a good one saved and shown by its end', async () => {
  const { call, settings } = setup();
  const first = await call('GET', 'ai');
  assert.deepStrictEqual([first.body.key, first.body.model, first.body.providers.map((p) => p.id)], [null, 'claude-opus-5-5', ['anthropic', 'openai', 'anthropic-signin']]);
  assert.ok(first.body.providers.every((p) => p.keyPage.startsWith('https://') && typeof p.needsKey === 'boolean'));
  const wrong = await call('POST', 'ai', { action: 'save_key', key: 'nope' });
  assert.deepStrictEqual([wrong.body.ok, wrong.body.code, wrong.body.key], [false, 'bad_key', null]);
  assert.strictEqual((await call('POST', 'ai', { action: 'save_key', key: ' ' })).body.code, 'bad_key');
  assert.strictEqual((await call('POST', 'ai', { action: 'test' })).body.code, 'no_key');
  const good = await call('POST', 'ai', { action: 'save_key', provider: 'anthropic', key: KEY });
  assert.deepStrictEqual([good.body.ok, good.body.key.last4], [true, '1234']);
  assert.ok(!JSON.stringify(good.body).includes(KEY), 'the key never goes back to the page');
  assert.strictEqual((await call('POST', 'ai', { action: 'test' })).body.ok, true);
  assert.strictEqual((await call('POST', 'ai', { action: 'model', model: 'claude-haiku-5-5' })).body.model, 'claude-haiku-5-5');
  assert.strictEqual((await call('POST', 'ai', { action: 'model', model: 'x' })).status, 400);
  assert.strictEqual((await call('POST', 'ai', { action: 'remove_key' })).body.key, null);
  assert.strictEqual(await settings.key(), null);
  assert.strictEqual((await call('POST', 'ai', { action: 'save_key', provider: 'nope', key: KEY })).status, 400);
});

test('ai routes: another provider, its models from its key; switching; a sign-in without a key', async () => {
  const { call, signOut } = setup();
  await call('POST', 'ai', { action: 'save_key', provider: 'anthropic', key: KEY });
  const openai = await call('POST', 'ai', { action: 'save_key', provider: 'openai', key: 'sk-openai' });
  assert.deepStrictEqual([openai.body.provider, openai.body.model, openai.body.saved], ['openai', 'gpt-5', ['anthropic', 'openai']]);
  assert.strictEqual((await call('POST', 'ai', { action: 'test' })).body.ok, true, 'its models read again');
  assert.strictEqual((await call('POST', 'ai', { action: 'use', provider: 'anthropic' })).body.provider, 'anthropic');
  assert.strictEqual((await call('POST', 'ai', { action: 'use', provider: 'anthropic-signin' })).status, 400, 'not saved yet');
  const signin = await call('POST', 'ai', { action: 'save_key', provider: 'anthropic-signin' });
  assert.deepStrictEqual([signin.body.ok, signin.body.provider, signin.body.key.last4], [true, 'anthropic-signin', null]);
  signOut();
  assert.strictEqual((await call('POST', 'ai', { action: 'test' })).body.code, 'no_signin');
});

test('ai routes: a key that stops working is reported by Test', async () => {
  const { call, settings } = setup();
  await settings.saveKey('anthropic', 'old-key');
  assert.deepStrictEqual([(await call('POST', 'ai', { action: 'test' })).body.ok, (await call('POST', 'ai', { action: 'test' })).body.code], [false, 'bad_key']);
});

test('ai routes: a message streams the answer, one event per line, with the open page', async () => {
  const { call, calls, lines } = setup();
  const out = await call('POST', 'chat', { message: '  Make a page ', address: '/en/' });
  assert.strictEqual(out.headers['content-type'], 'application/x-ndjson; charset=utf-8');
  assert.deepStrictEqual(await lines(out), [{ type: 'text', text: 'Hi' }, { type: 'done' }]);
  assert.deepStrictEqual(calls, [['send', 'demo', 'Make a page', '/en/']]);
  assert.strictEqual((await call('POST', 'chat', { message: '' })).status, 400);
  assert.deepStrictEqual((await call('GET', 'chat')).body, { site: 'demo', shown: [] });
  assert.strictEqual((await call('DELETE', 'chat')).status, 204);
  assert.deepStrictEqual(calls.at(-1), ['clear', 'demo']);
});

test('ai routes: a plan applied streams its steps; cancelled; a stale one refused', async () => {
  const { call, lines } = setup();
  assert.deepStrictEqual((await lines(await call('POST', 'chat/plan', { id: 'p1', action: 'apply' }))).map((e) => e.type), ['step', 'done']);
  assert.deepStrictEqual(await lines(await call('POST', 'chat/plan', { id: 'old', action: 'apply' })), [{ type: 'error', code: 'stale_plan' }, { type: 'done' }]);
  assert.strictEqual((await call('POST', 'chat/plan', { id: 'p1', action: 'cancel' })).body.plans.p1.state, 'cancelled');
  assert.strictEqual((await call('POST', 'chat/plan', { id: 'old', action: 'cancel' })).status, 409);
  assert.strictEqual((await call('POST', 'chat/plan', { id: 'p1', action: 'x' })).status, 400);
});

test('ai routes: only the console\'s own page may change things; other paths are not these routes', async () => {
  const { call } = setup();
  assert.strictEqual((await call('POST', 'chat', { message: 'x' }, { host: HOST, origin: 'http://evil.example' })).status, 403);
  assert.strictEqual((await call('DELETE', 'chat', undefined, { host: HOST })).status, 403);
  assert.strictEqual((await call('GET', 'ai', undefined, { host: HOST })).status, 200);
  assert.strictEqual((await call('PUT', 'chat', {})).status, 405);
  assert.strictEqual((await call('POST', 'ai', { action: 'nope' })).status, 400);
  assert.strictEqual(await call('GET', 'site'), null);
  const routes = createAiRoutes({ chat: {}, settings: {}, providers: [] });
  assert.strictEqual(await routes.handle('demo', { method: 'GET', path: '/en/', headers: {} }), null);
  const bad = await routes.handle('demo', { method: 'POST', path: '/seedpage/api/chat', headers: SAME, body: '{' });
  assert.strictEqual(bad.status, 400);
});
