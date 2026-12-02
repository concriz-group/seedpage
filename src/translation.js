'use strict';

/**
 * Translating SeedPage into a language (docs/translating.md): its texts as rows, each with
 * the shipped languages beside it and the language's own text to fill. A row is a text by
 * its key; a text with plural forms gives a row per form the language's rules have ("key#few");
 * the config words (keywords) come last, as "keywords.yes" with words separated by commas.
 * A form English lacks falls back to "other", and the config words are extra: both optional.
 */

const { shippedLanguages } = require('./locales');

const PLACEHOLDER = /\{(\w+)\}/g;
const KEYWORDS = 'keywords.';

const formsOf = (tag) => {
  try {
    return new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
  } catch {
    return ['one', 'other'];
  }
};
// the forms in the usual order (zero, one, two, few, many, other), English's always there
const ORDER = ['zero', 'one', 'two', 'few', 'many', 'other'];
const pluralForms = (tag, english) => ORDER.filter((f) => formsOf(tag).includes(f) || f in english);

const textOf = (message, form) => (message && typeof message === 'object' ? message[form] ?? message.other ?? '' : message ?? '');
const placeholders = (text) => [...new Set([...String(text).matchAll(PLACEHOLDER)].map((m) => m[1]))].sort().join(',');

/** rowsOf(catalogs, tag) -> [{ id, key, form?, optional, english }]: the rows to translate, in English's order */
function rowsOf(catalogs, tag) {
  const en = catalogs.en;
  const rows = [];
  for (const [key, message] of Object.entries(en.messages)) {
    if (message && typeof message === 'object') {
      for (const form of pluralForms(tag, message)) rows.push({ id: `${key}#${form}`, key, form, optional: !(form in message), english: textOf(message, form) });
    } else rows.push({ id: key, key, optional: false, english: message });
  }
  for (const word of Object.keys(en.keywords || {})) rows.push({ id: `${KEYWORDS}${word}`, key: word, keyword: true, optional: true, english: (en.keywords[word] || []).join(', ') });
  return rows;
}

/** valuesOf(catalogs, tag, catalog) -> { id: text }: a language's file as the rows' values */
function valuesOf(catalogs, tag, catalog) {
  const out = {};
  for (const row of rowsOf(catalogs, tag)) {
    const text = row.keyword ? (catalog?.keywords?.[row.key] || []).join(', ') : row.form ? catalog?.messages?.[row.key]?.[row.form] : catalog?.messages?.[row.key];
    if (text) out[row.id] = text;
  }
  return out;
}

/**
 * translationRows(catalogs, tag, draft) -> { tag, languages, rows: [{ id, key, form?, optional, source: { lang: text }, value }], done, total }
 * languages: the shipped ones shown beside it (not the language itself); value: the draft's, else the shipped text
 */
function translationRows(catalogs, tag, draft = {}) {
  const languages = shippedLanguages(catalogs).filter((l) => l !== tag);
  const shipped = catalogs[tag] ? valuesOf(catalogs, tag, catalogs[tag]) : {};
  const rows = rowsOf(catalogs, tag).map((row) => ({
    id: row.id,
    key: row.key,
    ...(row.form ? { form: row.form } : {}),
    optional: row.optional,
    source: Object.fromEntries(languages.map((l) => [l, row.keyword ? (catalogs[l].keywords?.[row.key] || []).join(', ') : textOf(catalogs[l].messages[row.key], row.form || 'other')])),
    value: draft[row.id] ?? shipped[row.id] ?? '',
  }));
  const required = rows.filter((r) => !r.optional);
  return { tag, languages, rows, done: required.filter((r) => r.value.trim()).length, total: required.length };
}

/** checkTranslation(catalogs, tag, values) -> { missing: [id], problems: [id] }: required rows empty; texts whose {placeholders} are not English's */
function checkTranslation(catalogs, tag, values) {
  const rows = rowsOf(catalogs, tag);
  const filled = (row) => String(values[row.id] || '').trim();
  return {
    missing: rows.filter((r) => !r.optional && !filled(r)).map((r) => r.id),
    problems: rows.filter((r) => !r.keyword && filled(r) && placeholders(values[r.id]) !== placeholders(r.english)).map((r) => r.id),
  };
}

/** toCatalog(catalogs, tag, values) -> { messages, keywords }: the language's file; an optional form left empty is left out */
function toCatalog(catalogs, tag, values) {
  const messages = {};
  const keywords = {};
  for (const row of rowsOf(catalogs, tag)) {
    const text = String(values[row.id] || '').trim();
    if (row.keyword) keywords[row.key] = text ? text.split(',').map((w) => w.trim()).filter(Boolean) : [];
    else if (!row.form) messages[row.key] = text;
    else if (text || !row.optional) messages[row.key] = { ...(messages[row.key] || {}), [row.form]: text };
  }
  return { messages, keywords };
}

module.exports = { translationRows, checkTranslation, toCatalog, valuesOf };
