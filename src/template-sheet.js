'use strict';

/**
 * A template (`conf/templates/<name>`): its label, its structure (locked
 * components and the containers pages write into) and the structure's layout.
 */

const { keyValues, records, list, isYes } = require('./sheet-tabs');
const { layoutRows } = require('./layout-rows');
const { ELEMENTS } = require('./layout-rows');

const ID = /^[a-z][a-z0-9-]*$/;

function structureOf(rows, { name, componentTypes, warn }) {
  const nodes = [];
  const byId = new Map();
  for (const row of records(rows)) {
    const id = row.component_id.toLowerCase();
    const type = row.component_type.toLowerCase();
    if (!ID.test(id)) {
      warn('invalid_component_id', { template: name, value: row.component_id });
      continue;
    }
    if (byId.has(id)) {
      warn('duplicate_component_id', { template: name, component: id });
      continue;
    }
    if (type !== 'container' && type !== 'fragment' && !componentTypes.includes(type)) {
      warn('unknown_component', { template: name, component: id, type: row.component_type });
      continue;
    }
    const node = {
      id,
      type,
      parent: row.parent ? row.parent.toLowerCase() : null,
      editable: type === 'container' && isYes(row.editable),
      policy: row.policy || null,
      element: ELEMENTS.has((row.element || '').toLowerCase()) ? row.element.toLowerCase() : null,
      fragment: row.fragment || null,
      variants: list(row.variants).map((v) => v.toLowerCase()),
      // item fields a locked component shows on a model's detail pages (item-binding.js)
      ...(row.fields ? { fields: row.fields } : {}),
    };
    if (isYes(row.editable) && type !== 'container') warn('editable_not_container', { template: name, component: id });
    if (row.element && !node.element) warn('invalid_element', { component: id, value: row.element });
    if (type === 'container' && componentTypes.includes(id)) warn('container_named_like_component', { template: name, component: id });
    if (type === 'fragment' && !node.fragment) warn('fragment_without_name', { template: name, component: id });
    byId.set(id, node);
    nodes.push(node);
  }
  for (const node of nodes) {
    if (!node.parent) continue;
    const parent = byId.get(node.parent);
    if (!parent || parent.type !== 'container' || parent === node) {
      warn('invalid_parent', { template: name, component: node.id, parent: node.parent });
      node.parent = null;
    }
  }
  return nodes;
}

/**
 * templateSheet(tabs, { name, breakpoints, componentTypes }) -> { template, warnings }
 * template: { name, label, structure: [node], layout: { [id]: { spans, hidden, ... } }, allowedModels }
 * allowedModels: the content models whose items may be children of pages made from it.
 */
function templateSheet(tabs = {}, { name, breakpoints = [], componentTypes = [] }) {
  const warnings = [];
  const warn = (code, fields) => warnings.push({ code, ...fields });
  const props = keyValues(tabs.template);
  const structure = structureOf(tabs.structure, { name, componentTypes, warn });
  const parsed = layoutRows(tabs.layout, breakpoints);
  warnings.push(...parsed.warnings.map((w) => ({ ...w, template: name })));
  const ids = new Set(structure.map((n) => n.id));
  for (const id of Object.keys(parsed.layout)) if (!ids.has(id)) warn('unknown_layout_component', { template: name, component: id });
  if (!structure.some((n) => n.editable)) warn('template_without_editable_container', { template: name });
  return { template: { name, label: props.label || name, structure, layout: parsed.layout, allowedModels: list(props.allowed_models).map((m) => m.toLowerCase()) }, warnings };
}

/** The template's containers that pages write into, in structure order. */
const editableContainers = (template) => template.structure.filter((n) => n.editable).map((n) => n.id);

module.exports = { templateSheet, editableContainers };
