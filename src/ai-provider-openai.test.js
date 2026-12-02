'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createOpenAiProvider, openAiProviders, toChat, codeOfStatus } = require('./ai-provider-openai');

const json = (status, body) => ({ ok: status < 400, status, json: async () => body });
// a streamed answer: its events as server-sent lines, cut in odd places
const streamed = (events) => {
  const text = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n';
  const chunks = [text.slice(0, 17), text.slice(17, 60), text.slice(60)].map((s) => new TextEncoder().encode(s));
  return { ok: true, status: 200, body: (async function* () { yield* chunks; })() };
};

function fakeFetch(answers) {
  const calls = [];
  const fn = async (url, options = {}) => {
    calls.push({ url, ...options, body: options.body ? JSON.parse(options.body) : undefined });
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return { fn, calls };
}

test('openai-compatible: a turn sends the conversation as chat messages and streams back text and tool calls', async () => {
  const { fn, calls } = fakeFetch([
    streamed([
      { choices: [{ delta: { content: 'Let me ' } }] },
      { choices: [{ delta: { content: 'look.' } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', function: { name: 'get_', arguments: '{"addr' } }] } }] },
      { choices: [{ delta: { tool_calls: [{ index: 0, function: { name: 'page', arguments: 'ess":"/en/"}' } }] } }] },
      { choices: [{ delta: {}, finish_reason: 'tool_calls' }] },
      { choices: [], usage: { prompt_tokens: 100, completion_tokens: 20 } },
    ]),
  ]);
  const provider = createOpenAiProvider({ id: 'openai', label: 'OpenAI', baseUrl: 'https://api.example/v1', keyPage: 'x', fetch: fn });
  const pieces = [];
  const out = await provider.turn({ key: 'k1', model: 'gpt-x', system: 'S', tools: [{ name: 'get_page', description: 'd', input_schema: { type: 'object' } }], messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }], onText: (t) => pieces.push(t) });
  assert.deepStrictEqual(out, {
    content: [{ type: 'text', text: 'Let me look.' }, { type: 'tool_use', id: 'c1', name: 'get_page', input: { address: '/en/' } }],
    stopReason: 'tool_use',
    usage: { input_tokens: 100, output_tokens: 20 },
  });
  assert.deepStrictEqual(pieces, ['Let me ', 'look.']);
  const [sent] = calls;
  assert.strictEqual(sent.url, 'https://api.example/v1/chat/completions');
  assert.strictEqual(sent.headers.authorization, 'Bearer k1');
  assert.deepStrictEqual(sent.body.tools, [{ type: 'function', function: { name: 'get_page', description: 'd', parameters: { type: 'object' } } }]);
  assert.strictEqual(sent.body.stream, true);
  assert.deepStrictEqual(sent.body.messages, [{ role: 'system', content: 'S' }, { role: 'user', content: 'hi' }]);
});

test('openai-compatible: an answer in words ends the turn; a cut one says so', async () => {
  const { fn } = fakeFetch([
    streamed([{ choices: [{ delta: { content: 'Done.' }, finish_reason: 'stop' }] }]),
    streamed([{ choices: [{ delta: { content: 'Cut' }, finish_reason: 'length' }] }]),
    streamed([{ choices: [{ delta: { tool_calls: [{ index: 0, id: 'c', function: { name: 'x', arguments: '{bad' } }] }, finish_reason: 'tool_calls' }] }]),
  ]);
  const provider = createOpenAiProvider({ id: 'o', label: 'O', baseUrl: 'u', keyPage: 'k', fetch: fn });
  const turn = () => provider.turn({ key: 'k', model: 'm', system: 'S', tools: [], messages: [] });
  assert.strictEqual((await turn()).stopReason, 'end_turn');
  assert.strictEqual((await turn()).stopReason, 'max_tokens');
  assert.deepStrictEqual((await turn()).content, [{ type: 'tool_use', id: 'c', name: 'x', input: {} }], 'arguments it cannot read: none');
});

test('openai-compatible: the Anthropic-shaped conversation as chat messages', () => {
  const messages = [
    { role: 'user', content: [{ type: 'text', text: '(open /en/)' }, { type: 'text', text: 'Make a page' }] },
    { role: 'assistant', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Reading.' }, { type: 'tool_use', id: 't1', name: 'get_site', input: {} }] },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: '{"a":1}' }, { type: 'tool_result', tool_use_id: 't2', content: 'no', is_error: true }] },
    { role: 'assistant', content: 'Plain' },
  ];
  assert.deepStrictEqual(toChat('S', messages), [
    { role: 'system', content: 'S' },
    { role: 'user', content: '(open /en/)Make a page' },
    { role: 'assistant', content: 'Reading.', tool_calls: [{ id: 't1', type: 'function', function: { name: 'get_site', arguments: '{}' } }] },
    { role: 'tool', tool_call_id: 't1', content: '{"a":1}' },
    { role: 'tool', tool_call_id: 't2', content: 'Error: no' },
    { role: 'assistant', content: 'Plain' },
  ]);
});

test('openai-compatible: a key tested by the models it lists, the preferred first; failures as codes', async () => {
  const { fn, calls } = fakeFetch([
    json(200, { data: [{ id: 'gpt-4.1' }, { id: 'text-embedding-3' }, { id: 'gpt-5' }, { id: 'gpt-4o' }] }),
    json(401, { error: { code: 'invalid_api_key' } }),
    json(429, { error: { code: 'insufficient_quota' } }),
    new Error('offline'),
    json(200, { data: [{ id: 'text-embedding-3' }] }),
  ]);
  const [openai] = openAiProviders({ fetch: fn });
  assert.deepStrictEqual((await openai.test('k')).models.map((m) => m.id), ['gpt-5', 'gpt-4.1', 'gpt-4o']);
  assert.strictEqual(calls[0].url, 'https://api.openai.com/v1/models');
  await assert.rejects(openai.test('k'), { code: 'bad_key' });
  await assert.rejects(openai.test('k'), { code: 'no_credit' });
  await assert.rejects(openai.test('k'), { code: 'no_connection' });
  await assert.rejects(openai.test('k'), { code: 'failed' }, 'no chat model for this key');
  const broken = createOpenAiProvider({ id: 'o', label: 'O', baseUrl: 'u', keyPage: 'k', fetch: async () => ({ ok: true, status: 200, body: (async function* () { yield new TextEncoder().encode('data: {not json\n'); })() }) });
  await assert.rejects(broken.turn({ key: 'k', model: 'm', system: 'S', tools: [], messages: [] }), { code: 'failed' }, 'an answer it cannot read');
});

test('openai-compatible: Gemini names its models without the models/ prefix; OpenRouter checks the key first', async () => {
  const { fn, calls } = fakeFetch([
    json(200, { data: [{ id: 'models/gemini-2.5-flash' }, { id: 'models/gemini-embedding-001' }, { id: 'models/gemini-2.5-pro' }] }),
    json(200, { data: { label: 'k' } }),
    json(200, { data: [{ id: 'z/model', supported_parameters: ['tools'] }, { id: 'a/no-tools', supported_parameters: [] }, { id: 'anthropic/claude-opus-5.5', supported_parameters: ['tools'] }] }),
  ]);
  const [, gemini, openrouter] = openAiProviders({ fetch: fn });
  assert.deepStrictEqual((await gemini.test('k')).models.map((m) => m.id), ['gemini-2.5-pro', 'gemini-2.5-flash']);
  assert.deepStrictEqual((await openrouter.test('k')).models.map((m) => m.id), ['anthropic/claude-opus-5.5', 'z/model']);
  assert.deepStrictEqual(calls.map((c) => c.url), ['https://generativelanguage.googleapis.com/v1beta/openai/models', 'https://openrouter.ai/api/v1/key', 'https://openrouter.ai/api/v1/models']);
  assert.ok([gemini, openrouter].every((p) => p.keyPage.startsWith('https://') && p.needsKey && p.cost() === 0));
});

test('openai-compatible: status codes', () => {
  assert.strictEqual(codeOfStatus(403), 'bad_key');
  assert.strictEqual(codeOfStatus(402), 'no_credit');
  assert.strictEqual(codeOfStatus(503), 'busy');
  assert.strictEqual(codeOfStatus(500), 'failed');
  assert.strictEqual(codeOfStatus(400, [{ error: { code: 400, message: 'Please pass a valid API key', status: 'INVALID_ARGUMENT' } }]), 'bad_key', 'Gemini');
  assert.strictEqual(codeOfStatus(400, { error: { message: 'model not found' } }), 'failed');
  assert.strictEqual(codeOfStatus(400, null), 'failed');
});
