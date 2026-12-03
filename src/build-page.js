'use strict';

/**
 * One page of a build, from its parsed Doc and settings to the tree the
 * renderer walks: template, containers, layout, fragments, then the component
 * steps that need the rest of the site (menus, lists, collections, links).
 */

const { resolveTag } = require('./tags');
const { splitContainers, fragmentNodes } = require('./containers');
const { composePage, composeFragment } = require('./compose');
const { editableContainers } = require('./template-sheet');
const { targetTemplate } = require('./fragment-target');
const { resolveFragments } = require('./fragments');
const { mapNodes, mapNodesAsync } = require('./nodes');
const { assetImageFields } = require('./asset-names');
const { COMPONENTS } = require('./components');
const { resolveLinks } = require('./resolve');
const { sourcesOf, applySources } = require('./data-sources');
const { bindItem, itemReferences, sampleItem } = require('./item-binding');
const {
  prepareTree,
  applyDerived,
  resolveTeasers,
  resolveListPages,
  resolveBreadcrumb,
  resolveToc,
  resolveLanguageSwitcher,
  resolveNav,
  resolveSiteLogo,
} = require('./resolve-components');

const SUMMARY_BLOCKS = new Set(['pager', 'list-pages', 'teaser', 'carousel', 'breadcrumb', 'nav']);

function usesSummaries(tree) {
  let found = false;
  const walk = (blocks) => blocks.forEach((b) => {
    if (SUMMARY_BLOCKS.has(b.type)) found = true;
    if (b.resolved?.blocks) walk(b.resolved.blocks);
  });
  walk(tree.regions[0].blocks);
  return found;
}

/**
 * Pages whose summary a menu or a list shows. A menu shows only titles, so it
 * depends on `t:<id>` (title and visibility); a list on the whole summary.
 */
function shownPages(tree, pageIdAt) {
  const ids = [];
  const items = (list) => list.forEach((item) => {
    const id = pageIdAt.get(item.href);
    if (id) ids.push(`t:${id}`);
    items(item.children || []);
  });
  const walk = (blocks) => blocks.forEach((b) => {
    if (b.type === 'nav') items(b.items || []);
    if (b.type === 'list-pages') for (const row of b.rows || []) ids.push(row[0]?.fileId);
    if (b.resolved?.blocks) walk(b.resolved.blocks);
  });
  walk(tree.regions[0].blocks);
  return ids.filter(Boolean);
}

/**
 * Fills `profiles` blocks with the `profile` of each person fragment they link
 * to, in the page's language. -> { tree, deps }
 */
async function resolveProfiles(tree, load) {
  const warnings = [...(tree.warnings || [])];
  const deps = [];
  const fill = async (block) => {
    if (block.type !== 'profiles') return block;
    const found = [];
    for (const row of block.rows || []) {
      const cell = row.find((c) => c?.kind === 'link');
      const loaded = cell?.fileId ? await load({ name: null, ref: cell.fileId }) : null;
      const profile = loaded?.nodes.find((n) => n.type === 'profile');
      if (loaded) deps.push(loaded.fileId);
      if (profile) found.push(profile);
      else warnings.push({ code: 'not_a_profile', fileId: cell?.fileId || cell?.href || null });
    }
    return { ...block, resolved: { blocks: found } };
  };
  const regions = [{ ...tree.regions[0], blocks: await mapNodesAsync(tree.regions[0].blocks, fill) }];
  return { tree: { ...tree, regions, warnings }, deps };
}

/** Image fields that link to an asset of the site, or name one, show it. */
function withAssetImages(tree, assets) {
  const fill = (b) => (b.rows && COMPONENTS[b.type] ? { ...b, rows: assetImageFields(b.rows, COMPONENTS[b.type].editor?.fields || [], assets, COMPONENTS[b.type].editor?.form) } : b);
  return { ...tree, regions: [{ ...tree.regions[0], blocks: mapNodes(tree.regions[0].blocks, fill) }] };
}

/** A component's editor (its fields and form), a derived component's from its base. */
const editorOf = (type, components = {}) => COMPONENTS[type]?.editor || COMPONENTS[components[type]?.extends]?.editor || null;

/** The composed nodes of a fragment Doc, with its own layout. */
function fragmentTree({ parsed, layout, context }) {
  const split = fragmentNodes(parsed.blocks, { mode: context.settings.containerMode, componentTypes: context.componentTypes });
  const composed = composeFragment({ nodes: split.nodes, layout, componentTypes: context.componentTypes, variantsOf: context.variantsOf });
  return { nodes: composed.nodes, warnings: [...parsed.warnings.filter((w) => w.code !== 'missing_title'), ...split.warnings, ...composed.warnings] };
}

