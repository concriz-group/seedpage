'use strict';

/**
 * The settings Sheet of a page or a fragment (`content/page-settings/...`,
 * `content/fragment-settings/...`): its properties and the layout of its components.
 */

const { keyValues, list, isYes } = require('./sheet-tabs');
const { layoutRows } = require('./layout-rows');

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = ['template', 'description', 'date', 'tags', 'noindex', 'canonical', 'og_image', 'hide_in_navigation', 'doc_id'];
const META = /^meta-[a-z0-9-]+$/;

/** "Hide in navigation" -> "hide_in_navigation" */
function keyName(key) {
  const lower = key.trim().toLowerCase();
  return lower.startsWith('meta-') ? lower : lower.replace(/[\s-]+/g, '_');
}

function propertiesOf(rows, warn) {
  const values = Object.fromEntries(Object.entries(keyValues(rows)).map(([k, v]) => [keyName(k), v]));
  const meta = {};
  for (const key of Object.keys(values)) {
    if (META.test(key)) meta[key.slice('meta-'.length)] = values[key];
    else if (!KEYS.includes(key)) warn('unknown_page_property', { key });
  }
  if (values.date && !ISO_DATE.test(values.date)) warn('invalid_date', { value: values.date });
  return {
    template: (values.template || '').toLowerCase() || null,
    description: values.description || '',
    date: ISO_DATE.test(values.date || '') ? values.date : null,
    tags: list(values.tags),
    noindex: isYes(values.noindex),
    canonical: values.canonical || '',
    ogImage: values.og_image || '',
    hideInNavigation: isYes(values.hide_in_navigation),
    docId: values.doc_id || null,
    meta,
  };
}

/** pageSettings(tabs, breakpoints) -> { properties, layout, warnings }; a missing Sheet gives the defaults. */
function pageSettings(tabs = {}, breakpoints = []) {
  const warnings = [];
  const properties = propertiesOf(tabs.properties, (code, fields) => warnings.push({ code, ...fields }));
  const parsed = layoutRows(tabs.layout, breakpoints);
  return { properties, layout: parsed.layout, warnings: [...warnings, ...parsed.warnings] };
}

module.exports = { pageSettings, KEYS };
