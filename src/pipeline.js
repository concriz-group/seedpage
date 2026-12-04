'use strict';

/**
 * A build: discover the site -> plan what changed -> build each page
 * (build-page.js) -> render -> site files (styles, search, sitemap).
 *
 * It never writes to disk: it returns the files to publish and the output
 * adapter writes them, which keeps the pipeline testable.
 */

const crypto = require('crypto');
const { resolveTag, tagLabel } = require('./tags');
const { loadSiteContext } = require('./site-context');
const { fragmentAt, FRAGMENT_PREFIX } = require('./fragment-target');
const { buildPage, fragmentTree } = require('./build-page');
const { planBuild, nextState, emptyState, stampOf, STATE_VERSION } = require('./cache');
const { parseDocBlocks } = require('./doc-blocks');
const { pageSettings } = require('./page-settings');
const { summarize } = require('./page-summary');
const { renderPage } = require('./render');
const { headTags } = require('./head');
const { assetRefs } = require('./resolve');
const { createAssetPipeline, SHARE_SIZE } = require('./assets');
const { buildStylesheet, collectBlockTypes } = require('./styles');
const { buildSearchIndex, pageEntry } = require('./search-index');
const { platformFiles } = require('./publish');
const { basePathOf, withBasePath } = require('./base-path');
const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');
const { pageAssets, publishClientScripts } = require('./site-theme');
const { CLIENT_SCRIPTS } = require('./client-scripts');
const { readableText } = require('./html');
const { sitemapXml, rootRedirect, robotsTxt, llmsTxt, llmsFullTxt } = require('./site-files');
const { isNotFound, notFoundSettings, defaultNotFound } = require('./not-found');
const { createLimiter } = require('./map-limit');
const { collectionFromRows, collectionFromJson } = require('./data-sources');
const { createTemplates, themeTemplates, themeTexts, templatesStamp } = require('./component-templates');
const { CORE_SOURCES, CORE_TEMPLATES } = require('./core-templates');
const { themeScripts, publishComponentScripts, componentScriptTags } = require('./component-scripts');
const { pageSeoWarnings, duplicateTitles, missingAlt, brokenInternalLinks } = require('./seo-checks');
const { linkRules, addRelations } = require('./link-rules');
const { pageStructuredData, jsonLdTag } = require('./structured-data');
const { breadcrumbTrail } = require('./resolve-components');
const { faviconOf, defaultFavicon, shareImageSource, shareImageUrl, logoCell } = require('./site-head');
const { resourcesFor, resourceTags, resourceHosts } = require('./external-resources');
const { loadTheme: readTheme } = require('./themes');
const { collapseBreakpoint } = require('./components/nav');
const { fileIdFromUrl } = require('./doc-content');
const { itemFields, pageBlocks } = require('./item-fields');
const { placeOf } = require('./item-pages');
// search engines ask an organization's logo of at least 112 pixels; a vector one is drawn at this width
const LOGO_WIDTH = 512;

// the template editor's empty page, and the error of a template that does not exist
const TEMPLATE_PREVIEW = '__template__';
const NOT_FOUND = 'not_found';
const DOC_CONCURRENCY = 6;

const hash = (value) => crypto.createHash('md5').update(JSON.stringify(value)).digest('hex');
const summaryHash = (s) => hash({ title: s.title, description: s.description, image: s.image, date: s.date, tags: s.tags, hidden: s.hidden });
// what a menu shows of a page; its deps are `t:<fileId>`
const titleHash = (s) => hash({ title: s.title, hidden: s.hidden });
const hashesOf = (summaries) => Object.fromEntries([...summaries].flatMap(([id, s]) => [[id, summaryHash(s)], [`t:${id}`, titleHash(s)]]));
const settingsFile = (entry) => (entry ? { fileId: entry.fileId, fileType: 'sheet' } : {});

/**
 * build({ store, previousState, images, noindex, applyBasePath, forcePaths, codeVersion, catalogs, loadTheme, only, annotate })
 *   -> { files: [{ path, content }], siteMap, state, report, context, basePath }
 * only: the addresses of the pages to render, and nothing else (the author interface's
 * renders, with `annotate`); the build state is then left as it was. template: a template's
 * name, rendered alone as an empty page of the main language (its editor's canvas). fragment: a
 * fragment's key, rendered alone as a page of its language whose one container is its Doc
 * (fragment-target.js; its editor's canvas).
 */
