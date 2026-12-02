'use strict';

/**
 * The console chat's API on the author address (contracts in specs/032-console-ai-chat):
 * the person's provider settings and key (/seedpage/api/ai), the conversation (/seedpage/api/chat)
 * and its plans (/seedpage/api/chat/plan). Answers that take a while stream as one JSON event per
 * line: { status, headers, stream(write) }.
 */

const { SERVICE_PATH } = require('./service-path');
const { streamed } = require('./stream-answer');

const API = `${SERVICE_PATH}/api/`;

const json = (status, body) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body: JSON.stringify(body) });
const failure = (status, code) => json(status, { error: { code } });
// a key that did not work, with the state as it stays
const notWorking = async (code, state) => json(200, { ok: false, code, ...(await state()) });

/**
 * createAiRoutes({ chat, settings, providers }) -> { handle(siteName, { method, path, headers, body }) -> response or null }
 *   providers: [{ id, label, keyPage, needsKey, test(key) -> { models? } }]
 */
function createAiRoutes({ chat, settings, providers }) {
  const listed = providers.map(({ id, label, keyPage, needsKey }) => ({ id, label, keyPage, needsKey }));
  const state = async () => ({ ...(await settings.view()), providers: listed });
  const providerOf = (id) => providers.find((p) => p.id === id);

  const ACTIONS = {
    save_key: async ({ provider: id = providers[0].id, key = '' }) => {
      const provider = providerOf(id);
      if (!provider) return failure(400, 'unknown_provider');
      if (provider.needsKey && (typeof key !== 'string' || !key.trim())) return notWorking('bad_key', state);
      let tested;
      try {
        tested = await provider.test(provider.needsKey ? key.trim() : '');
      } catch (err) {
        return notWorking(err.code || 'failed', state);
      }
      await settings.saveKey(id, provider.needsKey ? key : '', tested && tested.models);
      return json(200, { ok: true, ...(await state()) });
    },
    test: async () => {
      const view = await settings.view();
      if (!view.key) return notWorking('no_key', state);
      try {
        const tested = await providerOf(view.provider).test(await settings.key());
        // a provider whose models come with its key: the list again, as it is now
        if (tested && tested.models) await settings.saveKey(view.provider, await settings.key(), tested.models);
      } catch (err) {
        return notWorking(err.code || 'failed', state);
      }
      return json(200, { ok: true, ...(await state()) });
    },
    remove_key: async ({ provider: id }) => {
      await settings.removeKey(id || (await settings.view()).provider);
      return json(200, await state());
    },
    use: async ({ provider: id }) => {
      await settings.use(id);
      return json(200, await state());
    },
    model: async ({ model }) => {
      await settings.setModel(model);
      return json(200, await state());
    },
  };

  async function route(site, { method, name, body }) {
    if (name === 'ai' && method === 'GET') return json(200, await state());
    if (name === 'chat' && method === 'GET') return json(200, await chat.view(site));
    if (name === 'chat' && method === 'DELETE') {
      await chat.clear(site);
      return { status: 204, headers: {}, body: null };
    }
    if (method !== 'POST') return failure(405, 'bad_request');
    if (name === 'ai') {
      const action = ACTIONS[body.action];
      return action ? action(body) : failure(400, 'bad_request');
    }
    if (name === 'chat') {
      if (typeof body.message !== 'string' || !body.message.trim()) return failure(400, 'bad_request');
      return streamed((emit) => chat.send({ site, message: body.message.trim(), address: typeof body.address === 'string' ? body.address : null, emit }));
    }
    if (body.action === 'apply') return streamed((emit) => chat.apply({ site, id: body.id, emit }));
    if (body.action === 'cancel') return json(200, await chat.cancel({ site, id: body.id }));
    return failure(400, 'bad_request');
  }

  return {
    async handle(site, { method, path, headers, body }) {
      if (!path.startsWith(API)) return null;
      const name = path.slice(API.length);
      if (!['ai', 'chat', 'chat/plan'].includes(name)) return null;
      // the same rule as the console's other writes: only its own page may change things
      if (method !== 'GET' && headers.origin !== `http://${headers.host}`) return failure(403, 'forbidden');
      let parsed = {};
      if (method === 'POST') {
        try {
          parsed = JSON.parse(body || '{}') || {};
        } catch {
          return failure(400, 'bad_request');
        }
      }
      try {
        return await route(site, { method, name, body: parsed });
      } catch (err) {
        if (err.code === 'stale_plan') return failure(409, err.code);
        if (['unknown_model', 'unknown_provider', 'unknown_site', 'no_key'].includes(err.code)) return failure(400, err.code);
        throw err;
      }
    },
  };
}

module.exports = { createAiRoutes };
