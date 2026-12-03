'use strict';

/**
 * Component steps over the intermediate tree that need more than one block:
 * `prepare` hooks right after parsing, and teasers filled from linked pages.
 */

const { tagKey, tagMatches } = require('./tags');
const { COMPONENTS } = require('./components');
const { teaserFields } = require('./components/teaser');
const { SORTS } = require('./components/list-pages');
const { escapeHtml, htmlToText } = require('./html');
const { slugify } = require('./doc-content');
const { navSettings, navMenu, pagerLinks } = require('./nav-menu');
const { parseFilter, filterBy, sortBy, inGroup, datedFilter, laterBy } = require('./item-lists');

// the hidden items a dated list carries past its limit, for the days after the build
const DATED_SPARE = 20;

function mapBlocks(tree, fn) {
  const walk = (blocks) =>
    blocks.map((b) => {
      const out = fn(b);
      return out.resolved?.blocks ? { ...out, resolved: { ...out.resolved, blocks: walk(out.resolved.blocks) } } : out;
    });
  return { ...tree, regions: (tree.regions || []).map((r) => ({ ...r, blocks: walk(r.blocks) })) };
}

/** Runs each component's `prepare(block) -> { block, warnings }` hook. */
function prepareTree(tree) {
  const warnings = [...(tree.warnings || [])];
  const out = mapBlocks(tree, (block) => {
    const prepare = COMPONENTS[block.type]?.prepare;
    if (!prepare) return block;
    const result = prepare(block);
    warnings.push(...result.warnings);
    return result.block;
  });
  return { ...out, warnings };
}


const keyed = (key, cell) => [{ kind: 'richtext', html: '', text: key }, cell];

/**
 * Fills a teaser's missing image, title and text from the page its first link
 * targets. Filled values are added as keyed rows, so links and images go
 * through the usual resolution. -> tree with `summaryDeps` (pages read)
 */
// localize(fileId): the page in the teaser's language, so a teaser shows the translation's summary
function resolveTeasers(tree, summaries, localize = (id) => id) {
  const deps = [];
  const fill = (block) => {
    if (block.type !== 'teaser') return block;
    const f = teaserFields(block);
    const summary = summaries.get(localize(f.actions[0]?.fileId));
    if (!summary) return block;
    deps.push(summary.fileId);
    const rows = [...block.rows];
    if (!f.image && summary.image) rows.push(keyed('image', summary.image));
    if (!f.title) rows.push(keyed('title', { kind: 'richtext', html: '', text: summary.title }));
    if (!f.text && summary.description) rows.push(keyed('text', { kind: 'richtext', html: `<p>${escapeHtml(summary.description)}</p>`, text: summary.description }));
    return { ...block, rows };
  };
  return { ...mapBlocks(tree, fill), summaryDeps: deps };
}


/**
 * Folder, `sort`, `limit`, `tag`, and for items `model` and `filter`, from a list-pages
 * block's rows; rows that are links are a selection made by hand, in their order.
 */
function listSettings(block, warnings) {
  const settings = { folder: null, sort: 'path', limit: null, tag: null, model: null, filter: null, picked: [] };
  const ofModel = (block.rows || []).some((row) => slugify(row[0]?.text || '') === 'model');
  (block.rows || []).forEach((row, i) => {
    const key = slugify(row[0]?.text || '');
    const value = String(row[1]?.text || '').trim();
    if (row[0]?.kind === 'link') {
      settings.picked.push(row[0]);
    } else if (key === 'model') {
      settings.model = slugify(value) || null;
    } else if (key === 'filter') {
      settings.filter = value || null;
    } else if (key === 'sort') {
      if (SORTS[slugify(value)]) settings.sort = slugify(value);
      // a field of the listed model, checked once the model is known
      else if (ofModel && /^-?[a-z][a-z0-9_-]*$/i.test(value)) settings.sort = value.toLowerCase();
      else warnings.push({ code: 'invalid_list_setting', setting: 'sort', value });
    } else if (key === 'limit') {
      if (/^\d+$/.test(value) && Number(value) > 0) settings.limit = Number(value);
      else warnings.push({ code: 'invalid_list_setting', setting: 'limit', value });
    } else if (key === 'tag') {
      settings.tag = value || null;
    } else if (i === 0) {
      settings.folder = (row[0]?.text || '').trim() || null;
    }
  });
  return settings;
}

const tagKeys = (summary) => (summary?.tags || []).map((t) => t.key);

