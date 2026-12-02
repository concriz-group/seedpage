'use strict';

/**
 * The person's AI providers for the console's chat (`ai.json` in SeedPage home's workspace): per provider its key (or
 * none, for a sign-in the provider's own tool keeps), the models it offers when they come from the provider, the
 * model chosen; and which provider the chat uses. Keys stay in this file, readable by the person only; the view the
 * console gets shows a key by its last characters.
 */

const fs = require('fs/promises');
const path = require('path');

const refused = (code, message) => Object.assign(new Error(message), { code });

/**
 * createAiSettings({ dir, providers, now }) -> { view, ready, key, saveKey, removeKey, setModel, use }
 *   providers: [{ id, models: [{ id }] | null (listed when the key is tested), needsKey }]
 */
function createAiSettings({ dir, providers, now = () => new Date().toISOString() }) {
  const file = path.join(dir, 'ai.json');
  const byId = Object.fromEntries(providers.map((p) => [p.id, p]));
  const modelsOf = (id, entry) => (byId[id].models || []).map((m) => m.id).concat(byId[id].models ? [] : entry?.models || []);

  const read = async () => {
    const saved = await fs.readFile(file, 'utf8').then(JSON.parse, () => ({}));
    const keys = Object.fromEntries(Object.entries(saved.keys || {}).filter(([id]) => byId[id]));
    // a file of the first version kept the model beside the provider
    if (saved.model && keys[saved.provider] && !keys[saved.provider].model) keys[saved.provider] = { ...keys[saved.provider], model: saved.model };
    const provider = byId[saved.provider] ? saved.provider : Object.keys(keys)[0] || providers[0].id;
    return { provider, keys };
  };
  const view = ({ provider, keys }) => {
    const entry = keys[provider];
    const models = modelsOf(provider, entry);
    return {
      provider,
      model: models.includes(entry?.model) ? entry.model : models[0] || null,
      models: models.map((id) => ({ id, label: (byId[provider].models || []).find((m) => m.id === id)?.label || id })),
      key: entry ? { last4: entry.key ? entry.key.slice(-4) : null, tested: entry.tested || null } : null,
      saved: Object.keys(keys),
    };
  };
  const write = async (value) => {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(file, JSON.stringify(value), { mode: 0o600 });
    await fs.chmod(file, 0o600);
    return view(value);
  };
  const known = (provider) => {
    if (!byId[provider]) throw refused('unknown_provider', `provider ${provider}`);
  };

  return {
    view: async () => view(await read()),
    /** ready() -> whether the chosen provider can be used: a key saved, or its sign-in */
    ready: async () => {
      const saved = await read();
      return Boolean(saved.keys[saved.provider]);
    },
    /** key() -> the chosen provider's key ('' for a sign-in), or null */
    key: async () => {
      const saved = await read();
      return saved.keys[saved.provider] ? saved.keys[saved.provider].key || '' : null;
    },
    /** saveKey(provider, key, models): a key that passed its test, with the models it can use; the chat uses it now */
    saveKey: async (provider, key, models = null) => {
      known(provider);
      const saved = await read();
      const before = saved.keys[provider] || {};
      const entry = { key: String(key || '').trim(), tested: now(), ...(models ? { models: models.map((m) => m.id) } : {}), ...(before.model ? { model: before.model } : {}) };
      return write({ provider, keys: { ...saved.keys, [provider]: entry } });
    },
    removeKey: async (provider) => {
      known(provider);
      const saved = await read();
      const { [provider]: _gone, ...keys } = saved.keys;
      return write({ provider: saved.provider === provider ? Object.keys(keys)[0] || provider : saved.provider, keys });
    },
    setModel: async (model) => {
      const saved = await read();
      const entry = saved.keys[saved.provider];
      if (!entry || !modelsOf(saved.provider, entry).includes(model)) throw refused('unknown_model', `model ${model}`);
      return write({ ...saved, keys: { ...saved.keys, [saved.provider]: { ...entry, model } } });
    },
    /** use(provider): the chat uses another provider already saved */
    use: async (provider) => {
      known(provider);
      const saved = await read();
      if (!saved.keys[provider]) throw refused('no_key', `provider ${provider}`);
      return write({ ...saved, provider });
    },
  };
}

module.exports = { createAiSettings };
