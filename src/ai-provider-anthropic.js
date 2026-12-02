'use strict';

/**
 * Anthropic as the console chat's AI provider: one streamed turn of the conversation, a key
 * test, the models offered and a rough cost. The SDK client is made per key by `createClient`
 * (injected in tests); failures come out as codes the console words for the person.
 */

const Anthropic = require('@anthropic-ai/sdk');

const SDK = Anthropic.default || Anthropic;

// USD per million tokens: input, output (cache reads cost a tenth of input, writes a quarter more)
const MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', price: [4, 20], fallbacks: true },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', price: [2, 10], fallbacks: true },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', price: [0.1, 0.5], fallbacks: false },
];
const MAX_TOKENS = 16000;
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

const failure = (code, cause) => Object.assign(new Error(code), { code, cause });

/** codeOf(err) -> 'bad_key' | 'no_credit' | 'busy' | 'no_connection' | 'failed' */
function codeOf(err) {
  if (err instanceof SDK.APIConnectionError) return 'no_connection';
  if (!(err instanceof SDK.APIError)) return 'failed';
  if (err.status === 401 || err.status === 403) return 'bad_key';
  if (err.status === 402 || err.type === 'billing_error') return 'no_credit';
  if (err.status === 429 || err.status === 529 || err.type === 'overloaded_error') return 'busy';
  return 'failed';
}

/** cost(model, usage) -> rough USD of a turn's usage */
function cost(model, usage = {}) {
  const entry = MODELS.find((m) => m.id === model) || MODELS[0];
  const [input, output] = entry.price;
  const tokens = (usage.input_tokens || 0) * input + (usage.output_tokens || 0) * output + (usage.cache_read_input_tokens || 0) * input * 0.1 + (usage.cache_creation_input_tokens || 0) * input * 1.25;
  return tokens / 1e6;
}

// the system prompt and the tools are the same every turn of a site: cached
const cachedTools = (tools) => tools.map((tool, i) => (i === tools.length - 1 ? { ...tool, cache_control: { type: 'ephemeral' } } : tool));

/**
 * createAnthropicProvider({ signin, createClient }) -> { id, label, keyPage, needsKey, models, test(key), turn(request), cost }
 *   signin: no key; the SDK finds this computer's sign-in made with Anthropic's own tool (`ant auth login`)
 */
function createAnthropicProvider({ signin = false, createClient = (apiKey) => (signin ? new SDK() : new SDK({ apiKey })) } = {}) {
  // without a key and without a sign-in on this computer, the SDK cannot even ask
  const signinCode = (err) => (signin && !(err instanceof SDK.APIError) && !(err instanceof SDK.APIConnectionError) ? 'no_signin' : codeOf(err));
  return {
    id: signin ? 'anthropic-signin' : 'anthropic',
    label: signin ? 'Anthropic (ant auth login)' : 'Anthropic',
    keyPage: signin ? 'https://platform.claude.com/docs/en/api/cli' : 'https://platform.claude.com/settings/keys',
    needsKey: !signin,
    models: MODELS.map(({ id, label }) => ({ id, label })),
    cost,
    /** test(key) -> {} when the key (or the sign-in) works; rejects with a code otherwise */
    test: async (key) => {
      try {
        await createClient(key).models.list({ limit: 1 });
        return {};
      } catch (err) {
        throw failure(signinCode(err), err);
      }
    },
    /**
     * turn({ key, model, system, tools, messages, onText }) -> { content, stopReason, usage }
     *   streams the answer's text through onText; content goes back into messages unchanged
     */
    turn: async ({ key, model, system, tools, messages, onText = () => {} }) => {
      const entry = MODELS.find((m) => m.id === model) || MODELS[0];
      const params = {
        model: entry.id,
        max_tokens: MAX_TOKENS,
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        tools: cachedTools(tools),
        messages,
        output_config: { effort: 'medium' },
      };
      try {
        const client = createClient(key);
        // a declined turn is answered by another model instead of stopping (refusal fallback)
        const stream = entry.fallbacks ? client.beta.messages.stream({ ...params, betas: [FALLBACK_BETA], fallbacks: 'default' }) : client.messages.stream(params);
        stream.on('text', (text) => onText(text));
        const message = await stream.finalMessage();
        return { content: message.content, stopReason: message.stop_reason, usage: message.usage || {} };
      } catch (err) {
        throw failure(signinCode(err), err);
      }
    },
  };
}

module.exports = { createAnthropicProvider, codeOf, cost, MODELS };
