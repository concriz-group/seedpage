'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createAiSettings } = require('./ai-settings');

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cms-ai-'));
const PROVIDERS = [
  { id: 'anthropic', models: [{ id: 'claude-opus-5-5', label: 'Opus' }, { id: 'claude-sonnet-5-5', label: 'Sonnet' }] },
  { id: 'openai', models: null },
  { id: 'anthropic-signin', models: [{ id: 'claude-opus-5-5', label: 'Opus' }], needsKey: false },
];
const KEY = 'sk-ant-test-0000000000wxyz';

test('ai settings: no key at first, the first provider and its first model', async () => {
  const settings = createAiSettings({ dir: dir(), providers: PROVIDERS });
  assert.deepStrictEqual(await settings.view(), { provider: 'anthropic', model: 'claude-opus-5-5', models: [{ id: 'claude-opus-5-5', label: 'Opus' }, { id: 'claude-sonnet-5-5', label: 'Sonnet' }], key: null, saved: [] });
  assert.strictEqual(await settings.key(), null);
  assert.strictEqual(await settings.ready(), false);
});

test('ai settings: a key saved is shown only by its last characters, used, removed', async () => {
  const at = dir();
  const settings = createAiSettings({ dir: at, providers: PROVIDERS, now: () => '2026-11-19T10:00:00.000Z' });
  await settings.saveKey('anthropic', `  ${KEY}\n`);
  const view = await settings.view();
  assert.deepStrictEqual([view.key, view.saved], [{ last4: 'wxyz', tested: '2026-11-19T10:00:00.000Z' }, ['anthropic']]);
  assert.ok(!JSON.stringify(view).includes(KEY), 'the view never has the key');
  assert.strictEqual(await settings.key(), KEY, 'trimmed, for the provider');
  if (process.platform !== 'win32') assert.strictEqual(fs.statSync(path.join(at, 'ai.json')).mode & 0o777, 0o600, 'readable by the person only');
  await settings.removeKey('anthropic');
  assert.strictEqual((await settings.view()).key, null);
  assert.strictEqual(await settings.key(), null);
});

test('ai settings: a provider whose models come with its key; a model per provider; switching between saved ones', async () => {
  const at = dir();
  const settings = createAiSettings({ dir: at, providers: PROVIDERS });
  await settings.saveKey('anthropic', KEY);
  await settings.setModel('claude-sonnet-5-5');
  const openai = await settings.saveKey('openai', 'sk-openai-abcd', [{ id: 'gpt-5' }, { id: 'gpt-4.1' }]);
  assert.deepStrictEqual([openai.provider, openai.model, openai.models.map((m) => m.id), openai.saved], ['openai', 'gpt-5', ['gpt-5', 'gpt-4.1'], ['anthropic', 'openai']], 'the chat uses the key just saved');
  assert.strictEqual((await settings.setModel('gpt-4.1')).model, 'gpt-4.1');
  await assert.rejects(settings.setModel('claude-opus-5-5'), { code: 'unknown_model' }, 'a model of another provider');
  assert.strictEqual((await settings.use('anthropic')).model, 'claude-sonnet-5-5', 'each keeps its model');
  assert.strictEqual(await settings.key(), KEY);
  await settings.use('openai');
  assert.strictEqual((await settings.saveKey('openai', 'sk-openai-new1', [{ id: 'gpt-4.1' }])).model, 'gpt-4.1', 'a new key keeps the model chosen');
  assert.strictEqual((await settings.removeKey('openai')).provider, 'anthropic', 'removing the one in use goes to another saved');
  await assert.rejects(settings.use('openai'), { code: 'no_key' });
  await assert.rejects(settings.use('nope'), { code: 'unknown_provider' });
  await assert.rejects(settings.saveKey('nope', KEY), { code: 'unknown_provider' });
});

test('ai settings: a sign-in without a key; the first version\'s file still read', async () => {
  const at = dir();
  const settings = createAiSettings({ dir: at, providers: PROVIDERS });
  const signin = await settings.saveKey('anthropic-signin', '');
  assert.deepStrictEqual([signin.provider, signin.key], ['anthropic-signin', { last4: null, tested: signin.key.tested }]);
  assert.strictEqual(await settings.key(), '');
  assert.strictEqual(await settings.ready(), true);
  fs.writeFileSync(path.join(at, 'ai.json'), JSON.stringify({ provider: 'anthropic', model: 'claude-sonnet-5-5', keys: { anthropic: { key: KEY, tested: null }, gone: { key: 'x' } } }));
  const old = await settings.view();
  assert.deepStrictEqual([old.provider, old.model, old.saved], ['anthropic', 'claude-sonnet-5-5', ['anthropic']]);
  fs.writeFileSync(path.join(at, 'ai.json'), JSON.stringify({ provider: 'anthropic', keys: { anthropic: { key: KEY, model: 'retired' } } }));
  assert.strictEqual((await settings.view()).model, 'claude-opus-5-5', 'a model no longer offered: the first');
  await assert.rejects(createAiSettings({ dir: dir(), providers: PROVIDERS }).setModel('claude-opus-5-5'), { code: 'unknown_model' }, 'no provider saved yet');
});
