'use strict';

/**
 * The site's tags (content/tags, a Sheet editors keep like pages): one tag a row, its slug the
 * same in every language and never changed (a path, `activity/cycling`, makes the tree), a title,
 * and a title per language of the site. Pages name tags by slug; a tag written before the
 * taxonomy, by a title, is still found.
 */

const { slugify } = require('./doc-content');
const { records } = require('./sheet-tabs');

const EMPTY_TAXONOMY = Object.freeze({ tags: [], byKey: {} });

/** tagKey(written) -> its slug: each part of the path a slug ('Activity / Cycling' -> 'activity/cycling') */
const tagKey = (written) => String(written || '').split('/').map(slugify).filter(Boolean).join('/');

/** tagTaxonomy(tabs, languages) -> { taxonomy: { tags: [{ key, title, titles }], byKey }, warnings } */
function tagTaxonomy(tabs, languages) {
  const warnings = [];
  const tags = [];
  const byKey = {};
  for (const row of records(tabs?.tags)) {
    const key = tagKey(row.tag);
    if (!key) continue;
    if (byKey[key]) {
      warnings.push({ code: 'duplicate_tag', tag: key });
      continue;
    }
    const titles = {};
    for (const language of languages) {
      const title = row[language.toLowerCase()];
      if (title) titles[language] = title;
    }
    byKey[key] = { key, title: row.title || key.split('/').pop(), titles };
    tags.push(byKey[key]);
  }
  return { taxonomy: tags.length ? { tags, byKey } : EMPTY_TAXONOMY, warnings };
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** resolveTag(taxonomy, written) -> the slug of the tag a page names: by slug, by one of its titles, else its own slug */
function resolveTag(taxonomy, written) {
  const key = tagKey(written);
  if (taxonomy.byKey[key]) return key;
  const found = taxonomy.tags.find((t) => same(t.title, written) || Object.values(t.titles).some((title) => same(title, written)));
  return found ? found.key : key;
}

/** tagLabel(taxonomy, key, language) -> its title in that language, else its title; null when not in the taxonomy */
function tagLabel(taxonomy, key, language) {
  const tag = taxonomy.byKey[key];
  return tag ? tag.titles[language] || tag.title : null;
}

/** tagMatches(key, wanted): the tag itself, or one under it */
const tagMatches = (key, wanted) => key === wanted || key.startsWith(`${wanted}/`);

/** taxonomyRows(tags, languages) -> the `tags` tab, sorted by slug, a column per language */
const taxonomyRows = (tags, languages) => [
  ['tag', 'title', ...languages],
  ...[...tags].sort((a, b) => a.key.localeCompare(b.key)).map((t) => [t.key, t.title, ...languages.map((l) => t.titles[l] || '')]),
];

module.exports = { EMPTY_TAXONOMY, tagTaxonomy, tagKey, resolveTag, tagLabel, tagMatches, taxonomyRows };
