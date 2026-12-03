'use strict';

/**
 * The tools SeedPage offers AI agents (MCP): a table over the console's own operations
 * (author-routes.js `operations`), so an agent is held to the same rules as the author.
 * Components travel as fields (mcp-components.js); descriptions come from the catalogs.
 */

const { componentForAgent, rowsFromAgent, textToParagraphs } = require('./mcp-components');
const { isSignedOut } = require('./google-errors');
const { itemForAgent, itemValuesFromAgent } = require('./mcp-items');

const refused = (code, message) => Object.assign(new Error(message), { code });
const COLUMNS = 12;

const READ = { readOnlyHint: true };
const WRITE = { readOnlyHint: false, destructiveHint: false };
const DELETE = { readOnlyHint: false, destructiveHint: true };

const str = (description) => ({ type: 'string', description });
const SITE = { site: str('The site\'s name, from list_sites') };
const ADDRESS = { address: str('A page address, e.g. /en/about/, or fragment:<key> for a fragment') };
const CONTENT = {
  fields: { type: 'object', description: 'Field values by name. Text: lines, with "# " headings, "- " bullets, and inside a line **bold**, *italic* and [text](url). Link: { text, href } or a page address. Image: { asset: "<asset path>" }.' },
  items: { type: 'array', items: { type: 'object' }, description: 'The repeated items of a list component, each an object of its item fields' },
  options: { type: 'object', description: 'Option values by name' },
};
const VARIANTS = { variants: { type: 'array', items: { type: 'string' }, description: 'Variant names of the component, from get_site; an empty list for none' } };
const VALUES = { type: 'object', description: 'Field values by name. Text, date (YYYY-MM-DD), datetime (YYYY-MM-DDTHH:MM), number, yes/no, choice: text. Tags: a list. Rich text: lines, with "# " headings, "- " bullets, and inside a line **bold**, *italic* and [text](url). Link: { text, href } or an address. Picture: { asset: "<asset path>" }. A field left out keeps its value.' };
const schema = (properties, required) => ({ type: 'object', properties, required });

// a block of a page, found among its containers and the containers inside them
function findBlock(containers, id) {
  const look = (list) => {
    for (const block of list) {
      if (block.id === id) return block;
      const inside = block.children && look(block.children);
      if (inside) return inside;
    }
    return null;
  };
  return look(Object.values(containers).flat());
}

/** errorText(t, err) -> what an agent is told when a tool fails: the refusal in words and its code, or the failure */
function errorText(t, err) {
  if (isSignedOut(err)) return t('mcp.error.signed_out');
  const key = `mcp.error.${err.code}`;
  const known = err.code && t(key) !== key;
  // a refused value names its field and what it is not (a date, a number...)
  const detail = err.field ? `${err.code}: ${err.field}${err.error && err.error !== 'required' ? ` (${err.error})` : ''}` : `${err.code}: ${err.message}`;
  return known ? `${t(key)} (${detail})` : `${t('mcp.error.failed')} ${err.message}`;
}

/**
 * createMcpTools({ sites, operations, t }) -> [{ name, description, inputSchema, annotations, run(args) }]
 *   sites() -> [{ name, title, ... }] SeedPage's sites; operations: { read(site, name, query), write(site, name, body) }
 */
