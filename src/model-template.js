'use strict';

/**
 * The template a new content type gets (specs/043-ready-types), as a WEM content type has its
 * default presentation and AEM's content fragment component shows every element: the site's
 * page template (header, footer, its containers) with, at the start of its first editable
 * container, locked components showing the type's fields. What the editor adds to an item's
 * page goes after them. The template is the site's afterwards, changed in the template editor.
 *
 *   breadcrumb            the page's place
 *   title (1)             title=<title field>
 *   image                 image=<image field>
 *   text                  text=<description field>
 *   facts                 items=<every short field>
 *   text                  text=<each formatted text field but the description>
 */

const SHORT = new Set(['text', 'date', 'datetime', 'number', 'boolean', 'option', 'tags', 'link', 'item']);

/** templateNameFor(name, templates) -> a template name not taken: the type's, else <name>-page, <name>-page-2... */
function templateNameFor(name, templates = {}) {
  if (!templates[name]) return name;
  let candidate = `${name}-page`;
  for (let n = 2; templates[candidate]; n += 1) candidate = `${name}-page-${n}`;
  return candidate;
}

/**
 * detailStructure(model, base, componentTypes) -> template nodes: base's (its structure) with the
 * type's fields shown first in its first editable container (at the top when it has none)
 */
function detailStructure(model, base = [], componentTypes = []) {
  const taken = new Set(base.map((n) => n.id));
  const idFor = (wanted) => {
    let id = wanted;
    for (let n = 2; taken.has(id); n += 1) id = `${wanted}-${n}`;
    taken.add(id);
    return id;
  };
  const has = (type) => type === 'text' || componentTypes.includes(type);
  const into = base.find((n) => n.editable) || null;
  const parent = into ? into.id : null;
  const node = (wanted, type, fields, variants = []) => ({ id: idFor(wanted), type, parent, editable: false, policy: null, element: null, fragment: null, variants, ...(fields ? { fields } : {}) });
  const { title, description, image } = model.roles || {};
  const fieldOf = (name) => model.fields.find((f) => f.name === name);
  const shown = [];
  if (has('breadcrumb') && !base.some((n) => n.type === 'breadcrumb')) shown.push(node('trail', 'breadcrumb'));
  if (title && has('title')) shown.push(node('heading', 'title', `title=${title}`, ['1']));
  if (image && fieldOf(image)?.type === 'image' && has('image')) shown.push(node('photo', 'image', `image=${image}`));
  if (description && fieldOf(description) && fieldOf(description).type !== 'image') shown.push(node('intro', 'text', `text=${description}`));
  const facts = model.fields.filter((f) => SHORT.has(f.type) && ![title, description].includes(f.name)).map((f) => f.name);
  if (facts.length && has('facts')) shown.push(node('facts', 'facts', `items=${facts.join(',')}`));
  model.fields.filter((f) => f.type === 'richtext' && f.name !== description).forEach((f) => shown.push(node(`about-${f.name}`, 'text', `text=${f.name}`)));
  if (!into) return [...shown, ...base];
  const at = base.indexOf(into) + 1;
  return [...base.slice(0, at), ...shown, ...base.slice(at)];
}

module.exports = { detailStructure, templateNameFor };
