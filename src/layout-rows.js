'use strict';

/**
 * The `layout` tab of a template or of a page's (or fragment's) settings: one
 * row per component, with its span and offset per breakpoint, the breakpoints where it is
 * hidden and its settings (§6a of docs/design/core-model.md).
 */

const { records, list } = require('./sheet-tabs');
const { COLUMNS } = require('./grid-adapters');

const SETTINGS = { element_id: 'elementId', custom_class: 'customClass', element: 'element', background: 'background', width: 'width' };
// a container's or fragment's width: at the reading width, a band from edge to edge with its content at it, or all edge to edge
const WIDTHS = new Set(['content', 'band', 'full']);
const KNOWN = new Set(['component_id', 'component_type', 'hidden', 'offset', ...Object.keys(SETTINGS)]);

const ELEMENTS = new Set(['div', 'section', 'article', 'aside', 'nav', 'main', 'header', 'footer']);
const ELEMENT_ID = /^[A-Za-z][\w-]*$/;
const CLASS_NAME = /^-?[A-Za-z_][\w-]*$/;

function spanOf(value) {
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= COLUMNS ? n : null;
}

/** The checked settings of a row; a bad value warns and is left out. */
function settingsOf(row, id, warn) {
  const out = {};
  if (row.element_id) {
    if (ELEMENT_ID.test(row.element_id)) out.elementId = row.element_id;
    else warn('invalid_element_id', { component: id, value: row.element_id });
  }
  if (row.custom_class) {
    const classes = row.custom_class.split(/\s+/);
    const bad = classes.filter((c) => !CLASS_NAME.test(c));
    if (bad.length) warn('invalid_custom_class', { component: id, value: bad.join(' ') });
    const good = classes.filter((c) => CLASS_NAME.test(c));
    if (good.length) out.customClass = good.join(' ');
  }
  if (row.element) {
    if (ELEMENTS.has(row.element.toLowerCase())) out.element = row.element.toLowerCase();
    else warn('invalid_element', { component: id, value: row.element });
  }
  if (row.background) out.background = row.background;
  if (row.width) {
    if (WIDTHS.has(row.width.toLowerCase())) out.width = row.width.toLowerCase();
    else warn('invalid_width', { component: id, value: row.width });
  }
  return out;
}

/**
 * layoutRows(rows, breakpoints) -> { layout: { [componentId]: { spans, hidden, ...settings } }, warnings }
 * breakpoints: the names of the grid's breakpoints (base, sm, md, ...).
 */
function layoutRows(rows = [], breakpoints = []) {
  const warnings = [];
  const warn = (code, fields) => warnings.push({ code, ...fields });
  const header = (rows[0] || []).map((cell) => String(cell ?? '').trim().toLowerCase()).filter(Boolean);
  for (const column of header) if (!KNOWN.has(column) && !breakpoints.includes(column)) warn('unknown_layout_column', { column });
  const layout = {};
  for (const row of records(rows)) {
    const id = row.component_id;
    if (!id) continue;
    if (layout[id]) warn('duplicate_layout_row', { component: id });
    const spans = {};
    for (const bp of breakpoints) {
      if (!row[bp]) continue;
      const span = spanOf(row[bp]);
      if (span) spans[bp] = span;
      else warn('invalid_span', { component: id, breakpoint: bp, value: row[bp] });
    }
    const hidden = list(row.hidden).map((bp) => bp.toLowerCase());
    for (const bp of hidden) if (!breakpoints.includes(bp)) warn('invalid_hidden_breakpoint', { component: id, breakpoint: bp });
    // columns left empty before a component, per breakpoint: `md:1, lg:2`
    const offsets = {};
    for (const item of list(row.offset)) {
      const [bp, n] = item.split(':').map((s) => s.trim().toLowerCase());
      if (breakpoints.includes(bp) && /^\d+$/.test(n || '') && Number(n) < COLUMNS) offsets[bp] = Number(n);
      else warn('invalid_offset', { component: id, value: item });
    }
    layout[id] = { spans, ...(Object.keys(offsets).length ? { offsets } : {}), hidden: hidden.filter((bp) => breakpoints.includes(bp)), ...settingsOf(row, id, warn) };
  }
  return { layout, warnings };
}

module.exports = { WIDTHS, layoutRows, settingsOf, ELEMENTS, KNOWN };
