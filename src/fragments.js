'use strict';

/**
 * Fills each `fragment` node of a composed page with the fragment's own
 * components, fragments inside fragments too, to a depth of three and never in
 * a cycle. load({ name, ref }) -> { fileId, nodes } | null is injected.
 */

const MAX_DEPTH = 3;

async function expand(nodes, ctx) {
  const out = [];
  for (const node of nodes) {
    if (node.type !== 'fragment') {
      out.push(node.resolved?.blocks ? { ...node, resolved: { ...node.resolved, blocks: await expand(node.resolved.blocks, ctx) } } : node);
      continue;
    }
    const label = node.name || node.ref;
    if (!label) {
      ctx.warn('fragment_without_link', {});
      out.push(node);
      continue;
    }
    const loaded = await ctx.load({ name: node.name || null, ref: node.ref || null });
    if (!loaded) {
      ctx.warn('missing_fragment', { fragment: label });
      out.push(node);
      continue;
    }
    if (ctx.stack.includes(loaded.fileId)) {
      ctx.warn('fragment_cycle', { fragment: label });
      continue;
    }
    if (ctx.stack.length >= MAX_DEPTH) {
      ctx.warn('fragment_too_deep', { fragment: label });
      continue;
    }
    ctx.deps.add(loaded.fileId);
    const inner = await expand(loaded.nodes, { ...ctx, stack: [...ctx.stack, loaded.fileId] });
    out.push({ ...node, ref: loaded.fileId, resolved: { blocks: inner } });
  }
  return out;
}

/** resolveFragments(nodes, load) -> { nodes, deps: [fileId], warnings } */
async function resolveFragments(nodes, load) {
  const warnings = [];
  const deps = new Set();
  const warn = (code, fields) => warnings.push({ code, ...fields });
  const resolved = await expand(nodes, { load, warn, deps, stack: [] });
  return { nodes: resolved, deps: [...deps], warnings };
}

module.exports = { resolveFragments, MAX_DEPTH };
