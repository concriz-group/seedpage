'use strict';

/**
 * Composes a page: the template's structure (locked), the page's components in
 * the editable containers, and each component's layout and settings. The result
 * is a tree of nodes the renderer walks; containers hold theirs in resolved.blocks:
 *   { type, variants, id, layout, locked, resolved?: { blocks }, ...block fields }
 */

const { allows } = require('./policies');
const { PAGE_CONTAINER } = require('./containers');

const BUILT_IN = new Set(['text', 'fragment', PAGE_CONTAINER]);
const EMPTY_LAYOUT = { spans: {}, hidden: [] };

/** Checks a page component against the container's policy, the components and their variations. */
function checkBlock(block, { policy, policies, componentTypes, variantsOf, warn, container }) {
  if (!BUILT_IN.has(block.type) && !componentTypes.includes(block.type)) {
    warn('unknown_component', { type: block.type, container });
    return false;
  }
  if (!allows(policies, policy, block.type)) {
    warn('component_not_allowed', { type: block.type, container, policy });
    return false;
  }
  const known = variantsOf(block.type);
  for (const variant of block.variants || []) if (!known.includes(variant)) warn('unknown_variant', { type: block.type, variant });
  return true;
}

/** The page's components of one container, as nodes with their layout. */
function pageNodes(blocks, ctx) {
  return blocks
    .filter((block) => checkBlock(block, ctx))
    .map((block) => {
      const layout = (block.id && ctx.layout[block.id]) || EMPTY_LAYOUT;
      const { children, ...fields } = block;
      const node = { ...fields, layout, locked: false };
      return children ? { ...node, resolved: { blocks: pageNodes(children, ctx) } } : node;
    });
}

/**
 * composePage({ template, containers, pageLayout, policies, componentTypes, variantsOf })
 *   -> { nodes, warnings }
 * containers: the page's components by editable container (splitContainers).
 */
function composePage({ template, containers = {}, pageLayout = {}, policies = {}, componentTypes = [], variantsOf = () => [] }) {
  const warnings = [];
  const warn = (code, fields) => warnings.push({ code, ...fields });
  for (const node of template.structure) {
    if (node.type === PAGE_CONTAINER && node.policy && !policies[node.policy]) warn('unknown_policy', { template: template.name, container: node.id, policy: node.policy });
    // a variation the theme does not define is said
    for (const variant of node.variants || []) if (!variantsOf(node.type).includes(variant)) warn('unknown_variant', { type: node.type, variant });
  }
  const childrenOf = (parent) => template.structure.filter((n) => n.parent === parent);
  const build = (node) => {
    const base = {
      type: node.type,
      variants: node.variants,
      id: node.id,
      layout: { ...(template.layout[node.id] || EMPTY_LAYOUT), ...(node.element ? { element: node.element } : {}) },
      locked: true,
      // a fragment's container in its editor, named as the template's place for it (fragment-target.js)
      ...(node.frame ? { frame: node.frame } : {}),
      // the item fields it shows on a model's detail pages (item-binding.js)
      ...(node.fields ? { bind: node.fields } : {}),
    };
    if (node.type === 'fragment') return { ...base, name: node.fragment, ref: null, resolved: null, rows: [] };
    if (node.type !== PAGE_CONTAINER) return { ...base, rows: [] };
    const own = node.editable ? pageNodes(containers[node.id] || [], { policy: node.policy, policies, componentTypes, variantsOf, warn, container: node.id, layout: pageLayout }) : [];
    return { ...base, editable: node.editable, policy: node.policy, resolved: { blocks: [...childrenOf(node.id).map(build), ...own] } };
  };
  return { nodes: childrenOf(null).map(build), warnings };
}

/** A fragment's components as nodes with the fragment's own layout. */
function composeFragment({ nodes, layout = {}, componentTypes = [], variantsOf = () => [] }) {
  const warnings = [];
  const warn = (code, fields) => warnings.push({ code, ...fields });
  return { nodes: pageNodes(nodes, { policy: null, policies: {}, componentTypes, variantsOf, warn, container: null, layout }), warnings };
}

module.exports = { composePage, composeFragment };
