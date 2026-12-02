'use strict';

/**
 * Content models made and changed in the author interface (specs/037-content-types): a
 * model's Sheet (`conf/models/<name>`: tabs model, fields, channels) written from the
 * console's form. A field renamed or removed changes every item of the model with it (its
 * row named again, or taken out); a parent page's template is told it takes the model.
 *
 * The console's model: { label, labels: { tag: text }, template, roles: { title, ... },
 *   fields: [{ name, from, type, label, labels, required, translated, options }],
 *   channels: [{ site, parent, canonical }] }
 * `from` is the field's name as saved before (none: a new field).
 */

const { slugify } = require('./doc-content');
const { modelSheet, TYPES } = require('./model-sheet');
const { detailStructure, templateNameFor } = require('./model-template');
const { structureRows } = require('./sheet-edits');
const { placeOf } = require('./item-pages');
const { pageSettings } = require('./page-settings');
const { templateFor } = require('./site-context');
const { withKeys } = require('./sheet-edits');
const { keyValues, list } = require('./sheet-tabs');
const { itemValueError } = require('../author/model');
const { notFound } = require('./author-read');
const { parseBinding } = require('./item-binding');

const NAME = /^[a-z][a-z0-9-]*$/;
const FIELD_NAME = /^[a-z][a-z0-9_-]*$/;
const ROLES = ['title', 'description', 'image', 'date', 'tags'];
const TEXTUAL = new Set(require('../author/model').TEXT_TYPES);
const refused = (code, fields = {}) => Object.assign(new Error(code), { code, ...fields });
const bare = (path) => String(path || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');

/** The model's own (not another site's shown here) by name, or not found. */
function ownModel(site, name) {
  const model = String(name || '').includes(':') ? null : site.context.models?.[name];
  if (!model) throw notFound(`model ${name}`);
  return model;
}

/** The items of a model in every language. */
const itemsOf = (site, name) => (site.siteMap.items || []).filter((i) => placeOf(i.path, site.context.languages.multilingual).model === name);

/** The model as the console sends it, cleaned, or refused naming what is wrong. */
function checked(site, name, input = {}) {
  if (!NAME.test(name)) throw refused('invalid_model_name', { model: name });
  if (site.context.componentTypes.includes(name)) throw refused('model_named_like_component', { model: name });
  const template = String(input.template || '').trim().toLowerCase();
  if (!site.context.templates[template]) throw refused('unknown_model_template', { template });
  const fields = (input.fields || []).map((f) => ({
    name: String(f.name || '').trim().toLowerCase(),
    from: f.from ? String(f.from).toLowerCase() : null,
    type: String(f.type || 'text').toLowerCase(),
    label: String(f.label || '').trim(),
    labels: f.labels || {},
    required: Boolean(f.required),
    translated: f.translated === undefined ? null : Boolean(f.translated),
    options: (Array.isArray(f.options) ? f.options : list(f.options)).map((o) => String(o).trim()).filter(Boolean).map((o) => (String(f.type).toLowerCase() === 'item' ? o.toLowerCase() : o)),
  }));
  if (!fields.length) throw refused('model_without_fields', { model: name });
  for (const f of fields) {
    if (!FIELD_NAME.test(f.name)) throw refused('invalid_field_name', { field: f.name });
    if (fields.filter((g) => g.name === f.name).length > 1) throw refused('duplicate_model_field', { field: f.name });
    if (!TYPES.includes(f.type)) throw refused('unknown_field_type', { field: f.name, type: f.type });
    if (f.type === 'option' && !f.options.length) throw refused('option_without_choices', { field: f.name });
    // another item: of a model of this site (this one too: an event after another)
    if (f.type === 'item' && !(f.options[0] === name || site.context.models[f.options[0]])) throw refused('item_field_without_model', { field: f.name });
  }
  const pages = site.context.languages.pages.filter((p) => !p.item);
  const channels = (input.channels || []).map((c) => ({ site: ['', 'self'].includes(String(c.site || '').trim().toLowerCase()) ? null : slugify(c.site), parent: bare(c.parent), canonical: Boolean(c.canonical) }));
  for (const c of channels) {
    if (channels.filter((d) => d.site === c.site).length > 1) throw refused('duplicate_channel', { site: c.site || 'self' });
    if (c.site === null && !pages.some((p) => bare(p.local) === c.parent)) throw refused('channel_without_parent', { parent: c.parent });
  }
  const canonical = channels.find((c) => c.canonical) || channels[0];
  const roles = Object.fromEntries(ROLES.map((role) => [role, fields.some((f) => f.name === input.roles?.[role]) ? input.roles[role] : null]));
  return { name, label: String(input.label || '').trim() || name, labels: input.labels || {}, template, roles, fields, channels: channels.map((c) => ({ ...c, canonical: c === canonical })) };
}

/** The model's tabs as its Sheet keeps them; keys of the model tab this form does not know are kept. */
function modelTabs(model, before = {}) {
  const old = keyValues(before.model);
  const labelKeys = Object.keys(old).filter((k) => k.startsWith('label:'));
  const changes = {
    ...Object.fromEntries(labelKeys.map((k) => [k, ''])),
    label: model.label,
    ...Object.fromEntries(Object.entries(model.labels).map(([tag, text]) => [`label:${tag.toLowerCase()}`, text])),
    template: model.template,
    // a role taken by the field of its own name needs no key
    ...Object.fromEntries(ROLES.map((role) => [`${role}_field`, model.roles[role] && model.roles[role] !== role ? model.roles[role] : ''])),
  };
  const tags = [...new Set(model.fields.flatMap((f) => Object.keys(f.labels).map((t) => t.toLowerCase())))].sort();
  const yes = (value) => (value ? 'yes' : '');
  return {
    model: withKeys(before.model, changes),
    fields: [
      ['name', 'type', 'label', ...tags.map((t) => `label:${t}`), 'required', 'translated', 'options'],
      ...model.fields.map((f) => [f.name, f.type, f.label, ...tags.map((t) => f.labels[t] || ''), yes(f.required), f.translated === null ? '' : f.translated ? 'yes' : 'no', f.options.join(', ')]),
    ],
    channels: [['site', 'parent', 'canonical'], ...model.channels.map((c) => [c.site || '', c.parent, yes(c.canonical)])],
  };
}

/** What each old field becomes: { [old name]: new name | null (removed) }, only the changed ones. */
function renamesOf(before, model) {
  const out = {};
  for (const f of before.fields) {
    const next = model.fields.find((g) => g.from === f.name) || model.fields.find((g) => !g.from && g.name === f.name);
    if (!next) out[f.name] = null;
    else if (next.name !== f.name) out[f.name] = next.name;
  }
  return out;
}

/** A template's binding (`image=cover; text=title,description`) with fields renamed or gone. */
function bindingWith(written, renames) {
  return parseBinding(written)
    .map(({ target, sources }) => ({ target, sources: sources.map((s) => (s in renames ? renames[s] : s)).filter(Boolean) }))
    .filter((b) => b.sources.length)
    .map((b) => `${b.target}=${b.sources.join(',')}`)
    .join('; ');
}

/** A cell's text, to check it against a field's type. */
const cellText = (cell) => (!cell || cell.kind === 'empty' ? '' : cell.kind === 'image' ? 'image' : String(cell.text || cell.href || '').trim());

/**
 * modelImpact(site, name, input) -> { items, fields: [{ field, change, count }] }: how many
 * items lose a value (removed), keep one the new type refuses (type), or miss a value now
 * required (required). A new model has no items.
 */
async function modelImpact(site, name, input) {
  const before = site.context.models?.[name] && !String(name).includes(':') ? site.context.models[name] : null;
  if (!before) return { items: 0, fields: [] };
  const model = checked(site, name, input);
  const renames = renamesOf(before, model);
  const items = itemsOf(site, name);
  const docs = await Promise.all(items.map((i) => site.store.page(i.fileId).catch(() => ({ blocks: [] }))));
  const counts = new Map();
  const count = (field, change) => counts.set(`${field}|${change}`, (counts.get(`${field}|${change}`) || 0) + 1);
  for (const doc of docs) {
    const table = doc.blocks.find((b) => b.type === name) || doc.blocks.find((b) => b.type !== 'text');
    const cells = new Map((table?.rows || []).map((row) => [slugify(String(row[0]?.text || '')), row[1]]));
    for (const f of before.fields) {
      const text = cellText(cells.get(slugify(f.name)));
      if (renames[f.name] === null) {
        if (text) count(f.name, 'removed');
        continue;
      }
      const next = model.fields.find((g) => g.name === (renames[f.name] || f.name));
      if (next.type !== f.type && text && TEXTUAL.has(next.type) && itemValueError({ ...next, required: false }, text)) count(next.name, 'type');
      if (next.required && !f.required && !text) count(next.name, 'required');
    }
  }
  return { items: items.length, fields: [...counts].map(([key, n]) => ({ field: key.split('|')[0], change: key.split('|')[1], count: n })) };
}

/** createModelWrites({ drive, pages }) -> { saveModel, deleteModel } */
function createModelWrites({ drive, pages }) {
  // each item of the model with its rows named after the fields as they are now
  async function migrate(site, name, renames) {
    if (!Object.keys(renames).length) return;
    for (const item of itemsOf(site, name)) {
      const { blocks } = await pages.identified(item.fileId);
      const table = blocks.find((b) => b.type === name) || blocks.find((b) => b.type !== 'text');
      if (!table?.id) continue;
      const labels = {};
      table.rows.forEach((row, r) => {
        const old = slugify(String(row[0]?.text || ''));
        const key = Object.keys(renames).find((k) => slugify(k) === old);
        if (key) labels[r] = renames[key];
      });
      if (Object.keys(labels).length) await pages.relabel(item.fileId, table.id, labels);
    }
  }

  // the model's template showing the fields by their new names (a field removed: shown no more)
  async function rebind(site, templates, renames) {
    if (!Object.keys(renames).length) return;
    for (const name of new Set(templates)) {
      const template = site.context.templates[name];
      if (!template?.fileId) continue;
      const { structure = [] } = await drive.getSheet(template.fileId);
      const column = (structure[0] || []).map((h) => String(h).trim().toLowerCase()).indexOf('fields');
      if (column < 0) continue;
      const rows = structure.map((row, r) => (r === 0 || !row[column] ? row : row.map((cell, c) => (c === column ? bindingWith(cell, renames) : cell))));
      await drive.setSheetTabs(template.fileId, { structure: rows });
    }
  }

  // the template of each parent page here told it takes the model's items
  async function allowUnder(site, model) {
    const done = new Set();
    for (const channel of model.channels.filter((c) => c.site === null)) {
      for (const page of site.context.languages.pages.filter((p) => !p.item && bare(p.local) === channel.parent)) {
        const entry = site.siteMap.pageSettings[page.path];
        const tabs = entry ? await drive.getSheet(entry.fileId) : {};
        const { template } = templateFor(site.context, page, pageSettings(tabs, site.context.breakpoints).properties);
        if (done.has(template.name) || template.allowedModels.includes(model.name) || !template.fileId) continue;
        done.add(template.name);
        const own = await drive.getSheet(template.fileId);
        await drive.setSheetTabs(template.fileId, { template: withKeys(own.template, { allowed_models: [...template.allowedModels, model.name].join(', ') }) });
      }
    }
    return [...done];
  }

  /** saveModel(site, { name, created, model }) -> { name, allowed: [template names told to take it] } */
  /**
   * A new type's own template, from the site's page template, its fields shown (model-template.js)
   */
  async function createTemplate(site, templateName, model) {
    const base = site.context.templates.page || Object.values(site.context.templates)[0] || null;
    const tabs = base?.fileId ? await drive.getSheet(base.fileId) : {};
    const nodes = detailStructure(model, base?.structure || [], site.context.componentTypes);
    const { id } = await drive.createFile({ folder: site.siteMap.folders.conf, path: ['templates'], name: templateName, kind: 'sheet' });
    const label = [['key', 'value'], ['label', model.label || model.name]];
    await drive.setSheetTabs(id, { template: label, structure: structureRows(nodes), ...(tabs.layout ? { layout: tabs.layout } : {}) }, { replaceFirst: true });
  }

  /**
   * saveModel(site, { name, created, model, newTemplate }) -> { name, template, allowed }; newTemplate:
   * a new type gets a template of its own that shows its fields (its default presentation)
   */
  async function saveModel(site, { name: wanted, created = false, model: given = {}, newTemplate = false }) {
    const name = String(wanted || '').trim().toLowerCase();
    const before = site.context.models?.[name] && !name.includes(':') ? site.context.models[name] : null;
    if (created && before) throw refused('exists', { model: name });
    if (!created && !before) throw notFound(`model ${name}`);
    const own = created && newTemplate ? templateNameFor(name, site.context.templates) : null;
    const input = own ? { ...given, template: own } : given;
    // checked as if its template were there already: it is made once the type is known to be right
    const model = checked(own ? { ...site, context: { ...site.context, templates: { ...site.context.templates, [own]: { name: own, structure: [] } } } } : site, name, input);
    let fileId = before?.fileId;
    let tabs = {};
    if (fileId) tabs = await drive.getSheet(fileId);
    else fileId = (await drive.createFile({ folder: site.siteMap.folders.conf, path: ['models'], name, kind: 'sheet' })).id;
    const written = modelTabs(model, tabs);
    // what the build will read back: the same model
    const { warnings } = modelSheet(written, { name, componentTypes: site.context.componentTypes });
    if (warnings.length) throw refused(warnings[0].code, warnings[0]);
    if (own) await createTemplate(site, own, model);
    await drive.setSheetTabs(fileId, written, { replaceFirst: !before });
    if (before) {
      const renames = renamesOf(before, model);
      await migrate(site, name, renames);
      await rebind(site, [before.template, model.template], renames);
    }
    return { name, template: model.template, allowed: await allowUnder(site, model) };
  }

  /** deleteModel(site, { name }): the model's Sheet to the trash; refused while it has items */
  async function deleteModel(site, { name }) {
    const model = ownModel(site, name);
    const count = itemsOf(site, name).length;
    if (count) throw refused('model_has_items', { model: name, count });
    await drive.trashFile(model.fileId);
  }

  return { saveModel, deleteModel };
}

/** parsedModel(site, name, input) -> the model as the build reads it once saved (model-sheet.js) */
function parsedModel(site, name, input) {
  return modelSheet(modelTabs(checked(site, name, input)), { name, componentTypes: site.context.componentTypes }).model;
}

module.exports = { createModelWrites, modelImpact, modelTabs, renamesOf, bindingWith, parsedModel };
