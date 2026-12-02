'use strict';

/**
 * Walking a composed page (compose.js): containers and resolved fragments hold
 * their components in `resolved.blocks`, the shape every step over a page's
 * components (links, images, search, lists) already walks.
 */

/** Every node of a tree, depth first. */
function* walkNodes(nodes = []) {
  for (const node of nodes) {
    yield node;
    if (node.resolved?.blocks) yield* walkNodes(node.resolved.blocks);
  }
}

/** mapNodes(nodes, fn) -> a new tree with fn(node) applied to every node, children first. */
function mapNodes(nodes = [], fn) {
  return nodes.map((node) => fn(node.resolved?.blocks ? { ...node, resolved: { ...node.resolved, blocks: mapNodes(node.resolved.blocks, fn) } } : node));
}

/** mapNodesAsync(nodes, fn) -> the same, for steps that read files. */
async function mapNodesAsync(nodes = [], fn) {
  const out = [];
  for (const node of nodes) {
    const next = node.resolved?.blocks ? { ...node, resolved: { ...node.resolved, blocks: await mapNodesAsync(node.resolved.blocks, fn) } } : node;
    out.push(await fn(next));
  }
  return out;
}

module.exports = { walkNodes, mapNodes, mapNodesAsync };
