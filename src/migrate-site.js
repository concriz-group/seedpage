'use strict';

/**
 * Converts a site made before the core model (tag v0-full) in place, through a
 * drive that writes (the person's sign-in): site.config becomes conf/site, template Docs
 * and layout Sheets become template Sheets, each page's metadata table becomes its
 * settings, regions become container markers, a nav list becomes a menu, and the
 * pages of the main language move into its folder on a site in several languages.
 * The old files are kept: site.config, layouts/ and drafts/ where they are, the
 * template Docs moved to conf/templates-v0/ (the new template Sheets take their names).
 */

const { MIME } = require('./drive-client');
const { slugify } = require('./doc-content');
const { records, keyValues } = require('./sheet-tabs');
const { nextStep, oldValues, regionsOf, templateRegions, keepRegionStep, hasBoundary, REMOVED } = require('./migrate-doc');
const { tableAt, fillRequests } = require('./doc-edits');
const { firstTab, parseDocBlocks } = require('./doc-blocks');
const { structureRows } = require('./sheet-edits');
const { canonicalizeTag } = require('./i18n');
const { COMPONENTS } = require('./components');

/** An old region's container name; a region named like a component (hero) gets `-area`, so markers stay apart. */
const containerOf = (region) => (COMPONENTS[region] ? `${region}-area` : region);

const MAX_STEPS = 200;
// errors of the migration command, explained by its CLI texts (cli.migrate.<code>)
const STUCK = 'migration_stuck';
const NOT_OLD = 'not_an_old_site';
const SETTINGS = { name: 'name', domain: 'domain', language: 'default_language', languages: 'other_languages', theme: 'theme', logo: 'logo', title_template: 'title_template' };
const PROPERTIES = { template: 'template', description: 'description', tags: 'tags', published: 'date', image: 'og_image', noindex: 'noindex', canonical: 'canonical' };
// a pasted image's address is the reader's and expires: og_image keeps only lasting ones (the page's image is in its Doc)
const lasting = (key, value) => key !== 'og_image' || !/^https:\/\/(docs\.google\.com\/docs-images-rt\/|[a-z0-9-]+\.googleusercontent\.com\/)/.test(value);
const BUILT_IN_LAYOUT = [['region', 'order', 'tag', 'width'], ['hero', '1', 'section', 'full'], ['main', '2', 'main', '']];

/** The old site's folders and files, read as v0 laid them out (conf/ and content/, or flat). */
async function readOld(drive, rootFolderId) {
  const list = (id) => drive.listFolder(id);
  const byName = (items) => Object.fromEntries(items.map((f) => [slugify(f.name), f]));
  const rootItems = await list(rootFolderId);
  const top = byName(rootItems);
  const confItems = top.conf ? await list(top.conf.id) : rootItems;
  const conf = byName(confItems);
  const content = top.content ? byName(await list(top.content.id)) : top;
  const tree = async (folder, prefix = '') => {
    if (!folder) return [];
    const out = [];
    for (const f of await list(folder.id)) {
      if (f.name.startsWith('_') || f.name.startsWith('~')) continue;
      const slug = slugify(f.name);
      if (f.mimeType === MIME.FOLDER) out.push(...(await tree(f, `${prefix}${slug}/`)));
      else out.push({ ...f, path: `${prefix}${slug}` });
    }
    return out;
  };
  return {
    rootFolderId,
    confId: top.conf?.id || rootFolderId,
    contentId: top.content?.id || rootFolderId,
    config: confItems.find((f) => f.mimeType === MIME.SHEET && /^site[.-]?config$/i.test(f.name)) || null,
    // a migration stopped half way left the old template Docs in templates-v0
    templates: [...(await tree(conf.templates)).filter((f) => f.mimeType === MIME.DOC), ...(await tree(conf['templates-v0'])).map((f) => ({ ...f, kept: true }))],
    layouts: await tree(conf.layouts),
    pages: (await tree(content.pages)).filter((f) => f.mimeType === MIME.DOC),
    fragments: (await tree(content.fragments)).filter((f) => f.mimeType === MIME.DOC),
    data: await tree(content.data),
    folders: { pages: content.pages || null, fragments: content.fragments || null, data: content.data || null },
  };
}