/** Pages sharing tags with `current`: most shared first, then newest, then path. */
function related(candidates, current) {
  const mine = new Set(tagKeys(current));
  return candidates
    .map((s) => ({ s, shared: tagKeys(s).filter((k) => mine.has(k)).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared || SORTS.date(a.s, b.s))
    .map((x) => x.s);
}

const describe = (text) => (text ? { kind: 'richtext', html: `<p>${escapeHtml(text)}</p>`, text } : { kind: 'empty' });

/**
 * `list-pages` lists the pages of a folder, filled here because it needs the
 * site map; rendering stays a pure function of the tree. Each row becomes
 * [link, description, image?] so links and images resolve as usual.
 */
/** The whole site, for a site in one language: { prefix, has(path) } of the page's language. */
const ONE_LANGUAGE = { prefix: '/', has: () => true };

/** tagOf(written) -> the slug of the tag a list asks for (by the site's tags, resolveTag); a tag takes the ones under it */
function resolveListPages(tree, siteMap, currentPath = '/', summaries = new Map(), language = ONE_LANGUAGE, tagOf = tagKey, { models = {}, today = '' } = {}) {
  const warnings = [...(tree.warnings || [])];
  const watches = [...(tree.watches || [])];
  const fill = (block) => {
    if (block.type !== 'list-pages') return block;
    const { folder, sort, limit, tag, model: modelName, filter, picked } = listSettings(block, warnings);
    const isRelated = block.variants.includes('related');
    const model = modelName ? models[modelName] || Object.entries(models).find(([key]) => key.endsWith(`:${modelName}`))?.[1] || null : null;
    if (modelName && !model) warnings.push({ code: 'invalid_list_setting', setting: 'model', value: modelName });
    // a folder is read in the page's language: "magazine" is /pt-br/magazine/ on a Portuguese page; "/" is the whole language
    const whole = folder && !folder.replace(/^\/|\/$/g, '');
    const prefix = whole ? language.prefix : folder && !model ? `${language.prefix}${folder.replace(/^\/|\/$/g, '')}/` : isRelated || model ? language.prefix : currentPath;
    // a page added under the prefix, or one of those picked moved: the list again (cache.js)
    watches.push(`p:${prefix}`, ...picked.flatMap((link) => [link.href && `a:${link.href}`, link.fileId && `f:${link.fileId}`]).filter(Boolean));
    const summaryOf = (p) =>
      summaries.get(p.fileId) || { fileId: p.fileId, path: p.path, title: p.title || p.slug, description: null, image: null, date: null, tags: [] };
    const fieldOf = (name) => {
      const found = model?.fields.find((f) => f.name === name);
      if (!found) warnings.push({ code: 'unknown_list_field', field: name, model: modelName });
      return found;
    };
    let candidates = (siteMap.pages || [])
      .filter((p) => p.path !== currentPath && p.path.startsWith(prefix) && p.path !== prefix && language.has(p.path))
      .map(summaryOf)
      // an incomplete item has no page
      .filter((s) => !s.item || s.item.valid)
      .filter((s) => !model || inGroup(s, model.name, folder))
      .filter((s) => !tag || tagKeys(s).some((k) => tagMatches(k, tagOf(tag))));
    const parsedFilter = filter ? parseFilter(filter) : null;
    if (filter && !parsedFilter) warnings.push({ code: 'invalid_list_setting', setting: 'filter', value: filter });
    const filterField = parsedFilter && fieldOf(parsedFilter.field);
    const dated = !picked.length && datedFilter(filterField, parsedFilter);
    const passes = filterField ? filterBy(filterField, parsedFilter, today) : () => true;
    const later = dated ? laterBy(filterField, today) : () => false;
    if (filterField) candidates = candidates.filter((s) => passes(s) || later(s));
    const current = (siteMap.pages || []).find((p) => p.path === currentPath);
    const fieldSort = SORTS[sort] ? null : fieldOf(sort.replace(/^-/, ''));
    const order = fieldSort ? sortBy(fieldSort, sort.startsWith('-')) : SORTS[sort] || SORTS.path;
    let ordered = isRelated ? related(candidates, current && summaryOf(current)) : candidates.sort(order);
    if (picked.length) {
      // chosen by hand: those pages, in that order
      const byId = new Map((siteMap.pages || []).map((p) => [p.fileId, p]));
      // a link to the page's file (written in Docs), or to its address (chosen in the console)
      const byAddress = new Map((siteMap.pages || []).map((p) => [p.path, p]));
      ordered = picked.flatMap((link) => {
        const page = byId.get(link.fileId) || byAddress.get(link.href);
        const summary = page && summaryOf(page);
        if (summary && (!summary.item || summary.item.valid) && language.has(page.path)) return [summary];
        warnings.push({ code: 'item_not_on_site', target: link.text || link.href });
        return [];
      });
    }
    let found = (dated ? ordered.filter(passes) : ordered).slice(0, limit || undefined);
    let shown = null;
    if (dated) {
      // in order: the items shown on the build's day, and the others a later day may show
      const visible = new Set(found);
      found = ordered.slice(0, limit ? Math.max(ordered.indexOf(found[found.length - 1]) + 1, limit) + DATED_SPARE : undefined);
      shown = (s) => visible.has(s);
    }
    if (found.length === 0 && !isRelated) warnings.push({ code: 'empty_list_pages', prefix: modelName || prefix });
    return {
      ...block,
      rows: found.map((s) => [
        { kind: 'link', href: s.path, text: s.title, fileId: s.fileId },
        describe(s.description),
        ...(s.image ? [s.image] : []),
      ]),
      meta: found.map((s) => ({ tags: s.tags || [], date: s.date || null, ...(dated ? { when: s.item.fields[filterField.name], later: !shown(s) } : {}) })),
      // the browser script of `list-pages--dated` keeps it up to date
      ...(dated ? { variants: [...block.variants, 'dated'], dated: { op: parsedFilter.op, limit: limit || null } } : {}),
    };
  };
  return { ...mapBlocks(tree, fill), warnings, watches };
}

/**
 * Fills `breadcrumb` blocks: each folder's index page, then the current page.
 * The `home` variant adds a first item (label from a `home | …` row or the
 * catalog); a single item carries no information, so it renders nothing.
 */
/** breadcrumbTrail(path, siteMap, summaries, language) -> { items: [{ text, path, current }], deps }: the levels from the language's home to the page; path is null where no page is */
function breadcrumbTrail(path, siteMap, summaries, language = ONE_LANGUAGE) {
  const deps = [];
  const byPath = new Map((siteMap.pages || []).map((p) => [p.path, p]));
  // the trail starts at the language's home, not at its folder
  const segments = path.slice(language.prefix.length - 1).split('/').filter(Boolean);
  const items = segments.map((segment, i) => {
    const prefix = `${language.prefix}${segments.slice(0, i + 1).join('/')}/`;
    const last = i === segments.length - 1;
    const target = byPath.get(prefix);
    if (target && !last) deps.push(target.fileId);
    const title = summaries.get(target?.fileId)?.title || target?.title || segment;
    return { text: title, path: target || last ? prefix : null, current: last };
  });
  return { items, deps };
}

function resolveBreadcrumb(tree, page, siteMap, summaries, language = ONE_LANGUAGE) {
  const { items: levels, deps } = breadcrumbTrail(page.path, siteMap, summaries, language);
  const trail = levels.map((l) => ({ text: l.text, href: l.current ? null : l.path, current: l.current }));
  const fill = (block) => {
    if (block.type !== 'breadcrumb') return block;
    const homeRow = (block.rows || []).find((row) => slugify(row[0]?.text || '') === 'home');
    const home = block.variants.includes('home') ? [{ text: homeRow?.[1]?.text || null, href: language.prefix, current: false }] : [];
    const items = [...home, ...trail];
    return { ...block, items: items.length > 1 ? items : [] };
  };
  const out = mapBlocks(tree, fill);
  return { ...out, summaryDeps: [...(tree.summaryDeps || []), ...deps] };
}

const HEADING = /<h([23])>(.*?)<\/h\1>/g;

/**
 * Fills `toc` blocks with the page's own h2 headings (h3 too with `deep`) and
 * gives h2 and h3 headings unique anchors, so a link can reach either. Pages without
 * a toc are returned as is.
 */
function resolveToc(tree) {
  const tocs = [];
  mapBlocks(tree, (b) => {
    if (b.type === 'toc') tocs.push(b);
    return b;
  });
  if (tocs.length === 0) return tree;
  const deep = tocs.some((b) => b.variants.includes('deep'));
  const used = new Map();
  const items = [];
  const anchor = (text, level) => {
    const base = slugify(text) || 'section';
    const n = (used.get(base) || 0) + 1;
    used.set(base, n);
    const id = n === 1 ? base : `${base}-${n}`;
    if (level === 2 || deep) items.push({ text, id, level });
    return id;
  };
  const anchored = mapBlocks(tree, (b) => {
    // a title component's heading counts like a heading of the text
    if (b.type === 'title' && (b.level === 2 || b.level === 3) && b.text) return { ...b, anchor: anchor(b.text, b.level) };
    if (b.type !== 'text') return b;
    const html = b.html.replace(HEADING, (whole, level, inner) => {
      const id = anchor(htmlToText(inner), Number(level));
      return `<h${level} id="${id}">${inner}</h${level}>`;
    });
    return { ...b, html };
  });
  const warnings = [...(tree.warnings || []), ...(items.length ? [] : [{ code: 'empty_toc' }])];
  return { ...mapBlocks(anchored, (b) => (b.type === 'toc' ? { ...b, items } : b)), warnings };
}

/**
 * Derived components (declared by a theme) become their core component, keeping
 * their name as a hook and their defaults. Runs right after parsing, so every
 * later step sees the core type.
 */
function applyDerived(tree, components = {}) {
  if (Object.keys(components).length === 0) return tree;
  return mapBlocks(tree, (block) => {
    const spec = components[block.type];
    if (!spec?.extends) return block;
    const variants = [...spec.variants, ...block.variants.filter((v) => !spec.variants.includes(v))];
    return { ...block, type: spec.extends, variants, derived: block.type, chain: spec.chain || [block.type], defaults: spec.defaults };
  });
}

/**
 * Fills `language-switcher` blocks (in the page or its header) with every
 * language: the page's version in it, or that language's home when the page is
 * not translated. A site in one language gets no items, so nothing renders.
 * alternates: [{ tag, name, path, prefix, current }]
 */
function resolveLanguageSwitcher(tree, alternates = []) {
  const items =
    alternates.length > 1
      ? alternates.map((a) => ({ tag: a.tag, name: a.name, code: a.tag.split('-')[0].toUpperCase(), href: a.prefix, current: Boolean(a.current), translated: Boolean(a.path) }))
      : [];
  return mapBlocks(tree, (block) => (block.type === 'language-switcher' ? { ...block, items } : block));
}

/**
 * Fills `nav` blocks with their menu and `pager` blocks with the pages around the current
 * one in theirs (nav-menu.js). pages: the summaries of the page's language; home: its home
 * address; addressOf(link): where a link leads; current: the page's own address.
 */
function resolveNav(tree, { pages, home, addressOf, current = null }) {
  const warnings = [...(tree.warnings || [])];
  const watches = [...(tree.watches || [])];
  // the pages a menu may show: those it names, and the ones under its root or its opened items
  const watch = (settings) => {
    if (settings.order !== 'manual') return watches.push(`p:${settings.root ? addressOf(settings.root) : home}`);
    return watches.push(...settings.items.map((link) => `${settings.depth > 0 ? 'p' : 'a'}:${addressOf(link)}`));
  };
  const out = mapBlocks(tree, (block) => {
    if (block.type === 'nav' || block.type === 'pager') watch(navSettings(block));
    if (block.type === 'pager') {
      const settings = navSettings(block);
      const links = pagerLinks({ settings, pages, home, addressOf, current });
      warnings.push(...settings.warnings, ...links.warnings);
      return { ...block, previous: links.previous, next: links.next };
    }
    if (block.type !== 'nav') return block;
    const settings = navSettings(block);
    const menu = navMenu({ settings, pages, home, addressOf, current });
    warnings.push(...settings.warnings, ...menu.warnings);
    return { ...block, items: menu.items };
  });
  return { ...out, warnings, watches };
}

/** Fills `site-logo` blocks without an image of their own with the site's logo, or its name. */
function resolveSiteLogo(tree, { logo, name }) {
  return mapBlocks(tree, (block) => {
    if (block.type !== 'site-logo') return block;
    const own = (block.rows || []).flat().find((cell) => cell?.kind === 'image');
    return { ...block, rows: [[own || logo].filter(Boolean)], text: name };
  });
}

module.exports = {
  resolveNav,
  resolveSiteLogo,
  resolveLanguageSwitcher,
  prepareTree,
  mapBlocks,
  applyDerived,
  resolveTeasers,
  resolveListPages,
  resolveBreadcrumb,
  breadcrumbTrail,
  resolveToc,
};
