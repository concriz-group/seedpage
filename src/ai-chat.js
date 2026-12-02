'use strict';

/**
 * The console's AI chat: a conversation per site with the person's AI provider. The AI reads
 * the site with the read tools of SeedPage's tool table (mcp-tools.js) and changes it only by
 * proposing a plan, which the person applies; on Apply the steps run in order through the same
 * tool table, and the AI reports what happened. The provider, the stores and the tools are
 * injected.
 */

const { errorText } = require('./mcp-tools');

const READ_TOOLS = ['get_site', 'get_page', 'get_template'];
const PLAN_TOOL = 'propose_plan';
// turns of reading before the AI must answer; a request that needs more is too large for one go
const MAX_TURNS = 16;

const refused = (code, message) => Object.assign(new Error(message), { code });
// a failure the panel words for the person (author.chat.error.<code>)
const failed = (code) => ({ type: 'error', code });

// the chat is about one site: the tools' `site` argument is filled in, not asked for
function withoutSite(schema) {
  const { site: _site, ...properties } = schema.properties || {};
  return { ...schema, properties, required: (schema.required || []).filter((name) => name !== 'site') };
}

const TYPES = {
  string: (v) => typeof v === 'string',
  integer: Number.isInteger,
  number: (v) => typeof v === 'number',
  boolean: (v) => typeof v === 'boolean',
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: Array.isArray,
};

/** argsProblem(schema, args) -> a line saying what is wrong with a step's arguments, or null */
function argsProblem(schema, args) {
  if (!TYPES.object(args)) return 'args must be an object';
  const properties = schema.properties || {};
  const missing = (schema.required || []).find((name) => args[name] === undefined);
  if (missing) return `missing ${missing}`;
  for (const [name, value] of Object.entries(args)) {
    const property = properties[name];
    if (!property) return `unknown argument ${name}`;
    if (property.type && !TYPES[property.type](value)) return `${name} must be ${property.type}`;
  }
  return null;
}

/**
 * createChat({ providers, settings, store, tools, t }) -> { view, send, apply, cancel, clear }
 *   providers: [{ id, turn, cost }] (ai-provider-*.js), the one settings chose answers; settings: ai-settings.js; store: chat-store.js;
 *   tools: createMcpTools(...) entries; t: SeedPage's translator (the person's language)
 */