async function build({
  store,
  previousState = emptyState(),
  images = {},
  // previews are closed to search engines
  noindex = false,
  // the service keeps site paths and applies the live base path only when publishing
  applyBasePath = true,
  // pages someone asked to see: rebuilt even when Drive has not yet reported the edit
  forcePaths = [],
  // SeedPage code that renders (code-stamp.js): a new version rebuilds every page once
  codeVersion = null,
  catalogs = CATALOGS,
  loadTheme = (name) => readTheme(name),
  only = null,
  annotate = false,
  template = null,
  fragment = null,
  // the day lists of items compare with ("from today"); a build's own date by default
  now = new Date(),
  // the sites built together: this one's name and the others' stores (site-context.js)
  sites = null,
}) {
  const slowdownsBefore = store.slowdowns?.() || 0;
  const siteMap = await store.map();
  const context = await loadSiteContext({ store, siteMap, loadTheme, sites });
  const { settings, languages } = context;
  const siteWarnings = [...siteMap.warnings, ...context.warnings];
  const seenWarnings = new Set();
  const siteWarning = (w) => {
    const key = JSON.stringify(w);
    if (seenWarnings.has(key)) return;
    seenWarnings.add(key);
    siteWarnings.push(w);
  };
  const { basePath, address, warnings: basePathWarnings } = basePathOf({ domain: settings.domain });
  basePathWarnings.forEach(siteWarning);
  if (template && !context.templates[template]) throw Object.assign(new Error(`no template ${template}`), { code: NOT_FOUND });
  // the template's editor sees it as an empty page of the site's main language
  const framed = fragment ? fragmentAt({ siteMap, context }, `${FRAGMENT_PREFIX}${fragment}`) : null;
  if (fragment && !framed) throw Object.assign(new Error(`no fragment ${fragment}`), { code: NOT_FOUND });
  const languageOf = (tag) => languages.languages.find((l) => l.tag === tag);
  const preview = template
    ? { fileId: TEMPLATE_PREVIEW, path: TEMPLATE_PREVIEW, address: languages.languages[0].prefix, local: '/', slug: 'index', language: languages.languages[0].tag }
    : framed ? { ...framed.page, address: languageOf(framed.page.language).prefix } : null;
  const pages = preview ? [preview] : languages.pages;
  const translators = new Map();
  const translatorFor = (tag) => {
    if (!translators.has(tag)) translators.set(tag, createTranslator({ catalogs, locale: tag }));
    return translators.get(tag);
  };

  const bundlesWritten = new Set();
  const { favicon: ownFavicon, warnings: faviconWarnings } = faviconOf(siteMap.assets);
  faviconWarnings.forEach(siteWarning);
  const favicon = ownFavicon || defaultFavicon(settings.name, { ...context.theme.theme.tokens, ...context.tokens });
  const logo = logoCell(settings.logo, siteMap.assets, settings.name);
  const links = linkRules(settings);
  links.warnings.forEach(siteWarning);
  const { sources: themeSources, warnings: themeTemplateWarnings } = themeTemplates(context.theme.theme);
  themeTemplateWarnings.forEach(siteWarning);
  const texts = themeTexts(context.theme.theme);
  texts.warnings.forEach(siteWarning);
  const externals = {
    ...context.theme.externals,
    'base-path': { md5: applyBasePath ? basePath || '/' : 'site-paths' },
    ...(codeVersion ? { 'cms-code': { md5: codeVersion } } : {}),
    ...(ownFavicon ? { favicon: { md5: ownFavicon.stamp } } : {}),
    'component-templates': { md5: templatesStamp([...themeSources, ...themeScripts(context.theme.theme)], []) },
  };
  // a link to an item leads to its detail page on this site
  for (const p of languages.pages) if (p.item) siteMap.byId[p.fileId] = { kind: 'page', path: p.address, name: p.path };
  const global = [siteMap.settings, siteMap.policies, siteMap.resources, ...Object.values(siteMap.templates), ...Object.values(siteMap.models || {})].filter(Boolean);
  const cacheMap = { ...siteMap, pages: pages.map((p) => ({ ...p, path: p.address })), global };
  const plan = preview ? { pages: [preview], reason: {}, full: false, removed: [], pending: [] } : only ? { pages: cacheMap.pages.filter((p) => only.includes(p.path)), reason: {}, full: false, removed: [], pending: [] } : planBuild(cacheMap, previousState, { externals });

  const limit = createLimiter(store.concurrency || DOC_CONCURRENCY);
  const docCache = new Map();
  const readDoc = (fileId) => {
    if (fileId === TEMPLATE_PREVIEW) return Promise.resolve(parseDocBlocks({ body: { content: [] } }));
    if (!docCache.has(fileId)) docCache.set(fileId, limit(() => store.page(fileId)));
    return docCache.get(fileId);
  };
  const sheetCache = new Map();
  const readSheet = (entry) => {
    if (!entry) return Promise.resolve({});
    if (!sheetCache.has(entry.fileId)) {
      const read = limit(() => store.tabs(entry.fileId)).catch((err) => {
        siteWarning({ code: 'unreadable_settings', ...settingsFile(entry), detail: err.message });
        return {};
      });
      sheetCache.set(entry.fileId, read);
    }
    return sheetCache.get(entry.fileId);
  };

  // settings found by the Doc ID they hold when the Doc moved without them
  let movedSettings = null;
  const settingsEntryOf = async (page) => {
    const own = siteMap.pageSettings[page.path];
    if (own) return own;
    if (!movedSettings) {
      const taken = new Set(siteMap.pages.map((p) => p.path));
      const orphans = Object.entries(siteMap.pageSettings).filter(([path]) => !taken.has(path));
      const read = await Promise.all(orphans.map(async ([path, entry]) => [pageSettings(await readSheet(entry), context.breakpoints).properties.docId, { ...entry, path }]));
      movedSettings = new Map(read.filter(([docId]) => docId));
    }
    const moved = movedSettings.get(page.fileId);
    if (moved) siteWarning({ code: 'page_settings_moved', path: page.path, settings: moved.path, ...settingsFile(moved) });
    return moved || null;
  };
  // an item's values, read once; its detail page's settings come from them and its model
  const itemReads = new Map();
  const mainTag = languages.languages[0].tag;
  const itemOf = (page) => {
    if (!itemReads.has(page.fileId)) {
      const model = context.models[page.item.model];
      // another site's item is read from that site
      const parsed = page.item.source ? limit(() => context.sources[page.item.source].page(page.fileId)) : readDoc(page.fileId);
      // a template with editable containers: the item's file holds its page's own components too
      const free = (context.templates[model.template]?.structure || []).some((n) => n.editable);
      const own = parsed.then((doc) => ({ ...itemFields(doc, model, { assets: siteMap.assets, free }), blocks: free ? pageBlocks(doc.blocks, model) : [], images: free ? doc.images || [] : [] }));
      // a field not translated is the main language's in every language
      const main = page.language !== mainTag && pages.find((p) => p.item?.model === model.name && p.language === mainTag && p.local === page.local);
      itemReads.set(page.fileId, main ? Promise.all([own, itemOf(main)]).then(([mine, first]) => sharedFields(model, mine, first)) : own);
    }
    return itemReads.get(page.fileId);
  };
  const itemSettings = async (page) => {
    const model = context.models[page.item.model];
    const item = await itemOf(page);
    const role = (name) => (model.roles[name] ? item.values[model.roles[name]] : null);
    const description = role('description');
    const date = role('date');
    const properties = {
      ...pageSettings({}, context.breakpoints).properties,
      template: model.template,
      description: typeof description === 'string' ? description : description?.text || '',
      date: typeof date === 'string' ? date.slice(0, 10) : null,
      tags: Array.isArray(role('tags')) ? role('tags') : [],
      // an incomplete item has no page: nothing lists it; a complete one is listed, never in menus (a model may have hundreds)
      noindex: !item.valid,
      hideInNavigation: true,
      // shown on several sites: the address on the canonical one
      canonical: context.canonicalOf(page, item.canonical),
    };
    return { entry: null, properties, layout: {}, warnings: [], item: { ...item, title: String(role('title') || ''), image: role('image') } };
  };
  const settingsOf = async (page) => {
    if (page.item) return itemSettings(page);
    if (page === preview && framed) return { entry: framed.settingsEntry, ...pageSettings(await readSheet(framed.settingsEntry), context.breakpoints) };
    // a type's template shows where each field goes: its name in place of a value (AEM's placeholders)
    if (page === preview) return { entry: null, ...pageSettings({ properties: [['key', 'value'], ['template', template]] }, context.breakpoints), sample: true };
    const entry = await settingsEntryOf(page);
    const read = pageSettings(await readSheet(entry), context.breakpoints);
    return { entry, ...read, properties: isNotFound(page) ? notFoundSettings(read.properties) : read.properties };
  };

  // what menus, lists and teasers show of each page, read once and only when a page needs them
  const keptSummaries = previousState?.version === STATE_VERSION ? previousState.summaryData || {} : {};
  const lasting = (summary) => !/googleusercontent\.com\//.test(summary?.image?.src || '');
  const summaries = new Map();
  let summariesLoaded = null;
  const summaryOf = async (page) => {
    const entry = await settingsEntryOf(page);
    const kept = keptSummaries[page.fileId];
    if (kept && lasting(kept) && previousState.files?.[page.fileId] === stampOf(page) && (!entry || previousState.files?.[entry.fileId] === stampOf(entry))) return kept;
    if (page.item) {
      const own = await settingsOf(page).catch(() => null);
      if (!own) return summarize({ page, properties: pageSettings({}, context.breakpoints).properties, taxonomy: context.tags });
      return summarize({ page, title: own.item.title, images: own.item.image ? [own.item.image] : [], properties: own.properties, assets: siteMap.assets, taxonomy: context.tags, item: { model: page.item.model, folder: page.item.folder, fields: own.item.json, valid: own.item.valid, elsewhere: Boolean(own.properties.canonical) } });
    }
    const [parsed, own] = await Promise.all([readDoc(page.fileId).catch(() => ({ title: '', images: [] })), settingsOf(page)]);
    return summarize({ page, title: parsed.title, images: parsed.images, properties: own.properties, assets: siteMap.assets, taxonomy: context.tags });
  };
  // another item an item field names, in a language: its title, and its page here (none: no link)
  const itemRef = async (modelName, slug, tag) => {
    const model = context.models[modelName];
    if (!model) return null;
    const page = pages.find((p) => p.item?.model === modelName && p.slug === slug && p.language === tag);
    if (page) {
      const own = await settingsOf(page).catch(() => null);
      return own?.item.valid ? { fileId: page.fileId, href: page.address, text: own.item.title || slug } : null;
    }
    const folder = languages.languages.find((l) => l.tag === tag)?.folder;
    const loose = (siteMap.items || []).find((i) => {
      const place = placeOf(i.path, languages.multilingual);
      return place.model === modelName && i.slug === slug && (!languages.multilingual || place.language === folder);
    });
    const read = loose && (await readDoc(loose.fileId).then((parsed) => itemFields(parsed, model, { assets: siteMap.assets })).catch(() => null));
    if (!read?.valid) return null;
    return { fileId: loose.fileId, href: null, text: String((model.roles.title && read.values[model.roles.title]) || slug) };
  };
  // what menus and lists show: the site's pages, also when a template or a fragment is previewed alone
  const loadSummaries = () => {
    if (!summariesLoaded) {
      summariesLoaded = Promise.all(languages.pages.map(async (p) => summaries.set(p.fileId, await summaryOf(p)))).then(() => summaries);
    }
    return summariesLoaded;
  };
  // asked once the summaries are loaded, which then stay as they are for the build
  const summaryLists = new Map();
  const summaryList = (tag) => {
    if (!summaryLists.has(tag)) summaryLists.set(tag, languages.pages.filter((p) => p.language === tag).map((p) => summaries.get(p.fileId)).filter(Boolean));
    return summaryLists.get(tag);
  };

  const byIdCache = new Map();
  const byIdFor = (tag) => {
    if (!languages.multilingual) return siteMap.byId;
    if (!byIdCache.has(tag)) {
      byIdCache.set(tag, Object.fromEntries(Object.entries(siteMap.byId).map(([id, e]) => [id, e.kind === 'page' ? { ...e, path: languages.localize(e.path, tag) } : e])));
    }
    return byIdCache.get(tag);
  };
  const addressOf = (link, tag) => {
    const id = link.fileId || fileIdFromUrl(link.href);
    const target = id && byIdFor(tag)[id];
    return target?.kind === 'page' ? target.path : link.href;
  };
  const pageIdAt = new Map(languages.pages.map((p) => [p.address, p.fileId]));
  const pageAddresses = new Set(['/', ...languages.pages.map((p) => p.address)]);
  const localId = (id, tag) => pageIdAt.get(languages.localize(siteMap.byId[id]?.path || '', tag)) || id;
  const pageById = new Map(languages.pages.map((p) => [p.fileId, p]));
  // a page watches its translations (its place in every language), the levels above it, and the
  // pages it links to: where they are, and their translations
  const watchesOf = (page) => {
    const home = languages.languageOf(page)?.prefix || '/';
    const levels = page.address.slice(home.length).split('/').filter(Boolean).map((_, i, parts) => `a:${home}${parts.slice(0, i).map((part) => `${part}/`).join('')}`);
    const found = new Set([`l:${page.local}`, ...levels]);
    const linked = (id) => {
      const target = id && siteMap.byId[id];
      if (target?.kind !== 'page') return;
      found.add(`f:${id}`);
      const shown = pageById.get(id);
      if (shown) found.add(`l:${shown.local}`);
    };
    return {
      lookUp: (value, idOrWatch) => {
        if (String(idOrWatch || '').startsWith('p:')) found.add(idOrWatch);
        else linked(idOrWatch);
        return value;
      },
      byId: (map) => new Proxy(map, { get: (target, id) => {
        if (typeof id === 'string') linked(id);
        return target[id];
      } }),
      list: (more = []) => [...new Set([...found, ...more])],
    };
  };
  // the levels above a page, titled as the breadcrumb component titles them
  const trailOf = async (page, prefix) => {
    const summaries = await loadSummaries();
    const view = { pages: summaryList(page.language).map((p) => ({ fileId: p.fileId, path: p.path, title: p.title })) };
    return breadcrumbTrail(page.address, view, summaries, { prefix });
  };
  let logoAddress = null;
  const publishedLogo = () => {
    if (!logoAddress) logoAddress = shareImageUrl(logo, { assetPipeline, address, width: LOGO_WIDTH });
    return logoAddress;
  };

  const fragmentLoads = new Map();
  // each fragment's settings Sheet: resizing a fragment rebuilds the pages showing it
  const fragmentSettingsIds = new Map();
  const loadFragment = ({ name, ref }, tag) => {
    const key = name ? languages.fragmentKey(name, tag) : null;
    const entry = key ? siteMap.fragments[key] : siteMap.byId[ref]?.kind === 'fragment' ? { fileId: ref, path: siteMap.byId[ref].name } : null;
    if (!entry) return Promise.resolve(null);
    const path = key || entry.path;
    if (!fragmentLoads.has(entry.fileId)) {
      const settingsEntry = siteMap.fragmentSettings[path];
      if (settingsEntry) fragmentSettingsIds.set(entry.fileId, settingsEntry.fileId);
      fragmentLoads.set(
        entry.fileId,
        Promise.all([readDoc(entry.fileId), readSheet(settingsEntry)])
          .then(([parsed, tabs]) => {
            const own = pageSettings(tabs, context.breakpoints);
            const made = fragmentTree({ parsed, layout: own.layout, context });
            made.warnings.forEach((w) => siteWarning({ ...w, fragment: path, fileId: entry.fileId }));
            return { fileId: entry.fileId, nodes: made.nodes };
          })
          .catch(() => null)
      );
    }
    return fragmentLoads.get(entry.fileId);
  };

  const collectionLoads = new Map();
  const loadCollection = (name, tag) => {
    const entry = siteMap.data[languages.dataKey(name, tag)];
    if (!entry) return Promise.resolve(undefined);
    if (!collectionLoads.has(entry.fileId)) {
      const read =
        entry.kind === 'sheet'
          ? readSheet(entry).then((sheet) => collectionFromRows(Object.values(sheet)[0] || []))
          : limit(() => store.bytes(entry.fileId)).then((bytes) => collectionFromJson(String(bytes)));
      collectionLoads.set(entry.fileId, read.catch(() => null).then((collection) => ({ fileId: entry.fileId, collection })));
    }
    return collectionLoads.get(entry.fileId);
  };

  const assetPipeline =
    images.enabled === false
      ? null
      : createAssetPipeline({
          sharp: images.sharp || safeRequireSharp(),
          fetchBytes: images.fetchBytes || store.fetchBytes({ byId: siteMap.byId, httpGet: images.httpGet }),
          widths: images.widths,
          format: images.format,
        });

  const report = { pages: [], warnings: [], skipped: 0, full: plan.full, removed: plan.removed };
  const forced = cacheMap.pages.filter((p) => forcePaths.includes(p.path) && !plan.pages.some((q) => q.fileId === p.fileId));
  for (const page of forced) {
    plan.pages.push(page);
    plan.reason[page.fileId] = 'requested';
  }
  // a page that only shows another's summary is rebuilt when that summary changed
  if (plan.pending.length) {
    await loadSummaries();
    const before = previousState?.summaries || {};
    const now = hashesOf(summaries);
    for (const { page, ids } of plan.pending) {
      const changed = ids.find((id) => !now[id] || now[id] !== before[id]);
      if (changed && !plan.pages.some((p) => p.fileId === page.fileId)) {
        plan.pages.push(page);
        plan.reason[page.fileId] = `summary changed (${changed})`;
      }
    }
  }
  const toBuild = new Set(plan.pages.map((p) => p.fileId));
  for (const p of pages) if (toBuild.has(p.fileId) && !p.item?.source) readDoc(p.fileId).catch(() => {});

  const templateSpecs = Object.fromEntries(Object.entries(context.components).filter(([, spec]) => spec.fields));
  const templates = toBuild.size && (themeSources.length || Object.keys(templateSpecs).length) ? createTemplates([...CORE_SOURCES, ...themeSources], templateSpecs) : CORE_TEMPLATES;
  const componentScripts = toBuild.size ? publishComponentScripts(themeScripts(context.theme.theme)) : { files: [], byName: {} };
  const clientFiles = publishClientScripts(CLIENT_SCRIPTS);
  const hosts = resourceHosts(context.resources);

  // the header and footer of each language, rendered once for the pages that show them the same
  const pieceMaps = new Map();
  const piecesOf = (tag) => {
    if (!pieceMaps.has(tag)) pieceMaps.set(tag, new Map());
    return pieceMaps.get(tag);
  };
  const files = [];
  const builtDeps = {};
  const builtSummaryDeps = {};
  // what each page shows of the site's set of pages (cache.js): a page added there rebuilds it
  const builtWatches = {};
  const blocksUsed = new Set();
  const builtSearch = {};
  // each page's text as a reader sees it, for llms-full.txt
  const builtTexts = {};
  const builtBlocks = {};
  const titles = [];
  for (const page of pages) {
    if (!toBuild.has(page.fileId)) {
      report.skipped += 1;
      continue;
    }
    const t = translatorFor(page.language);
    let parsed;
    try {
      // an item is read with its model (itemOf), from the site that keeps it
      parsed = page.item ? null : await readDoc(page.fileId);
    } catch (err) {
      report.warnings.push({ page: page.address, fileId: page.fileId, code: 'unreadable_page', detail: err.message });
      builtWatches[page.fileId] = [];
      continue;
    }
    let own;
    try {
      own = await settingsOf(page);
    } catch (err) {
      report.warnings.push({ page: page.address, fileId: page.fileId, code: 'unreadable_page', detail: err.message });
      builtWatches[page.fileId] = [];
      continue;
    }
    if (own.item) {
      // an item read as its detail page: its title, its images, no content of its own beside its fields
      for (const w of own.item.warnings) report.warnings.push({ page: page.address, fileId: page.fileId, ...w });
      if (!own.item.valid) {
        // a page published before goes off the site
        if (!plan.full && !report.removed.includes(page.address)) report.removed.push(page.address);
        builtSearch[page.fileId] = null;
        builtTexts[page.fileId] = null;
        builtBlocks[page.fileId] = [];
        builtWatches[page.fileId] = [];
        continue;
      }
      const image = own.item.image;
      parsed = { title: own.item.title, blocks: own.item.blocks, images: [...(image ? [image] : []), ...own.item.images], links: [], warnings: [] };
    }
    const watching = watchesOf(page);
    const site = {
      loadFragment,
      loadCollection,
      loadSummaries,
      summaryList,
      itemRef: (model, slug, tag) => watching.lookUp(itemRef(model, slug, tag), `p:${languageOf(tag).prefix}`),
      byIdFor: (tag) => watching.byId(byIdFor(tag)),
      addressOf: (link, tag) => watching.lookUp(addressOf(link, tag), link.fileId || fileIdFromUrl(link.href)),
      localId: (id, tag) => watching.lookUp(localId(id, tag), id),
      pageIdAt,
      assets: siteMap.assets,
      logo,
      t,
      today: now.toISOString().slice(0, 10),
    };
    const built = await buildPage({ page, parsed, settings: own, context, site });
    let { tree } = built;
    const pageWarnings = [
      ...tree.warnings,
      // search engines never see a not-found page
      ...(isNotFound(page) ? [] : pageSeoWarnings({ title: parsed.title, description: own.properties.description })),
      // an item's images come from its fields, which hold no description
      ...(own.item ? [] : missingAlt(parsed.images || [])),
      ...brokenInternalLinks(parsed.links || [], pageAddresses),
    ];
    const shownAssets = assetRefs(tree, siteMap.byId);
    if (assetPipeline) tree = await assetPipeline.resolveImages(tree);
    builtBlocks[page.fileId] = [...collectBlockTypes(tree, new Set())];
    const pageBlocks = collectBlockTypes(tree, new Set(), { derived: true, variants: true });
    if (pageBlocks.has('share') && !settings.domain) siteWarning({ code: 'share_without_domain', ...settingsFile(siteMap.settings) });
    const assets = pageAssets(context.theme, clientFiles, { template: built.template.name, blocks: pageBlocks });
    pageWarnings.push(...assets.warnings, ...(tree.warnings || []).filter((w) => !pageWarnings.includes(w)));
    // outside scripts never run beside the author interface, which changes Drive
    const resources = annotate ? { head: '', bodyEnd: '' } : resourceTags(resourcesFor(context.resources, { paths: [page.address, page.local], template: built.template.name }));
    const shareImage = await shareImageUrl(shareImageSource(own.properties, parsed, siteMap.assets, settings.defaultOgImage), { assetPipeline, address, share: true });
    const isIndex = page.slug === 'index';
    const alternates = languages.multilingual ? languages.alternates(page) : [];
    const homePath = languages.languageOf(page).prefix;
    const trail = annotate || !address || page.address === homePath ? { items: [], deps: [] } : await trailOf(page, homePath);
    const structured = annotate ? [] : pageStructuredData({ name: settings.name, address, path: page.address, language: page.language, homePath, title: parsed.title, date: own.properties.date, image: shareImage, logo: await publishedLogo(), home: page.address === homePath, trail: trail.items });
    const head = [headTags({ title: parsed.title, properties: own.properties, settings, address, path: page.address, isIndex, image: shareImage, imageSize: shareImage && assetPipeline ? SHARE_SIZE : null, favicon, noindex, language: page.language, alternates }), jsonLdTag(structured)].filter(Boolean).join('\n');
    const html = renderPage({
      nodes: tree.regions[0].blocks,
      head,
      grid: context.grid,
      lang: page.language,
      template: built.template.name,
      t,
      path: page.address,
      url: address ? `${address}${page.address}` : null,
      title: parsed.title,
      templates: templates.withGlobals({ texts: texts.texts(page.language) }),
      language: languages.multilingual ? { tag: page.language, prefix: languages.languageOf(page).prefix } : null,
      translations: alternates.filter((a) => a.path && !a.current),
      assetsHead: [assets.head, resources.head].filter(Boolean).join('\n'),
      bodyEnd: [assets.bodyEnd, componentScriptTags(pageBlocks, componentScripts.byName), resources.bodyEnd].filter(Boolean).join('\n'),
      hosts: annotate ? undefined : hosts,
      annotate,
      // the author interface marks each component of the page, its header and footer too
      pieces: annotate ? null : piecesOf(page.language),
    });
    // the author interface shows links as written
    files.push({ path: `${page.address}index.html`, content: annotate ? html : addRelations(html, links) });
    if (!annotate && isNotFound(page) && page.language === mainTag) files.push({ path: '/404.html', content: addRelations(html, links) });
    // the root of a site in several languages shows its home page: a redirect page would flash first
    if (!annotate && languages.multilingual && page.address === settings.homePage) files.push({ path: '/index.html', content: addRelations(html, links) });
    for (const file of assets.files) {
      if (!bundlesWritten.has(file.path)) files.push(file);
      bundlesWritten.add(file.path);
    }
    builtTexts[page.fileId] = own.properties.noindex || annotate ? null : readableText(html);
    builtSearch[page.fileId] = own.properties.noindex ? null : { language: page.language, entry: pageEntry({ ...tree, metadata: { title: parsed.title || page.slug, description: own.properties.description, tags: own.properties.tags.map((written) => tagLabel(context.tags, resolveTag(context.tags, written), page.language) || written) } }, { path: page.address, slug: page.slug }) };
    titles.push({ path: page.address, title: parsed.title, language: page.language });
    builtDeps[page.fileId] = [...new Set([...(own.entry ? [own.entry.fileId] : []), ...(page.item ? [page.fileId] : []), ...built.deps, ...shownAssets, ...built.deps.map((id) => fragmentSettingsIds.get(id)).filter(Boolean)])];
    builtSummaryDeps[page.fileId] = [...new Set([...built.summaryDeps, ...trail.deps])];
    builtWatches[page.fileId] = watching.list(built.watches);
    report.pages.push({ path: page.address, warnings: pageWarnings.length });
    for (const w of pageWarnings) report.warnings.push({ page: page.address, fileId: page.fileId, ...w });
  }

  report.pieces = [...pieceMaps.values()].reduce((n, m) => n + m.size, 0);
  if (assetPipeline) {
    files.push(...assetPipeline.files());
    for (const w of assetPipeline.warnings()) report.warnings.push({ scope: 'images', ...w });
    report.images = assetPipeline.stats();
  }
  for (const w of templates.warnings()) siteWarning(w);
  if (plan.full) duplicateTitles(titles).forEach(siteWarning);
  const slowdowns = (store.slowdowns?.() || 0) - slowdownsBefore;
  if (slowdowns) siteWarning({ code: 'google_slow_down', count: slowdowns });
  for (const w of siteWarnings) report.warnings.push({ scope: 'site', ...w });

  // the stylesheet and the search index cover the whole site: rewritten whenever a page was, from
  // what each page gave them (kept in the build state for the pages not rebuilt)
  const kept = plan.full ? {} : previousState || {};
  const pageShare = (built, keptMap) => pages.map((p) => (p.fileId in built ? built[p.fileId] : keptMap?.[p.fileId])).filter(Boolean);
  const wholeSite = !only && !preview && (plan.full || toBuild.size > 0 || plan.removed.length > 0);
  if (wholeSite) {
    const entries = pageShare(builtSearch, kept.search);
    for (const l of languages.languages) {
      files.push({ path: `${l.prefix}search-index.json`, content: buildSearchIndex(entries.filter((e) => e.language === l.tag).map((e) => e.entry)) });
    }
    for (const types of pageShare(builtBlocks, kept.blocks)) types.forEach((type) => blocksUsed.add(type));
    files.push({
      path: '/styles.css',
      content: buildStylesheet({
        theme: context.tokens,
        themeTokens: context.theme.theme.tokens,
        grid: context.grid,
        blocksUsed: [...blocksUsed],
        navBreakpoint: collapseBreakpoint({ grid: context.grid, theme: context.theme.theme.navCollapse }),
        fontFamilies: context.theme.published.fontFamilies,
      }),
    });
  }
  // the files AI answer engines read: the sitemap's pages with their descriptions, by language, and
  // the same with each page's text (the search index's, kept in the state for the pages not rebuilt)
  const llmsFiles = (listed) => {
    const [main] = languages.languages;
    const home = pages.find((p) => p.address === main.prefix);
    const texts = plan.full ? builtTexts : { ...previousState?.texts, ...builtTexts };
    const sections = languages.languages.map((l) => ({
      title: languages.multilingual ? l.name : null,
      pages: listed.filter((p) => p.language === l.tag).sort((a, b) => a.address.localeCompare(b.address)).map((p) => ({ path: p.address, ...summaries.get(p.fileId), text: texts[p.fileId] })),
    })).filter((s) => s.pages.length);
    const site = { name: settings.name, summary: home && summaries.get(home.fileId)?.description, address, sections };
    return [{ path: '/llms.txt', content: llmsTxt(site) }, { path: '/llms-full.txt', content: llmsFullTxt(site) }];
  };
  if (plan.full) {
    files.push(...platformFiles(hosts));
    files.push(ownFavicon ? { path: ownFavicon.href, content: await store.bytes(ownFavicon.fileId), binary: true } : { path: favicon.href, content: favicon.content });
    files.push(...context.theme.published.files, ...clientFiles.files, ...componentScripts.files);
    if (languages.multilingual && !pages.some((p) => p.address === settings.homePage)) files.push({ path: '/index.html', content: rootRedirect(settings.homePage) });
  }
  // also when the site's own not-found page goes
  if (wholeSite && !pages.some((p) => isNotFound(p) && p.language === mainTag)) files.push({ path: '/404.html', content: defaultNotFound({ name: settings.name, languages: languages.languages, favicon, translate: translatorFor }) });
  // the lists of the site's pages, again whenever a page's title, description or date may have changed
  if (wholeSite && !noindex) {
    await loadSummaries();
    // a page whose canonical address is on another site is that site's to list
    const listed = pages.filter((p) => !summaries.get(p.fileId)?.noindex && !summaries.get(p.fileId)?.item?.elsewhere);
    files.push({ path: '/sitemap.xml', content: sitemapXml(listed, address, languages.multilingual ? languages.alternates : null) });
    // crawlers read robots.txt only at a host's root: under a folder it would go unread
    if (address && !basePath) files.push({ path: '/robots.txt', content: robotsTxt(address) });
    if (address && settings.llmsTxt) files.push(...llmsFiles(listed));
  }

  if (only || preview) return { files, siteMap, state: previousState, report, context, basePath };

  // each model's complete items as JSON, again whenever one of its pages is rebuilt
  // an item's page gone: its model's list without it
  const modelFiles = await modelData({ context, siteMap, pages, toBuild, full: plan.full || plan.removed.length > 0, itemOf, readDoc });
  files.push(...modelFiles.files);
  for (const w of modelFiles.warnings) report.warnings.push({ scope: 'site', ...w });

  // each collection is also published as JSON, again whenever it changes
  for (const [name, entry] of Object.entries(siteMap.data)) {
    if (modelFiles.names.has(name)) continue;
    if (!plan.full && previousState?.files?.[entry.fileId] === stampOf(entry)) continue;
    const loaded = await (collectionLoads.get(entry.fileId) || loadCollection(name.split('/').pop(), languages.multilingual ? languages.languages.find((l) => name.startsWith(`${l.folder}/`))?.tag || settings.defaultLanguage : settings.defaultLanguage));
    if (loaded?.collection) files.push({ path: `/data/${name}.json`, content: JSON.stringify(loaded.collection.items) });
  }

  if (!summariesLoaded && Object.keys(builtSummaryDeps).length) await loadSummaries();
  const state = nextState(cacheMap, previousState, builtDeps, new Date(), {
    externals,
    summaryDeps: builtSummaryDeps,
    watches: builtWatches,
    summaries: hashesOf(summaries),
    summaryData: Object.fromEntries(summaries),
    search: builtSearch,
    texts: builtTexts,
    blocks: builtBlocks,
  });
  report.editorLocale = createTranslator({ catalogs, locale: settings.defaultLanguage }).locale;
  return { files: applyBasePath ? withBasePath(files, basePath) : files, siteMap, state, report, context, basePath };
}

