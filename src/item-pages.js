'use strict';

/**
 * The detail pages of a site's items (specs/037-content-types): each item of a model with
 * a channel on this site becomes one more page of the site, a child of the channel's
 * parent page. Nothing of it is stored: its address, breadcrumb and place in menus come
 * from the parent, its layout from the model's template, its content from the item.
 *
 * The model and the item's language come from where the item is: `items/<model>/…`, or
 * `items/<language>/<model>/…` on a site with languages; the folders below the model are
 * the editor's groups (`2027`, `festival/jazz`), never part of the address.
 */

/** Where an item is: its language folder (with languages), model and group folder. */
function placeOf(path, multilingual) {
  const parts = path.split('/');
  const language = multilingual ? parts.shift() : null;
  const model = parts.shift();
  parts.pop();
  return { language, model, folder: parts.join('/') };
}

/**
 * itemPages({ items, models, templates, pages, languages, multilingual, templateOf, site }) -> { pages, warnings }
 * items: siteMap.items; models: { name: model }; pages: the site's pages placed in their
 * languages; languages: [{ tag, folder, prefix }]; templateOf(page): the template a page uses;
 * site: this site's name in other sites' channels (null: only its own channels); source: the
 * other site the items are from (only its channels naming `site` count; the model is `source:name`).
 * A detail page: { fileId, path, address, slug, language, local, modifiedTime, md5, item: { model, folder } }.
 */
function itemPages({ items = [], models = {}, templates = {}, pages = [], languages = [], multilingual = false, templateOf = () => null, site = null, source = null }) {
  const warnings = [];
  const said = new Set();
  const warnOnce = (w) => {
    const key = JSON.stringify(w);
    if (!said.has(key)) warnings.push(w);
    said.add(key);
  };
  const byFolder = new Map(languages.map((l) => [l.folder, l]));
  const byAddress = new Map(pages.map((p) => [p.address, p]));
  const taken = new Map();
  const out = [];
  for (const item of items) {
    const place = placeOf(item.path, multilingual);
    const language = multilingual ? byFolder.get(place.language) : languages[0];
    const model = models[place.model];
    if (!language || !place.model || (multilingual && !place.language)) {
      warnOnce({ code: 'item_outside_language', path: item.path });
      continue;
    }
    if (!model) {
      warnOnce({ code: 'unknown_item_model', model: place.model, path: item.path });
      continue;
    }
    // another site's items come only by the channels naming this one
    const channel = model.channels.find((c) => (source ? c.site === site : c.site === null || c.site === site));
    if (!channel) continue;
    if (!model.template || !templates[model.template]) {
      warnOnce({ code: 'unknown_model_template', model: model.name, template: model.template });
      continue;
    }
    const parentAddress = `${language.prefix}${channel.parent ? `${channel.parent}/` : ''}`;
    const parent = byAddress.get(parentAddress);
    if (!parent) {
      warnOnce({ code: 'channel_without_parent', model: model.name, parent: parentAddress });
      continue;
    }
    if (!(templateOf(parent)?.allowedModels || []).includes(model.name)) {
      warnOnce({ code: 'model_not_allowed', model: model.name, parent: parentAddress });
      continue;
    }
    const address = `${parentAddress}${item.slug}/`;
    if (byAddress.has(address)) {
      warnings.push({ code: 'item_slug_taken', path: item.path, address });
      continue;
    }
    if (taken.has(address)) {
      warnings.push({ code: 'duplicate_item_slug', path: item.path, address, first: taken.get(address) });
      continue;
    }
    taken.set(address, item.path);
    out.push({
      fileId: item.fileId,
      path: `items/${item.path}`,
      address,
      slug: item.slug,
      language: language.tag,
      local: `/${address.slice(language.prefix.length)}`,
      modifiedTime: item.modifiedTime,
      md5: item.md5 || null,
      item: { model: source ? `${source}:${model.name}` : model.name, folder: place.folder, ...(source ? { source } : {}) },
    });
  }
  return { pages: out, warnings };
}

module.exports = { itemPages, placeOf };
