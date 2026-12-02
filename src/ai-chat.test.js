'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createChat, argsProblem } = require('./ai-chat');
const { createChatStore } = require('./chat-store');
const { createMcpTools } = require('./mcp-tools');
const { createAuthorRoutes } = require('./author-routes');
const { createFakeDrive } = require('./drive-client');
const { loadTheme } = require('./themes');
const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');
const fake = require('../fixtures/site-fake');

const SITE = { name: 'demo', title: 'Demo', root: fake.ID.ROOT };
const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });

// an AI that answers from a script: each turn is a function of the request, returning text and tool calls
function scripted(turns) {
  const requests = [];
  return {
    requests,
    cost: () => 0.01,
    id: 'scripted',
    turn: async (request) => {
      requests.push({ ...request, messages: structuredClone(request.messages) });
      const next = turns.shift();
      if (!next) throw new Error('no more turns in the script');
      const { text = '', calls = [], fail } = next(request);
      if (fail) throw Object.assign(new Error(fail), { code: fail });
      if (text) request.onText(text);
      const content = [...(text ? [{ type: 'text', text }] : []), ...calls.map(([name, input], i) => ({ type: 'tool_use', id: `call${requests.length}-${i}`, name, input }))];
      return { content, stopReason: calls.length ? 'tool_use' : 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } };
    },
  };
}

function setup(turns, { key = 'sk-test' } = {}) {
  const drive = createFakeDrive({ files: structuredClone(fake.files), docs: structuredClone(fake.docs), sheets: structuredClone(fake.sheets), bytes: fake.bytes });
  const writes = [];
  const routes = createAuthorRoutes({ makeStore: async (site) => createDriveStore({ drive, rootFolderId: site.root }), loadThemeOf: async () => loadTheme, render: async () => null, files: {}, texts: () => ({}), onChange: () => writes.push('changed') });
  const tools = createMcpTools({ sites: () => [SITE], operations: routes.operations, t });
  const provider = scripted(turns);
  const settings = { key: async () => key, ready: async () => Boolean(key), view: async () => ({ provider: 'scripted', model: 'claude-opus-5-5', key: key ? { last4: 'test' } : null }) };
  const store = createChatStore({ dir: fs.mkdtempSync(path.join(os.tmpdir(), 'cms-chat-')) });
  const chat = createChat({ providers: [{ id: 'other', turn: async () => { throw new Error('not this one'); }, cost: () => 0 }, { id: 'scripted', ...provider }], settings, store, tools, t });
  const events = [];
  return { chat, provider, writes, events, emit: (e) => events.push(e), read: (address) => routes.operations.read(SITE, 'page', { address }) };
}

const PLAN = {
  summary: 'A FAQ page with a hero',
  steps: [
    { tool: 'create_page', args: { parent: '/', name: 'FAQ', template: 'page', title: 'Questions' }, says: 'Create the page FAQ under the home' },
    { tool: 'insert_component', args: { address: '/faq/', container: 'main', type: 'hero', fields: { text: '## Booking' } }, says: 'Put a hero with a title in it' },
  ],
};

