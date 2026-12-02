'use strict';

/**
 * AI providers that speak OpenAI's Chat Completions (OpenAI, Gemini's OpenAI endpoint, OpenRouter) for the console
 * chat. The conversation is kept in Anthropic's message shape (ai-chat.js); this adapter turns it into chat messages
 * and the streamed answer back into content blocks. Models come from the provider's own list, read when the key is
 * tested. No SDK: one POST streamed as server-sent events, and one GET.
 */

const failure = (code, cause) => Object.assign(new Error(code), { code, cause });

/** codeOfStatus(status, body) -> 'bad_key' | 'no_credit' | 'busy' | 'failed' */
function codeOfStatus(status, answer = {}) {
  const body = (Array.isArray(answer) ? answer[0] : answer) || {};
  const code = body.error?.code || body.error?.type || '';
  if (status === 401 || status === 403) return 'bad_key';
  // Gemini answers a wrong key as a bad request
  if (status === 400 && /api key/i.test(body.error?.message || '')) return 'bad_key';
  if (status === 402 || code === 'insufficient_quota') return 'no_credit';
  if (status === 429 || status === 503 || status === 529) return 'busy';
  return 'failed';
}

/** toChat(system, messages) -> OpenAI chat messages from Anthropic-shaped ones */
function toChat(system, messages) {
  const out = [{ role: 'system', content: system }];
  for (const message of messages) {
    const blocks = typeof message.content === 'string' ? [{ type: 'text', text: message.content }] : message.content;
    const text = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('');
    if (message.role === 'assistant') {
      const calls = blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } }));
      out.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    for (const result of blocks.filter((b) => b.type === 'tool_result')) {
      out.push({ role: 'tool', tool_call_id: result.tool_use_id, content: `${result.is_error ? 'Error: ' : ''}${typeof result.content === 'string' ? result.content : JSON.stringify(result.content)}` });
    }
    if (text) out.push({ role: 'user', content: text });
  }
  return out;
}

const toFunctions = (tools) => tools.map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.input_schema } }));

// the lines of a server-sent event stream, as they come
async function* events(body) {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let at;
    while ((at = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      yield JSON.parse(data);
    }
  }
}

/**
 * createOpenAiProvider({ id, label, baseUrl, keyPage, pick, prefer, test, fetch })
 *   pick(model) -> whether a listed model is offered (chat models with tools); prefer: model ids tried first as the default;
 *   keyCheck: a path to check a key on when the model list needs none (OpenRouter)
 */
function createOpenAiProvider({ id, label, baseUrl, keyPage, pick = () => true, prefer = [], keyCheck = null, headers: extra = {}, fetch: fetchFn = fetch }) {
  const headers = (key) => ({ authorization: `Bearer ${key}`, 'content-type': 'application/json', ...extra });
  const call = async (path, key, options = {}) => {
    let res;
    try {
      res = await fetchFn(`${baseUrl}${path}`, { ...options, headers: headers(key) });
    } catch (err) {
      throw failure('no_connection', err);
    }
    if (!res.ok) throw failure(codeOfStatus(res.status, await res.json().catch(() => ({}))));
    return res;
  };

  return {
    id,
    label,
    keyPage,
    needsKey: true,
    // listed when the key is tested
    models: null,
    cost: () => 0,
    /** test(key) -> { models: [{ id, label }] } the models this key can use, the preferred first */
    test: async (key) => {
      if (keyCheck) await call(keyCheck, key);
      const listed = (await (await call('/models', key)).json()).data || [];
      const ids = listed.filter(pick).map((m) => String(m.id).replace(/^models\//, ''));
      const first = prefer.filter((p) => ids.includes(p));
      const sorted = [...first, ...ids.filter((m) => !first.includes(m)).sort()];
      if (!sorted.length) throw failure('failed');
      return { models: sorted.map((m) => ({ id: m, label: m })) };
    },
    /** turn({ key, model, system, tools, messages, onText }) -> { content, stopReason, usage } in Anthropic's shape */
    turn: async ({ key, model, system, tools, messages, onText = () => {} }) => {
      const res = await call('/chat/completions', key, {
        method: 'POST',
        body: JSON.stringify({ model, messages: toChat(system, messages), tools: toFunctions(tools), stream: true, stream_options: { include_usage: true } }),
      });
      let text = '';
      let finish = null;
      let usage = {};
      const calls = [];
      try {
        for await (const event of events(res.body)) {
          if (event.usage) usage = { input_tokens: event.usage.prompt_tokens || 0, output_tokens: event.usage.completion_tokens || 0 };
          const choice = event.choices?.[0];
          if (!choice) continue;
          if (choice.finish_reason) finish = choice.finish_reason;
          const delta = choice.delta || {};
          if (delta.content) {
            text += delta.content;
            onText(delta.content);
          }
          for (const part of delta.tool_calls || []) {
            const index = part.index ?? calls.length;
            calls[index] = calls[index] || { id: '', name: '', args: '' };
            if (part.id) calls[index].id = part.id;
            if (part.function?.name) calls[index].name += part.function.name;
            if (part.function?.arguments) calls[index].args += part.function.arguments;
          }
        }
      } catch (err) {
        throw failure('failed', err);
      }
      const uses = calls.filter(Boolean).map((c, i) => {
        let input = {};
        try {
          input = c.args ? JSON.parse(c.args) : {};
        } catch {
          input = {};
        }
        return { type: 'tool_use', id: c.id || `call_${i}`, name: c.name, input };
      });
      const content = [...(text ? [{ type: 'text', text }] : []), ...uses];
      return { content, stopReason: uses.length && finish !== 'length' ? 'tool_use' : finish === 'length' ? 'max_tokens' : 'end_turn', usage };
    },
  };
}

// chat models that take tools, by provider
const OPENAI_SKIP = /(audio|realtime|tts|transcribe|image|search|embedding|moderation|instruct|dall-e|whisper|babbage|davinci)/;
const GEMINI_SKIP = /(embedding|tts|image|aqa|imagen|veo|live)/;

/** the providers of this kind the console offers */
const openAiProviders = ({ fetch: fetchFn = fetch } = {}) => [
  createOpenAiProvider({
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    keyPage: 'https://platform.openai.com/api-keys',
    pick: (m) => /^(gpt-|o\d)/.test(m.id) && !OPENAI_SKIP.test(m.id),
    prefer: ['gpt-5.1', 'gpt-5', 'gpt-4.1'],
    fetch: fetchFn,
  }),
  createOpenAiProvider({
    id: 'gemini',
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyPage: 'https://aistudio.google.com/apikey',
    pick: (m) => /gemini/.test(m.id) && !GEMINI_SKIP.test(m.id),
    prefer: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    fetch: fetchFn,
  }),
  createOpenAiProvider({
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyPage: 'https://openrouter.ai/settings/keys',
    // OpenRouter's list is open to all: the key is checked on its own
    keyCheck: '/key',
    pick: (m) => !m.supported_parameters || m.supported_parameters.includes('tools'),
    prefer: ['anthropic/claude-opus-5.5', 'anthropic/claude-sonnet-5.5'],
    headers: { 'x-title': 'SeedPage' },
    fetch: fetchFn,
  }),
];

module.exports = { createOpenAiProvider, openAiProviders, toChat, codeOfStatus };