function createChat({ providers, settings, store, tools, t }) {
  const providerOf = (id) => providers.find((p) => p.id === id) || providers[0];
  const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
  const writes = tools.filter((tool) => tool.annotations.readOnlyHint === false);
  const definition = (tool) => ({ name: tool.name, description: tool.description, input_schema: withoutSite(tool.inputSchema) });
  const planTool = {
    name: PLAN_TOOL,
    description: t('ai.tool.propose_plan'),
    input_schema: {
      type: 'object',
      properties: {
        summary: { type: 'string', description: t('ai.tool.plan_summary') },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              tool: { type: 'string', enum: writes.map((tool) => tool.name) },
              args: { type: 'object', description: t('ai.tool.plan_args') },
              says: { type: 'string', description: t('ai.tool.plan_says') },
            },
            required: ['tool', 'args', 'says'],
          },
        },
      },
      required: ['summary', 'steps'],
    },
  };
  // the tools the AI may call itself, then the plan tool; the write tools are described inside the plan tool's
  // text, so the AI knows their arguments without being able to run them
  const writeGuide = writes.map((tool) => `- ${tool.name}: ${tool.description} Args: ${JSON.stringify(withoutSite(tool.inputSchema).properties)}`).join('\n');
  const definitions = [...READ_TOOLS.filter((name) => byName[name]).map((name) => definition(byName[name])), { ...planTool, description: `${planTool.description}\n${writeGuide}` }];
  const systemOf = (site) => t('ai.system', { site });

  const planProblem = (input) => {
    if (!TYPES.string(input.summary) || !TYPES.array(input.steps) || input.steps.length === 0) return 'a plan needs a summary and steps';
    for (const [i, step] of input.steps.entries()) {
      const tool = byName[step.tool];
      if (!tool || tool.annotations.readOnlyHint !== false) return `step ${i + 1}: ${step.tool} is not a tool that changes the site`;
      const problem = argsProblem(withoutSite(tool.inputSchema), step.args);
      if (problem) return `step ${i + 1} (${step.tool}): ${problem}`;
    }
    return null;
  };

  const addUsage = (chat, provider, model, usage) => {
    chat.usage = {
      input: chat.usage.input + (usage.input_tokens || 0) + (usage.cache_read_input_tokens || 0) + (usage.cache_creation_input_tokens || 0),
      output: chat.usage.output + (usage.output_tokens || 0),
      cost: chat.usage.cost + (provider.cost(model, usage) || 0),
    };
  };

  async function readTool(site, block, emit) {
    emit({ type: 'reading', tool: block.name, args: block.input });
    try {
      const result = await byName[block.name].run({ ...block.input, site });
      return { type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result) };
    } catch (err) {
      return { type: 'tool_result', tool_use_id: block.id, content: errorText(t, err), is_error: true };
    }
  }

  // the AI's turns until it answers in words or proposes a plan
  async function converse(site, chat, emit) {
    const [key, view] = await Promise.all([settings.key(), settings.view()]);
    const provider = providerOf(view.provider);
    let said = '';
    try {
      for (let turn = 0; turn < MAX_TURNS; turn += 1) {
        const answer = await provider.turn({
          key,
          model: view.model,
          system: systemOf(site),
          tools: definitions,
          messages: chat.messages,
          onText: (text) => {
            said += text;
            emit({ type: 'text', text });
          },
        });
        chat.messages.push({ role: 'assistant', content: answer.content });
        addUsage(chat, provider, view.model, answer.usage);
        const calls = answer.content.filter((block) => block.type === 'tool_use');
        if (answer.stopReason !== 'tool_use' || calls.length === 0) break;
        const results = [];
        let proposed = null;
        for (const block of calls) {
          if (READ_TOOLS.includes(block.name) && byName[block.name]) results.push(await readTool(site, block, emit));
          else if (block.name === PLAN_TOOL) {
            const problem = planProblem(block.input || {});
            if (problem) results.push({ type: 'tool_result', tool_use_id: block.id, content: problem, is_error: true });
            else {
              proposed = { id: block.id, summary: block.input.summary, steps: block.input.steps, state: 'proposed', results: [] };
              results.push({ type: 'tool_result', tool_use_id: block.id, content: t('ai.planShown') });
            }
          } else results.push({ type: 'tool_result', tool_use_id: block.id, content: `no tool ${block.name}`, is_error: true });
        }
        chat.messages.push({ role: 'user', content: results });
        if (proposed) {
          if (said) chat.shown.push({ role: 'ai', text: said });
          said = '';
          chat.plans[proposed.id] = proposed;
          chat.shown.push({ role: 'plan', id: proposed.id });
          emit({ type: 'plan', plan: proposed });
          break;
        }
      }
    } catch (err) {
      emit(failed(err.code || 'failed'));
    }
    if (said) chat.shown.push({ role: 'ai', text: said });
    emit({ type: 'usage', ...chat.usage });
  }

  const waiting = (chat) => Object.values(chat.plans).filter((plan) => plan.state === 'proposed');

  return {
    /** view(site) -> what the panel shows: { shown, plans, usage } */
    view: async (site) => {
      const { shown, plans, usage } = await store.load(site);
      return { shown, plans, usage };
    },

    /** send({ site, message, address, emit }): the person's message, answered through emit(event) */
    send: async ({ site, message, address = null, emit }) => {
      if (!(await settings.ready())) {
        emit(failed('no_key'));
        return emit({ type: 'done' });
      }
      const chat = await store.load(site);
      // a new message instead of Apply: the plan waiting is set aside
      for (const plan of waiting(chat)) plan.state = 'cancelled';
      const context = address ? [{ type: 'text', text: t('ai.openPage', { address }) }] : [];
      chat.messages.push({ role: 'user', content: [...context, { type: 'text', text: String(message) }] });
      chat.shown.push({ role: 'person', text: String(message) });
      await converse(site, chat, emit);
      await store.save(site, chat);
      emit({ type: 'done' });
    },

    /** apply({ site, id, emit }): the plan's steps in order, each with its result, then the AI's report */
    apply: async ({ site, id, emit }) => {
      const chat = await store.load(site);
      const plan = chat.plans[id];
      const latest = waiting(chat).pop();
      if (!plan || !latest || latest.id !== id) throw refused('stale_plan', `plan ${id}`);
      plan.results = [];
      for (const [index, step] of plan.steps.entries()) {
        let result;
        try {
          const out = await byName[step.tool].run({ ...step.args, site });
          result = { ok: true, address: (out && out.address) || step.args.address || null };
        } catch (err) {
          result = { ok: false, code: err.code || 'failed', error: errorText(t, err) };
        }
        plan.results.push(result);
        emit({ type: 'step', index, ...result });
      }
      plan.state = 'applied';
      chat.messages.push({ role: 'user', content: [{ type: 'text', text: t('ai.applied', { results: JSON.stringify(plan.steps.map((step, i) => ({ tool: step.tool, ...plan.results[i] }))) }) }] });
      await converse(site, chat, emit);
      await store.save(site, chat);
      emit({ type: 'done' });
    },

    /** cancel({ site, id }): the plan set aside; the AI learns it with the next message */
    cancel: async ({ site, id }) => {
      const chat = await store.load(site);
      const plan = chat.plans[id];
      if (!plan || plan.state !== 'proposed') throw refused('stale_plan', `plan ${id}`);
      plan.state = 'cancelled';
      chat.messages.push({ role: 'user', content: [{ type: 'text', text: t('ai.cancelled') }] });
      await store.save(site, chat);
      return { plans: chat.plans };
    },

    clear: (site) => store.clear(site),
  };
}

module.exports = { createChat, argsProblem, READ_TOOLS };