/** The new conf/site tabs from the old site.config. */
function settingsFrom(config) {
  const site = keyValues(config.site);
  const rows = Object.entries(SETTINGS).filter(([old]) => site[old]).map(([old, key]) => [key, site[old]]);
  const image = records(config.metadata || []).find((r) => r.path === '*')?.image;
  if (image) rows.push(['default_og_image', image]);
  const theme = (config.theme || []).slice(1).filter((r) => r[0] && r[1]).map((r) => [r[0], r[1]]);
  const options = config['theme-options'] ? keyValues(config['theme-options']) : {};
  return { tabs: { site: [['key', 'value'], ...rows], ...(theme.length ? { theme: [['token', 'value'], ...theme] } : {}) }, site, options };
}

/**
 * A template Sheet's tabs from an old template's metadata and its layout Sheet. locked: the
 * locked components each container shows first ({ container: [{ id, type, fragment, variants }] }).
 */
function templateFrom({ header, footer, layoutRows, headerVariants = [], locked = {} }) {
  const regions = records(layoutRows).filter((r) => r.region).sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
  const fragment = (value) => (value && slugify(value) !== 'none' ? slugify(value) : null);
  const nodes = [
    ...(fragment(header) ? [{ id: 'header', type: 'fragment', fragment: fragment(header), element: 'header', variants: headerVariants }] : []),
    ...regions.flatMap((r) => {
      const id = containerOf(slugify(r.region));
      return [{ id, type: 'container', editable: true, element: ['main', 'section', 'aside', 'nav', 'div', 'header', 'footer'].includes(r.tag) ? r.tag : 'div', variants: [] }, ...(locked[id] || []).map((n) => ({ ...n, parent: id }))];
    }),
    ...(fragment(footer) ? [{ id: 'footer', type: 'fragment', fragment: fragment(footer), element: 'footer', variants: [] }] : []),
  ];
  const spanOf = (value) => {
    const fraction = String(value || '').match(/^(\d+)\/(\d+)$/);
    if (fraction) return String(Math.max(1, Math.round((Number(fraction[1]) / Number(fraction[2])) * 12)));
    return /^\d+$/.test(String(value || '')) ? String(value) : '';
  };
  const layout = [['component_id', 'md', 'lg'], ...regions.map((r) => [containerOf(slugify(r.region)), spanOf(r['width-md'] || r.width), spanOf(r['width-lg'])]).filter((r) => r[1] || r[2])];
  return { template: [['key', 'value']], structure: structureRows(nodes), layout, regions: regions.map((r) => containerOf(slugify(r.region))) };
}

