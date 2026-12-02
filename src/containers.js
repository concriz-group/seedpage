'use strict';

/**
 * Splits a Doc's components into the template's editable containers (§9 of
 * docs/design/core-model.md). A one-cell table with a container's name opens
 * it; in nested mode `/name` closes it and `container` … `/container` nests a
 * container of the page. Nothing is repaired: every problem warns, with the
 * position of the block, and content that belongs nowhere is not shown.
 */

const PAGE_CONTAINER = 'container';

/** What a block is for the split: a marker (open, close, unknown) or content. */
function markerOf(block, { editable, componentTypes }) {
  if (!block.single) return null;
  if (block.label.startsWith('/')) return { kind: 'close', name: block.label.slice(1).trim().toLowerCase() };
  if (editable.includes(block.type)) return { kind: 'open', name: block.type };
  if (block.type === PAGE_CONTAINER) return { kind: 'nest', name: PAGE_CONTAINER };
  if (!componentTypes.includes(block.type)) return { kind: 'unknown', name: block.type };
  return null;
}

// a container of the page: where it starts and, once closed, ends; `open`, its opening marker, where its content starts
const containerNode = (block) => ({ type: PAGE_CONTAINER, variants: block.variants, id: block.id, children: [], start: block.start, end: block.end, open: { start: block.start, end: block.end } });

function simpleSplit(blocks, options, out, warn, markers, root = null) {
  let target = root;
  blocks.forEach((block, at) => {
    const marker = markerOf(block, options);
    if (!marker) {
      if (target) target.push(block);
      else if (target === null) warn('content_outside_container', { at });
      return;
    }
    if (marker.kind === 'open') {
      if (out[marker.name]) warn('duplicate_container_marker', { container: marker.name, at });
      out[marker.name] = out[marker.name] || [];
      markers[marker.name] = markers[marker.name] || block;
      target = out[marker.name];
    } else if (marker.kind === 'unknown') {
      warn('unknown_container', { container: marker.name, at });
      target = false;
    } else if (marker.kind === 'close') {
      warn('closing_marker_in_simple_mode', { container: marker.name, at });
    } else {
      warn('nested_container_in_simple_mode', { at });
    }
  });
}

/** root: the frame content outside every container goes to (a fragment's), or none for a page. */
function nestedSplit(blocks, options, out, warn, root = null, markers = {}) {
  // each frame: { name, children (null when its content is not shown) }
  const stack = root ? [root] : [];
  const top = () => stack[stack.length - 1];
  const open = () => stack.length > (root ? 1 : 0);
  blocks.forEach((block, at) => {
    const marker = markerOf(block, options);
    if (!marker) {
      if (!stack.length) warn('content_outside_container', { at });
      else if (top().children) top().children.push(block);
      return;
    }
    if (marker.kind === 'close') {
      if (open() && top().name === marker.name) {
        // a container of the page ends at its closing marker: what comes after it goes after that
        if (top().node) top().node.end = block.end;
        stack.pop();
      }
      else warn('unexpected_closing_marker', { container: marker.name, expected: open() ? top().name : null, at });
      return;
    }
    if (marker.kind === 'open') {
      if (open()) {
        warn('misplaced_container_marker', { container: marker.name, at });
        return;
      }
      if (out[marker.name]) warn('duplicate_container_marker', { container: marker.name, at });
      out[marker.name] = out[marker.name] || [];
      markers[marker.name] = markers[marker.name] || block;
      stack.push({ name: marker.name, children: out[marker.name] });
      return;
    }
    if (marker.kind === 'unknown') {
      warn('unknown_container', { container: marker.name, at });
      stack.push({ name: marker.name, children: null });
      return;
    }
    if (!stack.length) {
      warn('content_outside_container', { at });
      stack.push({ name: PAGE_CONTAINER, children: null });
      return;
    }
    const node = containerNode(block);
    if (top().children) top().children.push(node);
    stack.push({ name: PAGE_CONTAINER, children: top().children ? node.children : null, node });
  });
  for (const frame of stack.slice(root ? 1 : 0).reverse()) warn('unclosed_container', { container: frame.name });
}

/**
 * splitContainers(blocks, { editable, mode, componentTypes, root }) -> { containers: { [name]: [node] }, markers: { [name]: block }, warnings }
 * editable: the template's editable containers; componentTypes: every component name.
 * markers: the block that opens each container, where its content starts.
 * root: the container content outside every marker belongs to, from the Doc's start (a fragment's
 * one container, edited like a page's), or none for a page.
 */
function splitContainers(blocks, { editable = [], mode = 'simple', componentTypes = [], root = null } = {}) {
  const containers = root ? { [root]: [] } : {};
  const markers = {};
  const warnings = [];
  const warn = (code, fields) => warnings.push({ code, ...fields });
  const options = { editable, componentTypes };
  if (mode === 'nested') nestedSplit(blocks, options, containers, warn, root ? { name: root, children: containers[root] } : null, markers);
  else simpleSplit(blocks, options, containers, warn, markers, root ? containers[root] : null);
  for (const name of editable) if (!containers[name]) warn('missing_container_marker', { container: name });
  return { containers, markers, warnings };
}

/**
 * The components of a fragment, which has no template: in nested mode it may
 * hold page containers; everything else is just its components, in order.
 */
function fragmentNodes(blocks, { mode = 'simple', componentTypes = [] } = {}) {
  if (mode !== 'nested') return { nodes: blocks, warnings: [] };
  const root = { name: null, children: [] };
  const warnings = [];
  nestedSplit(blocks, { editable: [], componentTypes }, {}, (code, fields) => warnings.push({ code, ...fields }), root);
  return { nodes: root.children, warnings };
}

module.exports = { splitContainers, fragmentNodes, PAGE_CONTAINER };
