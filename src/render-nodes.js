'use strict';

/**
 * Renders a composed page (compose.js) on the theme's grid: every container is
 * a row of the grid adapter, and each of its children sits in a column with its
 * span and visibility per breakpoint. Components render through the registry.
 */

const { renderBlock, counter } = require('./render-blocks');
const { rowClass, columnClasses } = require('./grid-adapters');
const { classList } = require('./components/markup');
const { escapeHtml, indentHtml: indent } = require('./html');

/** What the author interface needs to find a component in the page: only in its renders. */
function authorAttrs(node, container) {
  const attrs = { 'data-seedpage-type': node.type, 'data-seedpage-id': node.id || '', 'data-seedpage-locked': node.locked ? 'yes' : 'no', 'data-seedpage-in': container || '' };
  if (node.type === 'container') attrs['data-seedpage-editable'] = node.editable ? 'yes' : 'no';
  if (node.variants?.length) attrs['data-seedpage-variants'] = node.variants.join(',');
  return Object.entries(attrs).map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join('');
}

function columnAttrs(node, ctx, container) {
  const classes = [columnClasses(ctx.grid, node.layout), node.layout.customClass].filter(Boolean).join(' ');
  const id = node.layout.elementId ? ` id="${escapeHtml(node.layout.elementId)}"` : '';
  return `class="${escapeHtml(classes)}"${id}${ctx.annotate ? authorAttrs(node, container) : ''}`;
}

// pieces at the page's root are at the reading width unless their layout says otherwise; inside a container, they fill it
function rowOf(nodes, ctx, container = null, top = false) {
  const columns = nodes.map((child) => {
    const inner = renderNode(child, ctx, top);
    // the author interface needs a place to drop into an empty container
    if (!inner && !(ctx.annotate && child.type === 'container')) return '';
    return `<div ${columnAttrs(child, ctx, container)}>\n${indent(inner)}\n</div>`;
  });
  return `<div class="${rowClass(ctx.grid)}">\n${indent(columns.filter(Boolean).join('\n'))}\n</div>`;
}

function containerHtml(node, ctx, base, top = false) {
  const element = node.layout.element || 'div';
  const width = node.layout.width || (top ? 'content' : null);
  const classes = [classList(base, node.variants), node.id && node.locked ? `${base}-${node.id}` : '', node.layout.background ? `${base}--bg-${node.layout.background}` : '', width ? `${base}--width-${width}` : ''].filter(Boolean).join(' ');
  return `<${element} class="${escapeHtml(classes)}">\n${indent(rowOf(node.resolved?.blocks || [], ctx, node.id))}\n</${element}>`;
}

/** renderNode(node, ctx) -> HTML; ctx is render-blocks' context plus `grid`, and `annotate` for the author interface. */
function renderNode(node, ctx, top = false) {
  if (node.type === 'container') return containerHtml(node, ctx, 'container', top);
  if (node.type === 'fragment') {
    if (!node.resolved) return `<!-- unresolved fragment: ${escapeHtml(node.name || node.ref || 'no reference')} -->`;
    // a template's fragment is named after its place in the structure (fragment-header), whichever fragment fills it;
    // its ids too, so it renders the same on every page whatever comes before it
    if (node.locked && node.id) return containerHtml(node, { ...ctx, nextId: counter(node.id) }, 'fragment', top);
    return containerHtml({ ...node, id: null }, ctx, 'fragment', top);
  }
  return renderBlock(node, ctx);
}

/** renderNodes(nodes, ctx) -> the page body: the template's root container, always the whole page, with its top components on one row. */
const renderNodes = (nodes, ctx) => `<div class="page-root"${ctx.annotate ? ' data-seedpage-root="yes"' : ''}>\n${indent(rowOf(nodes, ctx, null, true))}\n</div>`;

module.exports = { renderNodes, renderNode };
