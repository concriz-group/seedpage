'use strict';

/**
 * Changes the author interface makes to configuration Sheets, as the tabs' new
 * rows (pure: rows in, rows out): a component's row of a `layout` tab, keys of a
 * `key | value` tab, rows of a template's `structure`.
 */

const { records, keyValues } = require('./sheet-tabs');

const SETTING_COLUMNS = ['offset', 'hidden', 'element_id', 'custom_class', 'element', 'background', 'width'];

/**
 * withLayoutRow(rows, { id, type, spans, offsets, hidden, elementId, customClass, element, background, width }, breakpoints)
 * -> the layout tab with that component's row written; a row left with nothing to say goes.
 */
function withLayoutRow(rows = [], entry, breakpoints) {
  const columns = ['component_type', 'component_id', ...breakpoints, ...SETTING_COLUMNS];
  const kept = records(rows).filter((r) => r.component_id && r.component_id !== entry.id);
  const values = {
    component_type: entry.type || '',
    component_id: entry.id,
    ...Object.fromEntries(breakpoints.map((bp) => [bp, entry.spans?.[bp] ? String(entry.spans[bp]) : ''])),
    offset: Object.entries(entry.offsets || {}).filter(([, n]) => n).map(([bp, n]) => `${bp}:${n}`).join(', '),
    hidden: (entry.hidden || []).join(', '),
    element_id: entry.elementId || '',
    custom_class: entry.customClass || '',
    element: entry.element || '',
    background: entry.background || '',
    width: entry.width || '',
  };
  const says = [...breakpoints, ...SETTING_COLUMNS].some((c) => values[c]);
  const all = says ? [...kept, values] : kept;
  return [columns, ...all.map((r) => columns.map((c) => r[c] || ''))];
}

/** withKeys(rows, { key: value }) -> the `key | value` tab with those keys set; an empty value removes its key. */
function withKeys(rows = [], changes) {
  const values = { ...keyValues(rows) };
  for (const [key, value] of Object.entries(changes)) {
    if (value === '' || value === null || value === undefined) delete values[key];
    else values[key] = String(value);
  }
  return [['key', 'value'], ...Object.entries(values)];
}

const STRUCTURE_COLUMNS = ['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants'];

/**
 * structureRows([{ id, type, parent, editable, policy, element, fragment, variants, fields }]) -> a template's
 * structure tab; `fields` (the item fields a component shows, specs/037) gets its column when one has it
 */
const structureRows = (nodes) => {
  const bound = nodes.some((n) => n.fields);
  return [
    bound ? [...STRUCTURE_COLUMNS, 'fields'] : STRUCTURE_COLUMNS,
    ...nodes.map((n) => [n.id, n.type, n.parent || '', n.editable ? 'yes' : '', n.policy || '', n.element || '', n.fragment || '', (n.variants || []).join(', '), ...(bound ? [n.fields || ''] : [])]),
  ];
};

module.exports = { withLayoutRow, withKeys, structureRows, STRUCTURE_COLUMNS };