function createMcpTools({ sites, operations: ops, t }) {
  const siteOf = (name) => {
    const site = sites().find((s) => s.name === name);
    if (!site) throw refused('unknown_site', `site ${name}`);
    return site;
  };
  const catalogOf = async (site) => (await ops.read(site, 'site')).components;
  const entryOf = (components, type) => components.find((c) => c.name === type) || null;

  async function outline(site) {
    const info = await ops.read(site, 'site');
    const all = info.components.map((c) => c.name);
    const templates = await Promise.all(
      info.templates.map(async (tpl) => {
        const { structure } = await ops.read(site, 'template', { name: tpl.name });
        const containers = tpl.editable.map((name) => {
          const policy = structure.find((n) => n.id === name)?.policy;
          return { name, allowed: (policy && info.policies[policy]) || all };
        });
        return { name: tpl.name, label: tpl.label, containers };
      })
    );
    return {
      name: info.name,
      storage: info.storage,
      languages: info.languages,
      breakpoints: info.breakpoints.map((b) => b.name),
      pages: info.pages.map((p) => ({ address: p.address, title: p.title, template: p.template, language: p.language })),
      untranslated: info.untranslated,
      missing: info.missing.map((m) => ({ address: m.address, language: m.language })),
      templates,
      components: info.components.map((c) => ({ name: c.name, form: c.form || null, variants: c.variants, fields: c.fields.map((f) => ({ name: f.name, kind: f.kind, ...(f.required ? { required: true } : {}) })) })),
      fragments: info.fragments,
      settings: info.settings ? info.settings.values : {},
      policies: info.policies,
      tags: (info.tags || []).map((tag) => ({ key: tag.key, title: tag.title })),
      assets: info.assets.filter((a) => a.image).map((a) => a.path),
      models: (info.models || []).map((m) => ({ name: m.name, label: m.label, fields: m.fields.map((f) => ({ name: f.name, type: f.type, label: f.label, ...(f.required ? { required: true } : {}), ...(f.translated ? { translated: true } : {}), ...((f.options || []).length ? { options: f.options } : {}) })), parents: m.channels.filter((c) => !c.site).map((c) => `/${c.parent}/`.replace(/\/+/g, '/')) })),
      items: (info.items || []).map((i) => ({ id: i.id, key: i.key, title: i.title, model: i.model, folder: i.folder, language: i.language, address: i.address })),
    };
  }

  async function rawPage(site, address) {
    const page = await ops.read(site, 'page', { address });
    if (!page.unnamed) return page;
    // components get their names first, as the editor does when it opens a page
    await ops.write(site, 'identify', { address });
    return ops.read(site, 'page', { address });
  }

  async function page(site, address) {
    const [raw, components] = await Promise.all([rawPage(site, address), catalogOf(site)]);
    const convert = (block) => (block.type === 'container' && block.children ? { id: block.id, type: 'container', variants: block.variants || [], children: block.children.map(convert) } : componentForAgent(block, entryOf(components, block.type)));
    return {
      address: raw.page.address,
      title: raw.title,
      language: raw.page.language,
      template: raw.template.name,
      properties: raw.properties,
      layout: raw.layout,
      containers: Object.fromEntries(Object.entries(raw.containers).map(([name, list]) => [name, list.map(convert)])),
      warnings: raw.warnings.map((w) => w.code),
    };
  }

  async function assetsOf(site) {
    const info = await ops.read(site, 'site');
    return (path) => info.assets.find((a) => a.path === path) || null;
  }

  async function writeContent(site, address, id, args, block, components) {
    const entry = entryOf(components, block.type);
    if (!entry) throw refused('unknown_component', block.type);
    const rows = rowsFromAgent(args, entry, block, { assetOf: await assetsOf(site) });
    await ops.write(site, 'update', { address, id, rows, type: block.type, variants: args.variants || block.variants || [] });
  }

  // a site's content type, by name, as the site lists it
  const modelOf = (info, name) => {
    const entry = (info.models || []).find((m) => m.name === name);
    if (!entry) throw refused('not_found', `model ${name}`);
    return entry;
  };
  const itemOf = (info, id) => {
    const item = (info.items || []).find((i) => i.id === id);
    if (!item) throw refused('not_found', `item ${id}`);
    return item;
  };
  const assetFinder = (info) => (path) => info.assets.find((a) => a.image && a.path === path) || null;

  async function item(site, id) {
    const info = await ops.read(site, 'site');
    const listed = itemOf(info, id);
    const read = await ops.read(site, 'item', { id });
    return itemForAgent(read, modelOf(info, listed.model), { language: listed.language, title: listed.title, assets: info.assets });
  }

  const tool = (name, annotations, properties, required, run) => ({ name, description: t(`mcp.tool.${name}`), inputSchema: schema(properties, required), annotations, run });
  const onSite = (name, annotations, properties, required, run) =>
    tool(name, annotations, { ...SITE, ...properties }, ['site', ...required], async (args) => run(siteOf(args.site), args));

  return [
    tool('list_sites', READ, {}, [], async () => sites().map((s) => ({ name: s.name, title: s.title || s.name }))),
    onSite('get_site', READ, {}, [], (site) => outline(site)),
    onSite('get_page', READ, ADDRESS, ['address'], (site, a) => page(site, a.address)),
    onSite('create_page', WRITE, { parent: str('The address of the page it goes under'), name: str('Its name, which makes its address'), template: str('A template name from get_site'), title: str('Its title (Heading 1)') }, ['parent', 'name', 'template'], (site, a) =>
      ops.write(site, 'pages', { parent: a.parent, name: a.name, template: a.template, title: a.title })
    ),
    onSite('translate_page', WRITE, { ...ADDRESS, language: str('The language tag to make it in, e.g. es') }, ['address', 'language'], (site, a) => ops.write(site, 'page-translate', { address: a.address, language: a.language })),
    onSite('insert_component', WRITE, { ...ADDRESS, container: str('A container of the page'), index: { type: 'integer', description: 'Its position in the container, 0 first (default)' }, type: str('A component name from get_site'), ...VARIANTS, ...CONTENT }, ['address', 'container', 'type'], async (site, a) => {
      const { id } = await ops.write(site, 'insert', { address: a.address, container: a.container, index: a.index || 0, type: a.type, variants: a.variants || [] });
      if (a.fields || a.items || a.options) {
        const components = await catalogOf(site);
        const entry = entryOf(components, a.type);
        const rows = rowsFromAgent(a, entry, null, { assetOf: await assetsOf(site) });
        await ops.write(site, 'update', { address: a.address, id, rows, type: a.type, variants: a.variants || [] });
      }
      return { id };
    }),
    onSite('update_component', WRITE, { ...ADDRESS, id: str('The component\'s id, from get_page'), ...VARIANTS, ...CONTENT }, ['address', 'id'], async (site, a) => {
      const [raw, components] = await Promise.all([rawPage(site, a.address), catalogOf(site)]);
      const block = findBlock(raw.containers, a.id);
      if (!block) throw refused('not_found', `component ${a.id}`);
      if (block.type === 'text' && block.html !== undefined) throw refused('not_a_component', `text ${a.id}`);
      await writeContent(site, a.address, a.id, a, block, components);
      return {};
    }),
    // text between components: written whole, a line per paragraph ("# " a heading, "- " a bullet)
    onSite('update_text', WRITE, { ...ADDRESS, id: str('The text\'s id, from get_page'), text: str('The whole text: a line per paragraph; "# ", "## " headings, "- " bullets, and inside a line **bold**, *italic* and [text](url)') }, ['address', 'id', 'text'], async (site, a) => {
      await ops.write(site, 'text', { address: a.address, id: a.id, paragraphs: textToParagraphs(a.text) });
      return {};
    }),
    onSite('move_component', WRITE, { ...ADDRESS, id: str('The component\'s id'), container: str('The container it goes into'), index: { type: 'integer', description: 'Its position in that container, 0 first (default)' } }, ['address', 'id', 'container'], (site, a) =>
      ops.write(site, 'move', { address: a.address, id: a.id, container: a.container, index: a.index || 0 })
    ),
    onSite('set_layout', WRITE, { ...ADDRESS, id: str('The component\'s id'), spans: { type: 'object', description: 'Columns (1-12) per screen size, by breakpoint name from get_site, e.g. { "md": 6 }' } }, ['address', 'id', 'spans'], async (site, a) => {
      const names = (await ops.read(site, 'site')).breakpoints.map((b) => b.name);
      for (const [bp, span] of Object.entries(a.spans || {})) {
        if (!names.includes(bp) || !Number.isInteger(span) || span < 1 || span > COLUMNS) throw refused('invalid_span', `${bp}: ${span}`);
      }
      return ops.write(site, 'layout', { address: a.address, id: a.id, spans: a.spans });
    }),
    onSite('set_properties', WRITE, { ...ADDRESS, values: { type: 'object', description: 'Property values by key (title, description, tags, template, ...); an empty value removes the key' } }, ['address', 'values'], (site, a) => ops.write(site, 'properties', { address: a.address, values: a.values })),
    onSite('get_template', READ, { name: str('A template name from get_site') }, ['name'], (site, a) => ops.read(site, 'template', { name: a.name })),
    onSite('move_page', WRITE, { ...ADDRESS, parent: str('The address of the page it goes under'), name: str('Its new name, which makes its address') }, ['address', 'parent', 'name'], (site, a) => ops.write(site, 'page-move', { address: a.address, parent: a.parent, name: a.name })),
    onSite('set_site_settings', WRITE, { values: { type: 'object', description: 'Site settings by key (name, domain, default_language, other_languages, theme, logo, title_template, default_og_image, container_mode, home_page); an empty value goes back to the default' } }, ['values'], (site, a) => ops.write(site, 'site-settings', { values: a.values })),
    onSite('save_tag', WRITE, { key: str('The tag\'s slug, e.g. hiking or region/peru'), title: str('Its title'), titles: { type: 'object', description: 'Its title per language tag, e.g. { "pt-BR": "Trilhas" }' }, created: { type: 'boolean', description: 'true for a new tag: refused when it exists' } }, ['key'], (site, a) => ops.write(site, 'tag', { tag: { key: a.key, title: a.title, titles: a.titles || {} }, created: Boolean(a.created) })),
    onSite('save_policy', WRITE, { name: str('The policy\'s name; one with this name is replaced'), allowed: { type: 'array', items: { type: 'string' }, description: 'The component names a container with this policy takes' } }, ['name', 'allowed'], (site, a) => ops.write(site, 'policy', { name: a.name, allowed: a.allowed })),
    onSite('create_fragment', WRITE, { folder: str('A folder of fragments, empty for the top'), name: str('Its name, which makes its key') }, ['name'], (site, a) => ops.write(site, 'fragments', { folder: a.folder || '', name: a.name })),
    onSite('set_template_container', WRITE, { name: str('A template name from get_site'), container: str('One of its editable containers'), policy: str('A policy name from get_site (the components it allows); empty: any component'), ...VARIANTS }, ['name', 'container'], async (site, a) => {
      const { structure } = await ops.read(site, 'template', { name: a.name });
      const node = structure.find((n) => n.id === a.container && n.editable);
      if (!node) throw refused('not_found', `container ${a.container}`);
      const { policies } = await ops.read(site, 'site');
      if (a.policy && !policies[a.policy]) throw refused('unknown_policy', a.policy);
      const nodes = structure.map((n) => (n === node ? { ...n, ...(a.policy !== undefined ? { policy: a.policy || null } : {}), ...(a.variants ? { variants: a.variants } : {}) } : n));
      return ops.write(site, 'template-structure', { name: a.name, nodes });
    }),
    onSite('set_template_layout', WRITE, { name: str('A template name'), id: str('A component of its structure'), spans: { type: 'object', description: 'Columns (1-12) per breakpoint name' } }, ['name', 'id', 'spans'], (site, a) => ops.write(site, 'template-layout', { name: a.name, id: a.id, spans: a.spans })),
    onSite('get_item', READ, { id: str('An item\'s id, from get_site') }, ['id'], (site, a) => item(site, a.id)),
    onSite('create_item', WRITE, { model: str('A content type name from get_site'), name: str('Its name, which makes its address'), folder: str('A group folder of the type, e.g. 2027, empty for the top'), language: str('The language tag it is written in (sites with several languages); the main one by default'), values: VALUES }, ['model', 'name'], async (site, a) => {
      const info = await ops.read(site, 'site');
      const values = itemValuesFromAgent(a.values, modelOf(info, a.model), { assetOf: assetFinder(info) });
      return ops.write(site, 'items', { model: a.model, name: a.name, folder: a.folder || '', language: a.language || null, values });
    }),
    onSite('update_item', WRITE, { id: str('An item\'s id, from get_site'), values: VALUES }, ['id', 'values'], async (site, a) => {
      const info = await ops.read(site, 'site');
      const values = itemValuesFromAgent(a.values, modelOf(info, itemOf(info, a.id).model), { assetOf: assetFinder(info) });
      await ops.write(site, 'item', { id: a.id, values });
      return {};
    }),
    onSite('translate_item', WRITE, { id: str('An item\'s id'), language: str('The language tag to make it in, e.g. pt-BR') }, ['id', 'language'], (site, a) => ops.write(site, 'item-translate', { id: a.id, language: a.language })),
    onSite('move_item', WRITE, { id: str('An item\'s id'), folder: str('The group folder it goes to, empty for the top') }, ['id', 'folder'], async (site, a) => {
      await ops.write(site, 'item-move', { id: a.id, folder: a.folder || '' });
      return {};
    }),
    onSite('remove_component', DELETE, { ...ADDRESS, id: str('The component\'s id') }, ['address', 'id'], (site, a) => ops.write(site, 'remove', { address: a.address, id: a.id })),
    onSite('delete_page', DELETE, ADDRESS, ['address'], (site, a) => ops.write(site, 'page-delete', { address: a.address })),
    onSite('delete_item', DELETE, { id: str('An item\'s id') }, ['id'], async (site, a) => {
      await ops.write(site, 'item-delete', { id: a.id });
      return {};
    }),
    onSite('delete_tag', DELETE, { key: str('The tag\'s slug; the tags under it go too') }, ['key'], (site, a) => ops.write(site, 'tag-delete', { key: a.key })),
  ];
}

module.exports = { createMcpTools, errorText };