/** An item of another language with the main language's values for the fields not translated. */
function sharedFields(model, item, main) {
  const values = { ...item.values };
  const json = { ...item.json };
  for (const field of model.fields.filter((f) => !f.translated)) {
    values[field.name] = main.values[field.name];
    json[field.name] = main.json[field.name];
  }
  const valid = model.fields.every((f) => !f.required || (values[f.name] !== null && values[f.name] !== undefined));
  return { ...item, values, json, valid };
}

/**
 * `/data/<model>.json` (`/data/<language>/<model>.json` with languages): the complete items of
 * each model, `[{ slug, url, ...fields }]`; url is null for a model without pages on this site.
 * A collection of the same name gives way, with a warning.
 */
async function modelData({ context, siteMap, pages, toBuild, full, itemOf, readDoc }) {
  const { languages, models } = context;
  const out = { files: [], warnings: [], names: new Set() };
  for (const model of Object.values(models)) {
    for (const language of languages.languages) {
      const name = languages.multilingual ? `${language.folder}/${model.name}` : model.name;
      const shown = pages.filter((p) => p.item?.model === model.name && p.language === language.tag);
      // a model without pages here: its items as they are, read on full builds
      const loose = shown.length ? [] : (siteMap.items || []).filter((i) => placeOf(i.path, languages.multilingual).model === model.name && (!languages.multilingual || placeOf(i.path, true).language === language.folder));
      if (!shown.length && !loose.length) continue;
      if (!full && !shown.some((p) => toBuild.has(p.fileId))) continue;
      const read = await Promise.all([
        ...shown.map(async (p) => ({ slug: p.slug, url: p.address, item: await itemOf(p).catch(() => null) })),
        ...loose.map(async (i) => ({ slug: i.slug, url: null, item: await readDoc(i.fileId).then((parsed) => itemFields(parsed, model, { assets: siteMap.assets })).catch(() => null) })),
      ]);
      const list = read.filter((r) => r.item?.valid).map((r) => ({ slug: r.slug, url: r.url, ...r.item.json }));
      if (siteMap.data[name]) out.warnings.push({ code: 'model_data_clash', model: model.name, path: `/data/${name}.json` });
      out.names.add(name);
      out.files.push({ path: `/data/${name}.json`, content: JSON.stringify(list) });
    }
  }
  return out;
}

function safeRequireSharp() {
  try {
    return require('sharp');
  } catch {
    throw new Error('sharp is not installed: run `npm install sharp` or set images.enabled = false');
  }
}

module.exports = { build };