test('ai chat: the AI reads the site, proposes a plan, and nothing is written before Apply', async () => {
  const s = setup([
    () => ({ text: 'Let me look. ', calls: [['get_site', {}]] }),
    (req) => {
      const result = req.messages.at(-1).content[0];
      assert.ok(JSON.parse(result.content).templates, 'the site outline came back to the AI');
      return { text: 'Here is my plan.', calls: [['propose_plan', PLAN]] };
    },
  ]);
  await s.chat.send({ site: 'demo', message: 'Make a FAQ page', address: '/', emit: s.emit });
  const types = s.events.map((e) => e.type);
  assert.deepStrictEqual(types, ['text', 'reading', 'text', 'plan', 'usage', 'done']);
  assert.strictEqual(s.events[1].tool, 'get_site');
  assert.deepStrictEqual(s.events[3].plan.steps, PLAN.steps);
  assert.deepStrictEqual(s.writes, [], 'no write before Apply');
  await assert.rejects(s.read('/faq/'), { code: 'not_found' });
  const first = s.provider.requests[0];
  assert.match(first.messages[0].content[0].text, /\//, 'the open page goes with the message');
  assert.deepStrictEqual(first.tools.map((tool) => tool.name), ['get_site', 'get_page', 'get_template', 'propose_plan'], 'the AI can read, and change only by a plan');
  assert.ok(!('site' in first.tools[1].input_schema.properties), 'the site is the chat\'s, not asked for');
  assert.match(first.system, /demo/);
  const view = await s.chat.view('demo');
  assert.deepStrictEqual(view.shown.map((m) => m.role), ['person', 'ai', 'plan']);
  assert.strictEqual(view.usage.cost, 0.02);
});

test('ai chat: Apply runs the steps in order, each with its result, then the AI reports', async () => {
  const s = setup([
    () => ({ calls: [['propose_plan', PLAN]] }),
    (req) => {
      const report = req.messages.at(-1).content[0].text;
      assert.match(report, /"ok":true/, 'the AI learns each step\'s result');
      return { text: 'Done: /faq/ has a hero.' };
    },
  ]);
  await s.chat.send({ site: 'demo', message: 'Make a FAQ page', emit: s.emit });
  const { id } = s.events.find((e) => e.type === 'plan').plan;
  s.events.length = 0;
  await s.chat.apply({ site: 'demo', id, emit: s.emit });
  assert.deepStrictEqual(s.events.filter((e) => e.type === 'step').map((e) => [e.index, e.ok, e.address]), [[0, true, '/faq/'], [1, true, '/faq/']]);
  assert.strictEqual(s.events.filter((e) => e.type === 'text').map((e) => e.text).join(''), 'Done: /faq/ has a hero.');
  const page = await s.read('/faq/');
  assert.ok(page.containers.main.some((b) => b.type === 'hero'), 'the hero is on the new page');
  const view = await s.chat.view('demo');
  assert.strictEqual(view.plans[id].state, 'applied');
  await assert.rejects(s.chat.apply({ site: 'demo', id, emit: s.emit }), { code: 'stale_plan' }, 'a plan runs once');
});

test('ai chat: a refused step is reported and the next ones still run', async () => {
  const plan = { summary: 'x', steps: [{ tool: 'create_page', args: { parent: '/nowhere/', name: 'A', template: 'page' }, says: 'a' }, { tool: 'create_page', args: { parent: '/', name: 'B', template: 'page' }, says: 'b' }] };
  const s = setup([() => ({ calls: [['propose_plan', plan]] }), () => ({ text: 'One failed.' })]);
  await s.chat.send({ site: 'demo', message: 'two pages', emit: s.emit });
  const { id } = s.events.find((e) => e.type === 'plan').plan;
  await s.chat.apply({ site: 'demo', id, emit: s.emit });
  const steps = s.events.filter((e) => e.type === 'step');
  assert.strictEqual(steps[0].ok, false);
  assert.ok(steps[0].error && steps[0].code);
  assert.strictEqual(steps[1].ok, true);
});

test('ai chat: an invalid plan goes back to the AI to correct; a write tool cannot be called directly', async () => {
  const bad = { summary: 'x', steps: [{ tool: 'create_page', args: { parent: '/' }, says: 'no name' }] };
  const s = setup([
    () => ({ calls: [['propose_plan', bad], ['create_page', { parent: '/', name: 'X', template: 'page' }]] }),
    (req) => {
      const [planResult, writeResult] = req.messages.at(-1).content;
      assert.deepStrictEqual([planResult.is_error, writeResult.is_error], [true, true]);
      assert.match(planResult.content, /missing name/);
      return { text: 'Sorry, let me fix it.' };
    },
  ]);
  await s.chat.send({ site: 'demo', message: 'x', emit: s.emit });
  assert.deepStrictEqual(s.writes, []);
  assert.ok(!s.events.some((e) => e.type === 'plan'));
});

test('ai chat: a question gets an answer, no plan; a new message sets a waiting plan aside', async () => {
  const s = setup([() => ({ calls: [['propose_plan', PLAN]] }), () => ({ text: 'Three pages.' })]);
  await s.chat.send({ site: 'demo', message: 'plan something', emit: s.emit });
  const { id } = s.events.find((e) => e.type === 'plan').plan;
  await s.chat.send({ site: 'demo', message: 'how many pages?', emit: s.emit });
  const view = await s.chat.view('demo');
  assert.strictEqual(view.plans[id].state, 'cancelled');
  await assert.rejects(s.chat.apply({ site: 'demo', id, emit: s.emit }), { code: 'stale_plan' });
});

test('ai chat: Cancel sets the plan aside and the AI learns it', async () => {
  const s = setup([() => ({ calls: [['propose_plan', PLAN]] }), (req) => {
    assert.ok(req.messages.some((m) => m.role === 'user' && Array.isArray(m.content) && m.content.some((c) => c.text === t('ai.cancelled'))));
    return { text: 'OK.' };
  }]);
  await s.chat.send({ site: 'demo', message: 'plan', emit: s.emit });
  const { id } = s.events.find((e) => e.type === 'plan').plan;
  assert.strictEqual((await s.chat.cancel({ site: 'demo', id })).plans[id].state, 'cancelled');
  await assert.rejects(s.chat.cancel({ site: 'demo', id }), { code: 'stale_plan' });
  await s.chat.send({ site: 'demo', message: 'never mind', emit: s.emit });
});

test('ai chat: no key, a failing provider, and a new conversation', async () => {
  const none = setup([], { key: null });
  await none.chat.send({ site: 'demo', message: 'hi', emit: none.emit });
  assert.deepStrictEqual(none.events, [{ type: 'error', code: 'no_key' }, { type: 'done' }]);
  const s = setup([() => ({ fail: 'no_credit' })]);
  await s.chat.send({ site: 'demo', message: 'hi', emit: s.emit });
  assert.deepStrictEqual(s.events.map((e) => e.type), ['error', 'usage', 'done']);
  assert.strictEqual(s.events[0].code, 'no_credit');
  assert.deepStrictEqual((await s.chat.view('demo')).shown.map((m) => m.text), ['hi'], 'the message is kept');
  await s.chat.clear('demo');
  assert.deepStrictEqual((await s.chat.view('demo')).shown, []);
});

test('ai chat: a tool that fails tells the AI why', async () => {
  const s = setup([() => ({ calls: [['get_page', { address: '/nope/' }]] }), (req) => {
    const result = req.messages.at(-1).content[0];
    assert.strictEqual(result.is_error, true);
    return { text: 'That page does not exist.' };
  }]);
  await s.chat.send({ site: 'demo', message: 'read /nope/', emit: s.emit });
});

test('ai chat: a step\'s arguments checked against its tool', () => {
  const schema = { properties: { a: { type: 'string' }, n: { type: 'integer' }, o: { type: 'object' } }, required: ['a'] };
  assert.strictEqual(argsProblem(schema, { a: 'x', n: 2, o: {} }), null);
  assert.strictEqual(argsProblem(schema, []), 'args must be an object');
  assert.strictEqual(argsProblem(schema, {}), 'missing a');
  assert.strictEqual(argsProblem(schema, { a: 1 }), 'a must be string');
  assert.strictEqual(argsProblem(schema, { a: 'x', z: 1 }), 'unknown argument z');
  assert.strictEqual(argsProblem({}, {}), null);
});