/**
 * buildPage({ page, parsed, settings, context, site }) -> { tree, template, deps, warnings }
 * site: { loadFragment(ref, tag), loadCollection(name), loadSummaries(), summaryList(tag),
 *         byIdFor(tag), addressOf(link, tag), assets, logo, t }
 */
async function buildPage({ page, parsed, settings, context, site }) {
  const warnings = [...parsed.warnings, ...settings.warnings];
  const { template, warnings: templateWarnings } = targetTemplate(context, page, settings.properties);
  warnings.push(...templateWarnings);
  const split = splitContainers(parsed.blocks, { editable: editableContainers(template), mode: context.settings.containerMode, componentTypes: context.componentTypes, root: template.root });
  const composed = composePage({ template, containers: split.containers, pageLayout: settings.layout, policies: context.policies, componentTypes: context.componentTypes, variantsOf: context.variantsOf });
  const fragments = await resolveFragments(composed.nodes, (ref) => site.loadFragment(ref, page.language));
  // an item's markers come with its first component of the page: none is no warning
  warnings.push(...split.warnings.filter((w) => !page.item || w.code !== 'missing_container_marker'), ...composed.warnings, ...fragments.warnings);
  let nodes = fragments.nodes;
  // a model's detail page: the template's components show the item's fields
  const refs = [];
  if (settings.item) {
    const model = context.models[page.item.model];
    // other items it names (an event's venue): their titles and pages
    const named = await itemReferences(model, settings.item.values, (target, slug) => site.itemRef(target, slug, page.language));
    refs.push(...named.deps);
    warnings.push(...named.warnings);
    const bound = bindItem(nodes, { model, values: named.values, language: page.language, locale: site.t?.intlLocale || page.language, t: site.t, editorOf: (type) => editorOf(type, context.components) });
    nodes = bound.nodes;
    warnings.push(...bound.warnings);
  } else if (settings.sample) {
    const model = Object.values(context.models || {}).find((m) => m.template === template.name);
    if (model) nodes = bindItem(nodes, { ...sampleItem(model, page.language), language: page.language, locale: site.t?.intlLocale || page.language, t: site.t, editorOf: (type) => editorOf(type, context.components) }).nodes;
  }

  let tree = { regions: [{ name: 'page', blocks: nodes }], assets: { images: parsed.images }, warnings: [] };
  tree = prepareTree(applyDerived(tree, context.components));
  tree = withAssetImages(tree, site.assets || {});
  tree = resolveSiteLogo(tree, { logo: site.logo, name: context.settings.name });
  const people = await resolveProfiles(tree, (ref) => site.loadFragment(ref, page.language));
  tree = people.tree;
  tree = resolveLanguageSwitcher(tree, context.languages.multilingual ? context.languages.alternates(page) : []);
  const sources = sourcesOf(tree);
  const data = [];
  if (sources.length) {
    const loaded = await Promise.all(sources.map((name) => site.loadCollection(name, page.language)));
    const collections = {};
    sources.forEach((name, i) => {
      if (loaded[i] === undefined) return;
      collections[name] = loaded[i]?.collection || null;
      if (loaded[i]) data.push(loaded[i].fileId);
    });
    tree = applySources(tree, { collections, assets: site.assets, t: site.t });
  }
  if (usesSummaries(tree)) {
    const summaries = await site.loadSummaries();
    const language = context.languages.languageOf(page);
    const pages = site.summaryList(page.language);
    const paths = new Set(pages.map((p) => p.path));
    const inLanguage = { prefix: language.prefix, has: (path) => paths.has(path) };
    const view = { pages: pages.map((p) => ({ fileId: p.fileId, path: p.path, title: p.title, slug: p.path })) };
    tree = resolveNav(tree, { pages: pages.map((p) => ({ address: p.path, title: p.title, hidden: p.hidden })), home: language.prefix, addressOf: (link) => site.addressOf(link, page.language), current: page.address });
    tree = resolveListPages(tree, view, page.address, summaries, inLanguage, (written) => resolveTag(context.tags, written), { models: context.models, today: site.today });
    tree = resolveTeasers(tree, summaries, (id) => site.localId(id, page.language));
    tree = resolveBreadcrumb(tree, { path: page.address }, view, summaries, inLanguage);
  }
  tree = resolveToc(tree);
  tree = resolveLinks(tree, site.byIdFor(page.language));
  warnings.push(...tree.warnings);
  return { tree: { ...tree, warnings }, template, deps: [...fragments.deps, ...people.deps, ...data, ...refs], summaryDeps: [...(tree.summaryDeps || []), ...shownPages(tree, site.pageIdAt)], watches: tree.watches || [] };
}

module.exports = { buildPage, fragmentTree };
