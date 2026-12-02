'use strict';

const FALLBACK = 'en';
const PLACEHOLDER = /\{(\w+)\}/g;

const WELL_FORMED =
  /^(?:(?:[a-z]{2,3}(?:-[a-z]{3}){0,3}|[a-z]{4,8})(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?(?:-(?:[a-z\d]{5,8}|\d[a-z\d]{3}))*(?:-[a-wyz\d](?:-[a-z\d]{2,8})+)*(?:-x(?:-[a-z\d]{1,8})+)?|x(?:-[a-z\d]{1,8})+)$/i;

function caseSubtags(tag) {
  let singletonSeen = false;
  return tag
    .split('-')
    .map((sub, i) => {
      if (sub.length === 1) singletonSeen = true;
      if (i === 0 || singletonSeen) return sub.toLowerCase();
      if (/^[a-z]{4}$/i.test(sub)) return sub[0].toUpperCase() + sub.slice(1).toLowerCase();
      if (/^[a-z]{2}$/i.test(sub)) return sub.toUpperCase();
      return sub.toLowerCase();
    })
    .join('-');
}

function canonicalizeTag(input, { intl = Intl } = {}) {
  if (typeof input !== 'string') return null;
  const tag = input.trim().split(/[.@]/)[0].replace(/_/g, '-');
  if (!WELL_FORMED.test(tag)) return null;
  try {
    return intl.getCanonicalLocales(tag)[0];
  } catch {
    // Intl rejects some well-formed tags (e.g. unusual private-use forms); keep them
    return caseSubtags(tag);
  }
}

/** RFC 4647 lookup order: drop the last subtag, and a singleton left dangling. */
function truncations(tag) {
  const parts = tag.split('-');
  const out = [];
  while (parts.length) {
    out.push(parts.join('-'));
    parts.pop();
    if (parts.at(-1)?.length === 1) parts.pop();
  }
  return out;
}

function intlSupports(locale) {
  try {
    return Intl.PluralRules.supportedLocalesOf(locale).length > 0;
  } catch {
    return false;
  }
}

function resolveLocale(requested, catalogs) {
  const keys = Object.keys(catalogs);
  const find = (tag) => keys.find((k) => k.toLowerCase() === tag.toLowerCase());
  const lookup = (tag) => truncations(tag).map(find).find(Boolean);
  const baseOf = (tag) => tag.split('-')[0].toLowerCase();

  const tag = canonicalizeTag(requested) || FALLBACK;
  const chain = [];
  const add = (key) => {
    if (!key || chain.includes(key)) return;
    chain.push(key);
    for (const fallback of catalogs[key]?.meta?.fallbacks || []) {
      const canonical = canonicalizeTag(fallback);
      if (canonical) add(lookup(canonical));
    }
  };

  add(lookup(tag) || keys.find((k) => baseOf(k) === baseOf(tag)));
  if (!chain.includes(FALLBACK)) chain.push(FALLBACK);

  const intlLocale =
    catalogs[chain[0]]?.meta?.intlLocale ||
    (intlSupports(tag) ? tag : chain.find(intlSupports) || FALLBACK);

  return { tag, chain, intlLocale };
}

function placeholdersOf(message) {
  const forms = typeof message === 'string' ? [message] : Object.values(message || {});
  const names = new Set();
  for (const form of forms) {
    for (const [, name] of String(form).matchAll(PLACEHOLDER)) names.add(name);
  }
  return names;
}

function createTranslator({ catalogs, locale, overrides = {} }) {
  const { tag, chain, intlLocale } = resolveLocale(locale, catalogs);
  const plural = new Intl.PluralRules(intlLocale);
  const number = new Intl.NumberFormat(intlLocale);

  const raw = (key) => {
    if (key.startsWith('site.') && overrides[key] !== undefined) return overrides[key];
    for (const name of chain) {
      const message = catalogs[name]?.messages?.[key];
      if (message !== undefined) return message;
    }
    return key;
  };

  const format = (value) => (typeof value === 'number' ? number.format(value) : String(value));

  const t = (key, params = {}) => {
    const message = raw(key);
    const text =
      typeof message === 'string'
        ? message
        : message[plural.select(Number(params.count))] ?? message.other;
    return text.replace(PLACEHOLDER, (whole, name) =>
      params[name] === undefined ? whole : format(params[name])
    );
  };

  t.locale = tag;
  t.intlLocale = intlLocale;
  t.chain = chain;
  t.raw = raw;
  return t;
}

function sameSet(a, b) {
  return a.size === b.size && [...a].every((x) => b.has(x));
}

/**
 * The messages tab, per language (`key | text | pt-BR | es`): `text` is the main
 * language's, each other column a language's. A `site.*` key overrides that SeedPage
 * text; any other key that is not a SeedPage text is the site's own (for its
 * components, `{{ 'key' | t }}`), falling back to `text` where a language has none.
 *   -> { byLanguage: { tag: { overrides, texts } }, warnings }
 */
function siteMessages(rows, catalogs, tags = ['main']) {
  const english = catalogs[FALLBACK]?.messages || {};
  const [main] = tags;
  const byLanguage = Object.fromEntries(tags.map((tag) => [tag, { overrides: {}, texts: {} }]));
  const warnings = [];
  const columnOf = (row, tag) => Object.entries(row).find(([column]) => column !== 'key' && column !== 'text' && canonicalizeTag(column) === tag)?.[1] || '';
  for (const row of rows) {
    const { key } = row;
    if (!key) continue;
    const known = key.startsWith('site.') || english[key] !== undefined;
    if (known && (!key.startsWith('site.') || english[key] === undefined)) {
      warnings.push({ code: 'unknown_message_override', key });
      continue;
    }
    for (const tag of tags) {
      const own = tag === main ? row.text || columnOf(row, tag) : columnOf(row, tag);
      if (!known) byLanguage[tag].texts[key] = own || row.text || '';
      else if (!own) continue;
      else if (!sameSet(placeholdersOf(own), placeholdersOf(english[key]))) warnings.push({ code: 'invalid_message_override', key, ...(tag === main ? {} : { language: tag }) });
      else byLanguage[tag].overrides[key] = own;
    }
  }
  return { byLanguage, warnings };
}

/** The main language's overrides of SeedPage texts. */
function validateOverrides(rows, catalogs) {
  const { byLanguage, warnings } = siteMessages(rows, catalogs);
  return { overrides: byLanguage.main.overrides, warnings };
}

module.exports = {
  siteMessages,
  FALLBACK,
  canonicalizeTag,
  resolveLocale,
  createTranslator,
  placeholdersOf,
  validateOverrides,
};
