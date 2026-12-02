'use strict';

/**
 * A content model (`conf/models/<name>`, specs/037-content-types): the fields of a kind
 * of content and their types, the template of its detail pages, and its channels (the
 * sites and parent pages where its items become pages).
 */

const { keyValues, records, list, isYes, text } = require('./sheet-tabs');

const NAME = /^[a-z][a-z0-9-]*$/;
const FIELD_NAME = /^[a-z][a-z0-9_-]*$/;
// `item`: another item, of the model its `options` names (an event's venue)
const TYPES = ['text', 'richtext', 'image', 'link', 'date', 'datetime', 'number', 'boolean', 'option', 'tags', 'item'];
// shown the same in every language unless the model says otherwise
const TRANSLATED = new Set(['text', 'richtext', 'image', 'link']);
const ROLES = { title: 'title', description: 'description', image: 'image', date: 'date', tags: 'tags' };
// this site in a channel's `site` column
const SELF = new Set(['', 'self']);

/** The labels of a row: `label`, and `label:<tag>` per language. */
function labelsOf(row, fallback) {
  const labels = {};
  for (const [key, value] of Object.entries(row)) {
    const tag = key.match(/^label:(.+)$/)?.[1];
    if (tag && value) labels[tag.toLowerCase()] = value;
  }
  return { label: row.label || fallback, labels };
}

/** The label of a model or field in a language: its own, the base language's, else the default one. */
const labelIn = (thing, tag = '') => thing.labels[String(tag).toLowerCase()] || thing.labels[String(tag).toLowerCase().split('-')[0]] || thing.label;

function fieldsOf(rows, warn) {
  const fields = [];
  for (const row of records(rows)) {
    const name = (row.name || '').toLowerCase();
    if (!FIELD_NAME.test(name)) {
      warn('invalid_field_name', { value: row.name });
      continue;
    }
    if (fields.some((f) => f.name === name)) {
      warn('duplicate_model_field', { field: name });
      continue;
    }
    let type = (row.type || 'text').toLowerCase();
    if (!TYPES.includes(type)) {
      warn('unknown_field_type', { field: name, type: row.type });
      type = 'text';
    }
    const options = list(row.options);
    if (type === 'option' && !options.length) warn('option_without_choices', { field: name });
    if (type === 'item' && !options.length) warn('item_field_without_model', { field: name });
    fields.push({
      name,
      type,
      ...labelsOf(row, name),
      required: isYes(row.required),
      translated: row.translated ? isYes(row.translated) : TRANSLATED.has(type),
      options,
    });
  }
  return fields;
}

function channelsOf(rows, warn) {
  const channels = [];
  for (const row of records(rows)) {
    const site = SELF.has((row.site || '').toLowerCase()) ? null : row.site.toLowerCase();
    const parent = text(row.parent).replace(/^\/+|\/+$/g, '').toLowerCase();
    if (channels.some((c) => c.site === site)) {
      warn('duplicate_channel', { site: site || 'self' });
      continue;
    }
    channels.push({ site, parent, canonical: isYes(row.canonical) });
  }
  if (channels.length > 1 && !channels.some((c) => c.canonical)) warn('no_canonical_channel', {});
  const canonical = channels.find((c) => c.canonical) || channels[0];
  return channels.map((c) => ({ ...c, canonical: c === canonical }));
}

/**
 * modelSheet(tabs, { name, componentTypes }) -> { model, warnings }
 * model: { name, label, labels, template, roles: { title, description, image, date, tags }, fields, channels }
 * A role names a field (by default the field so named); a role without a field is null.
 */
function modelSheet(tabs = {}, { name, componentTypes = [] }) {
  const warnings = [];
  const warn = (code, fields) => warnings.push({ code, model: name, ...fields });
  if (!NAME.test(name)) warn('invalid_model_name', {});
  if (componentTypes.includes(name)) warn('model_named_like_component', {});
  const props = keyValues(tabs.model);
  const fields = fieldsOf(tabs.fields, warn);
  if (!fields.length) warn('model_without_fields', {});
  const names = new Set(fields.map((f) => f.name));
  const roles = Object.fromEntries(Object.entries(ROLES).map(([role, fallback]) => {
    const wanted = (props[`${role}_field`] || fallback).toLowerCase();
    return [role, names.has(wanted) ? wanted : null];
  }));
  const labels = {};
  for (const [key, value] of Object.entries(props)) {
    const tag = key.match(/^label:(.+)$/)?.[1];
    if (tag && value) labels[tag] = value;
  }
  const template = (props.template || '').toLowerCase() || null;
  if (!template) warn('model_without_template', {});
  return {
    model: { name, label: props.label || name, labels, template, roles, fields, channels: channelsOf(tabs.channels, warn) },
    warnings,
  };
}

module.exports = { modelSheet, labelIn, TYPES };
