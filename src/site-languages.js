'use strict';

/**
 * The languages of a site (docs/design/core-model.md §3): either none, and the
 * trees hold the pages directly, or one folder per language in pages/,
 * page-settings/, fragments/ and data/, the default language too, with nothing
 * at their root. Each language is published under its prefix (/en/).
 */

const { folderOf } = require('./site-settings');

/** Its own name, in its own language: "Português", "English". */
function nativeName(tag, of = tag) {
  try {
    const name = new Intl.DisplayNames([tag], { type: 'language' }).of(of);
    return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
  } catch {
    return tag;
  }
}

/** languageNames(tags) -> [{ tag, name }]: each by its own name, the region only when two share a language */
function languageNames(tags) {
  const base = (tag) => tag.split('-')[0];
  return tags.map((tag) => ({ tag, name: nativeName(tag, tags.filter((t) => base(t) === base(tag)).length > 1 ? tag : base(tag)) }));
}

/**
 * siteLanguages(settings, siteMap) -> {
 *   languages: [{ tag, folder, prefix, name, main }],
 *   pages: [page & { language, local }], unplaced: [page & { language, local, missingParent }], warnings,
 *   languageOf(page), fragmentKey(name, tag), dataKey(name, tag), alternates(page), localize(address, tag)
 * }
 * local: the page's address inside its language ("/about/" for "/en/about/").
 * detailPages: pages made from items (item-pages.js), already placed under their parents.
 */
function siteLanguages(settings, siteMap, { detailPages = [] } = {}) {
  const warnings = [];
  const multilingual = settings.multilingual;
  const base = (tag) => tag.split('-')[0];
  const tags = settings.languages;
  const names = languageNames(tags);
  const languages = tags.map((tag, i) => ({ tag, folder: folderOf(tag), prefix: multilingual ? `/${folderOf(tag)}/` : '/', name: names[i].name, main: i === 0 }));
  const byFolder = new Map(languages.map((l) => [l.folder, l]));
  const languageOfPath = (path) => (multilingual ? byFolder.get(path.split('/')[0]) : languages[0]);

  const placed = [];
  for (const page of siteMap.pages) {
    const language = languageOfPath(page.path);
    if (!language || (multilingual && !page.path.includes('/'))) {
      warnings.push({ code: 'page_outside_language', path: page.path });
      continue;
    }
    const local = multilingual ? `/${page.address.slice(language.prefix.length)}` : page.address;
    placed.push({ ...page, language: language.tag, local, prefix: language.prefix });
  }
  // a page needs every page above it, up to its language's home: the first one missing is the one to make
  const addresses = new Set(placed.map((p) => p.address));
  const missingAbove = ({ address, prefix }) => {
    const parts = address.slice(prefix.length).split('/').filter(Boolean);
    for (let i = 0; i < parts.length; i += 1) {
      const above = `${prefix}${parts.slice(0, i).map((s) => `${s}/`).join('')}`;
      if (!addresses.has(above)) return above;
    }
    return null;
  };
  const pages = [];
  const unplaced = [];
  for (const { prefix, ...page } of placed) {
    const parent = missingAbove({ address: page.address, prefix });
    if (!parent) pages.push(page);
    else {
      warnings.push({ code: 'page_without_parent', path: page.path, parent });
      unplaced.push({ ...page, missingParent: parent });
    }
  }
  pages.push(...detailPages);
  for (const [kind, entries] of [['fragment', siteMap.fragments], ['collection', siteMap.data]]) {
    for (const path of Object.keys(entries || {})) {
      const language = languageOfPath(path);
      if (multilingual && (!language || !path.includes('/'))) warnings.push({ code: `${kind}_outside_language`, path });
    }
  }

  const byAddress = new Map(pages.map((p) => [p.address, p]));
  const byTag = new Map(languages.map((l) => [l.tag, l]));
  const inLanguage = (local, tag) => byAddress.get(`${byTag.get(tag).prefix}${local.slice(1)}`) || null;
  const key = (name, tag) => (multilingual ? `${byTag.get(tag).folder}/${name}` : name);
  return {
    languages,
    multilingual,
    pages,
    // pages left out because a page above them is missing, for the author interface to show where
    unplaced,
    warnings,
    languageOf: (page) => byTag.get(page.language),
    fragmentKey: key,
    dataKey: key,
    /** Every language with the page's version in it (null when not translated). */
    alternates: (page) => languages.map((l) => ({ ...l, path: inLanguage(page.local, l.tag)?.address || null, current: l.tag === page.language })),
    /** The address in `tag` of a page address: what a link from a page in `tag` leads to. */
    localize: (address, tag) => {
      const target = byAddress.get(address);
      if (!target || target.language === tag) return address;
      return inLanguage(target.local, tag)?.address || address;
    },
  };
}

module.exports = { languageNames, siteLanguages, nativeName };
