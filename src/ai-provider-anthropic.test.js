'use strict';

const test = require('node:test');
const assert = require('node:assert');
const Anthropic = require('@anthropic-ai/sdk');
const { createAnthropicProvider, codeOf, cost } = require('./ai-provider-anthropic');

const SDK = Anthropic.default || Anthropic;
const apiError = (status, type) => SDK.APIError.generate(status, { type: 'error', error: { type, message: type } }, type, new Headers());

// a client that records what it is asked and answers one message, its text in pieces
function fakeClient({ message, fail, seen }) {
  const stream = (params) => {
    seen.push(params);
    const listeners = {};
    return {
      on: (event, fn) => { listeners[event] = fn; },
      finalMessage: async () => {
        if (fail) throw fail;
        for (const piece of ['Hel', 'lo']) listeners.text(piece);
        return message;
      },
    };
  };
  return {
    models: { list: async () => { if (fail) throw fail; return { data: [] }; } },
    messages: { stream },
    beta: { messages: { stream } },
  };
}

const MESSAGE = { content: [{ type: 'text', text: 'Hello' }], stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 100 } };

test('anthropic: a turn streams its text and returns the content to keep, with caching and effort', async () => {
  const seen = [];
  const keys = [];
  const provider = createAnthropicProvider({ createClient: (key) => { keys.push(key); return fakeClient({ message: MESSAGE, seen }); } });
  const pieces = [];
  const tools = [{ name: 'a', input_schema: {} }, { name: 'b', input_schema: {} }];
  const out = await provider.turn({ key: 'k1', model: 'claude-opus-5-5', system: 'S', tools, messages: [{ role: 'user', content: 'hi' }], onText: (t) => pieces.push(t) });
  assert.deepStrictEqual(out, { content: MESSAGE.content, stopReason: 'end_turn', usage: MESSAGE.usage });
  assert.deepStrictEqual(pieces, ['Hel', 'lo']);
  assert.deepStrictEqual(keys, ['k1']);
  const [params] = seen;
  assert.strictEqual(params.model, 'claude-opus-5-5');
  assert.deepStrictEqual(params.system, [{ type: 'text', text: 'S', cache_control: { type: 'ephemeral' } }]);
  assert.deepStrictEqual(params.tools.map((t) => !!t.cache_control), [false, true], 'the tools cached up to the last');
  assert.deepStrictEqual(params.output_config, { effort: 'medium' });
  assert.deepStrictEqual([params.fallbacks, params.betas], ['default', ['server-side-fallback-2026-07-01']]);
});

test('anthropic: Haiku has no fallback; an unknown model takes the first', async () => {
  const seen = [];
  const provider = createAnthropicProvider({ createClient: () => fakeClient({ message: MESSAGE, seen }) });
  await provider.turn({ key: 'k', model: 'claude-haiku-5-5', system: 'S', tools: [], messages: [] });
  await provider.turn({ key: 'k', model: 'nope', system: 'S', tools: [], messages: [] });
  assert.strictEqual(seen[0].fallbacks, undefined);
  assert.strictEqual(seen[1].model, 'claude-opus-5-5');
});

test('anthropic: failures come out as codes the person can act on', async () => {
  assert.strictEqual(codeOf(apiError(401, 'authentication_error')), 'bad_key');
  assert.strictEqual(codeOf(apiError(402, 'billing_error')), 'no_credit');
  assert.strictEqual(codeOf(apiError(529, 'overloaded_error')), 'busy');
  assert.strictEqual(codeOf(apiError(429, 'rate_limit_error')), 'busy');
  assert.strictEqual(codeOf(apiError(500, 'api_error')), 'failed');
  assert.strictEqual(codeOf(new SDK.APIConnectionError({ message: 'down' })), 'no_connection');
  assert.strictEqual(codeOf(new Error('x')), 'failed');
  const provider = createAnthropicProvider({ createClient: () => fakeClient({ fail: apiError(401, 'authentication_error'), seen: [] }) });
  await assert.rejects(provider.test('bad'), { code: 'bad_key' });
  await assert.rejects(provider.turn({ key: 'bad', model: 'claude-opus-5-5', system: 'S', tools: [], messages: [] }), { code: 'bad_key' });
  assert.deepStrictEqual(await createAnthropicProvider({ createClient: () => fakeClient({ seen: [] }) }).test('good'), {});

});

test('anthropic: a rough cost, cache reads cheaper, and the models offered', () => {
  assert.strictEqual(cost('claude-opus-5-5', { input_tokens: 1e6, output_tokens: 1e6 }), 24);
  assert.strictEqual(cost('claude-opus-5-5', { cache_read_input_tokens: 1e6 }), 0.4);
  assert.strictEqual(cost('claude-haiku-5-5'), 0);
  assert.deepStrictEqual(createAnthropicProvider().models.map((m) => m.id), ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']);
});

test('anthropic: this computer\'s sign-in, without a key', async () => {
  const keys = [];
  const signin = createAnthropicProvider({ signin: true, createClient: (key) => { keys.push(key); return fakeClient({ seen: [] }); } });
  assert.deepStrictEqual([signin.id, signin.needsKey], ['anthropic-signin', false]);
  assert.deepStrictEqual(await signin.test(''), {});
  const none = createAnthropicProvider({ signin: true, createClient: () => { throw new Error('no credentials found'); } });
  await assert.rejects(none.test(''), { code: 'no_signin' });
  await assert.rejects(none.turn({ key: '', model: 'claude-opus-5-5', system: 'S', tools: [], messages: [] }), { code: 'no_signin' });
  const expired = createAnthropicProvider({ signin: true, createClient: () => fakeClient({ fail: apiError(401, 'authentication_error'), seen: [] }) });
  await assert.rejects(expired.test(''), { code: 'bad_key' });
  assert.strictEqual(createAnthropicProvider().needsKey, true);
});