/** createMigration({ drive, log }) -> { migrate(rootFolderId) -> report } */
function createMigration({ drive, log = () => {} }) {
  const readDoc = async (fileId) => firstTab(await drive.getDoc(fileId));

  async function convertDoc(fileId, options) {
    for (let i = 0; i < MAX_STEPS; i += 1) {
      const doc = await readDoc(fileId);
      const step = nextStep(doc, options);
      if (!step) return;
      await drive.updateDoc(fileId, step.requests);
      if (step.fill) {
        const after = await readDoc(fileId);
        await drive.updateDoc(fileId, fillRequests(tableAt(after, step.fill.start), step.fill.rows));
      }
    }
    throw Object.assign(new Error(`too many steps for ${fileId}`), { code: STUCK });
  }

  async function find(folder, parts) {
    let id = folder;
    for (const name of parts) {
      id = (await drive.listFolder(id)).find((f) => f.name === name)?.id;
      if (!id) return null;
    }
    return id;
  }

  // a Sheet a stopped migration already made is written again
  async function sheet(folder, path, tabs) {
    const parts = path.split('/');
    const id = (await find(folder, parts)) || (await drive.createFile({ folder, path: parts.slice(0, -1), name: parts[parts.length - 1], kind: 'sheet' })).id;
    await drive.setSheetTabs(id, tabs, { replaceFirst: true });
    return id;
  }

  async function migrate(rootFolderId) {
    const old = await readOld(drive, rootFolderId);
    if (!old.config) throw Object.assign(new Error('no site.config: not a site made before the core model'), { code: NOT_OLD });
    const report = { templates: [], pages: [], fragments: [], moved: [], copied: [] };
    const config = await drive.getSheet(old.config.id);
    const { tabs, site, options } = settingsFrom(config);
    await sheet(old.confId, 'site', tabs);
    log('settings');

    const layouts = Object.fromEntries(await Promise.all(old.layouts.filter((f) => f.mimeType === MIME.SHEET).map(async (f) => [f.path, Object.values(await drive.getSheet(f.id))[0] || []])));
    const regionsOfTemplate = {};
    const templates = old.templates.filter((f) => f.mimeType === MIME.DOC && !f.path.includes('/'));
    const names = templates.map((f) => f.path);
    const templateDocs = Object.fromEntries(await Promise.all(old.templates.filter((f) => f.mimeType === MIME.DOC).map(async (f) => [f.path, { id: f.id, doc: await readDoc(f.id) }])));
    const metas = Object.fromEntries(names.map((name) => [name, oldValues(templateDocs[name].doc).templateMetadata]));
    for (const f of old.templates.filter((t) => !t.kept)) await drive.moveFile(f.id, { folder: old.confId, path: ['templates-v0', ...f.path.split('/').slice(0, -1)] });

    const main = canonicalizeTag(site.language || '') || 'en';
    const others = String(site.languages || '').split(/[,;\s]+/).map((t) => canonicalizeTag(t)).filter(Boolean);
    const folders = new Set(others.map((t) => t.toLowerCase()));
    const moveTo = (path) => (others.length && !folders.has(path.split('/')[0]) && !path.startsWith(`${main.toLowerCase()}/`) ? `${main.toLowerCase()}/${path}` : path);

    // a template region with content becomes a fragment in every language (its own template Doc, else the main one's)
    async function regionFragment(name, region) {
      const fragmentName = `${name}-${region}`;
      for (const language of others.length ? [main, ...others] : [null]) {
        const dir = language ? [language.toLowerCase()] : [];
        const own = language && templateDocs[`${language.toLowerCase()}/${name}`];
        const source = own && templateRegions(own.doc).some((r) => r.name === region) ? own : templateDocs[name];
        const slice = templateRegions(source.doc).find((r) => r.name === region).slice;
        const { id } = await drive.copyFile(source.id, old.folders.fragments?.id || old.contentId, [...(old.folders.fragments ? [] : ['fragments']), ...dir], fragmentName);
        for (let i = 0, step; i < MAX_STEPS && (step = keepRegionStep(await readDoc(id), slice)); i += 1) await drive.updateDoc(id, step.requests);
        await convertDoc(id, {});
        report.fragments.push([...dir, fragmentName].join('/'));
      }
      return { id: fragmentName, type: 'fragment', fragment: fragmentName };
    }

    // the container where each template showed the page's author (page-author)
    const authorIn = {};
    // and the one where it showed the page's image (page-image)
    const imageIn = {};
    for (const name of names.includes('page') ? names : [...names, 'page']) {
      const meta = metas[name] || {};
      const layoutName = slugify(meta.layout || site.default_layout || 'single-column');
      const locked = {};
      for (const r of templateDocs[name] ? templateRegions(templateDocs[name].doc) : []) {
        // a profile with only page data (share) before it in its region came right after the page's own content
        if (r.components.some((c) => c.name === 'page-image')) imageIn[name] = containerOf(r.name);
        const author = r.components.findIndex((c) => c.name === 'page-author');
        if (author >= 0) authorIn[name] = r.components.slice(0, author).every((c) => c.bare) ? 'main' : containerOf(r.name);
        const shown = r.pageData ? r.pageData.filter((c) => !REMOVED.has(c.name)).map((c) => ({ id: `${name}-${c.name}`, type: c.name, variants: c.variants })) : [await regionFragment(name, r.name)];
        if (shown.length) locked[containerOf(r.name)] = shown;
      }
      const headerVariants = options.header ? [slugify(options.header)] : [];
      const made = templateFrom({ header: meta.header ?? site.header, footer: meta.footer ?? site.footer, layoutRows: layouts[layoutName] || BUILT_IN_LAYOUT, headerVariants, locked });
      regionsOfTemplate[name] = made.regions;
      await sheet(old.confId, `templates/${name}`, { template: [['key', 'value'], ['label', name.charAt(0).toUpperCase() + name.slice(1)]], structure: made.structure, ...(made.layout.length > 1 ? { layout: made.layout } : {}) });
      report.templates.push(name);
    }
    log('templates');

    const header = slugify(site.header || '');
    const idAt = {};
    for (const fragment of old.fragments) {
      // v0 showed the site's logo, or its name, first in the header
      await convertDoc(fragment.id, { logo: fragment.path.split('/').pop() === header });
      const path = moveTo(fragment.path);
      if (path !== fragment.path) {
        await drive.moveFile(fragment.id, { folder: old.folders.fragments.id, path: path.split('/').slice(0, -1) });
        report.moved.push(`fragments/${fragment.path}`);
      }
      idAt[path] = fragment.id;
      if (!report.fragments.includes(path)) report.fragments.push(path);
    }
    // a fragment of the main language was shared by the others: each gets its own copy now
    const mainDir = `${main.toLowerCase()}/`;
    for (const [path, id] of Object.entries(idAt).filter(([p]) => others.length && p.startsWith(mainDir))) {
      for (const other of others) {
        const target = `${other.toLowerCase()}/${path.slice(mainDir.length)}`;
        if (idAt[target]) continue;
        idAt[target] = (await drive.copyFile(id, old.folders.fragments.id, target.split('/').slice(0, -1))).id;
        report.copied.push(target);
      }
    }
    for (const file of old.data) {
      const path = moveTo(file.path);
      if (path !== file.path) await drive.moveFile(file.id, { folder: old.folders.data.id, path: path.split('/').slice(0, -1) });
    }
    log('fragments');


    for (const page of old.pages) {
      const doc = await readDoc(page.id);
      const { metadata } = oldValues(doc);
      const path = moveTo(page.path);
      // the settings go first: a migration that stops after the metadata table went still has them
      const kept = Object.keys(metadata).length ? null : await find(old.contentId, ['page-settings', ...path.split('/')]);
      const keptRows = kept ? ((await drive.getSheet(kept)).properties || []).slice(1).filter(([key, value]) => key && key !== 'doc_id' && lasting(key, value)) : null;
      const template = slugify((keptRows ? keyValues([['key', 'value'], ...keptRows]).template : metadata.template) || site.default_template || '') || null;
      // the template the page had, also when it came from the old default_template
      const properties = keptRows || [...(template ? [['template', template]] : []), ...Object.entries(PROPERTIES).filter(([key]) => key !== 'template' && metadata[key]).map(([key, to]) => [to, metadata[key]]).filter(([key, value]) => lasting(key, value))];
      if (!keptRows) for (const [key, value] of Object.entries(metadata)) if (key.startsWith('meta-') && value) properties.push([key, value]);
      await sheet(old.contentId, `page-settings/${path}`, { properties: [['key', 'value'], ...properties, ['doc_id', page.id]], layout: [['component_type', 'component_id']] });
      // a Doc an earlier run converted has its markers and no old region boundary left
      const converted = !hasBoundary(doc) && parseDocBlocks(doc).blocks.some((b) => b.single && (regionsOfTemplate[template] || regionsOfTemplate.page).includes(b.type));
      const regions = converted ? null : regionsOf(doc).map((r) => r && containerOf(r));
      // the page's author was shown by its template; now the person's fragment, in the page's language, is in the page
      const dir = path.includes('/') && others.length ? `${path.split('/')[0]}/` : '';
      const person = metadata.author && authorIn[template] ? idAt[`${dir}${slugify(metadata.author)}`] : null;
      const fragment = person ? { container: authorIn[template], fileId: person, text: metadata.author } : null;
      await convertDoc(page.id, { regions, containers: regionsOfTemplate[template] || regionsOfTemplate.page, title: metadata.title || '', fragment, image: imageIn[template] || null });
      if (path !== page.path) {
        const dirs = path.split('/').slice(0, -1);
        await drive.moveFile(page.id, { folder: old.folders.pages.id, path: dirs });
        report.moved.push(page.path);
      }
      report.pages.push(path);
    }
    log('pages');

    return report;
  }

  return { migrate };
}

module.exports = { createMigration, settingsFrom, templateFrom };
