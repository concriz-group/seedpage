'use strict';

/**
 * A starter in several languages is laid out as a site in several languages:
 * each language in its folder (pages/en/, pages/pt-br/). chooseLanguages gives
 * the package of the site the person asked for: in one language, without
 * folders; in several, each chosen language in its folder. Links between pages
 * and fragments follow, and so do a collection's links to the site's pages ("/pt-br/help/");
 * a link into a language left out leads to the same page
 * in the main one.
 */

const { canonicalizeTag } = require('./i18n');
const { siteSettings, folderOf } = require('./site-settings');
const { nativeName } = require('./site-languages');

const invalid = (tag) => Object.assign(new Error(`not a language: ${tag}`), { code: 'invalid_language', tag });
const tagOf = (input) => canonicalizeTag(String(input || '')) || (() => { throw invalid(input); })();

/** The starter's languages, its main one first: [{ tag, name }] */
const starterLanguages = (pkg) => siteSettings(pkg.conf.site).settings.languages.map((tag) => ({ tag, name: nativeName(tag, tag.split('-')[0]) }));

/**
 * chooseLanguages(pkg, { main, others }) -> the package in those languages.
 * main: any language; when the starter is not written in it, its main language's
 * content is used, declared in `main`. others: the site's other languages: the starter's own are
 * kept, one it lacks gets a copy of the main language's content in its folder, to translate.
 */
function chooseLanguages(pkg, { main, others = [] } = {}) {
  const available = starterLanguages(pkg).map((l) => l.tag);
  const wanted = tagOf(main || available[0]);
  const base = available.includes(wanted) ? wanted : available[0];
  const asked = [...new Set(others.map(tagOf))].filter((t) => t !== base && t !== wanted);
  // each language of the site and the starter's language its content comes from: the starter's
  // own, or for one it lacks, its main language's, to translate there
  const outputs = [[base, base], ...asked.map((t) => [t, available.includes(t) ? t : base])];
  const kept = outputs.filter(([out, src]) => out === src).map(([out]) => out);
  const several = outputs.length > 1;
  const multilingual = available.length > 1;
  const tagOfFolder = new Map(available.map((t) => [folderOf(t), t]));

  // "pt-br/menu" -> { tag: 'pt-BR', rel: 'menu' }; a starter in one language has no folders
  const split = (p) => {
    const [first, ...rest] = p.split('/');
    return multilingual && tagOfFolder.has(first) ? { tag: tagOfFolder.get(first), rel: rest.join('/') } : { tag: available[0], rel: p };
  };
  const nameOf = (tag) => (tag === base ? wanted : tag);
  const place = (tag, rel) => (several ? `${folderOf(nameOf(tag))}/${rel}` : rel);
  // where a link goes from a language's pages: into that language when it comes from its source,
  // into a language kept as it is, else into the main one
  const targetFor = (out, src) => (p) => {
    const { tag, rel } = split(p);
    if (tag === src) return place(out, rel);
    return kept.includes(tag) ? place(tag, rel) : place(base, rel);
  };
  const relinkWith = (target) => {
    const relink = (value) => {
      if (Array.isArray(value)) return value.map(relink);
      if (!value || typeof value !== 'object' || Buffer.isBuffer(value)) return value;
      const out = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, relink(v)]));
      if (typeof value.page === 'string') out.page = target(value.page);
      if (typeof value.fragment === 'string') out.fragment = target(value.fragment);
      return out;
    };
    return relink;
  };
  // a collection's value that is an address of the site, in a language's folder
  const relinkAddress = (target) => (value) => {
    const match = typeof value === 'string' && value.match(/^\/([^/?#]+)\/([^?#]*?)\/?(#.*)?$/);
    if (!match || !multilingual || !tagOfFolder.has(match[1])) return value;
    const moved = target(`${match[1]}/${match[2] || 'index'}`).replace(/(^|\/)index$/, '');
    return `/${moved}${moved ? '/' : ''}${match[3] || ''}`;
  };
  const collection = (target) => (list) => (Array.isArray(list) ? list.map((item) => Object.fromEntries(Object.entries(item).map(([k, v]) => [k, relinkAddress(target)(v)]))) : list);
  const items = (list = []) => outputs.flatMap(([out, src]) => {
    const target = targetFor(out, src);
    return list.filter((item) => split(item.path).tag === src).map((item) => ({ ...item, path: target(item.path), model: relinkWith(target)(item.model) }));
  });
  const byPath = (map = {}, value = (v) => v) => Object.fromEntries(outputs.flatMap(([out, src]) => {
    const target = targetFor(out, src);
    return Object.entries(map).filter(([p]) => split(p).tag === src).map(([p, v]) => [target(p), value(v, target)]);
  }));

  const site = (pkg.conf.site.site || [['key', 'value']]).filter(([key]) => !['default_language', 'other_languages'].includes(key));
  const siteTab = [...site, ['default_language', wanted], ...(several ? [['other_languages', outputs.slice(1).map(([out]) => out).join(', ')]] : [])];
  // i18n: { 'pt-BR': { title, description, labels: { 'hero.jpg': 'Salão' } } }
  const { labels = {}, ...text } = pkg.manifest.i18n?.[base] || {};
  const images = Object.fromEntries(Object.entries(pkg.manifest.images || {}).map(([file, spec]) => [file, labels[file] ? { ...spec, label: labels[file] } : spec]));
  return {
    ...pkg,
    manifest: { ...pkg.manifest, ...text, images, language: wanted },
    conf: { ...pkg.conf, site: { ...pkg.conf.site, site: siteTab } },
    pages: items(pkg.pages),
    fragments: items(pkg.fragments),
    items: items(pkg.items),
    pageSettings: byPath(pkg.pageSettings),
    fragmentSettings: byPath(pkg.fragmentSettings),
    data: byPath(pkg.data, (list, target) => collection(target)(list)),
  };
}

module.exports = { chooseLanguages, starterLanguages };
