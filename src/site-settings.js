'use strict';

/**
 * The site settings (`conf/site`): its keys, each with a default, and the
 * optional `theme` tab of token values. The only reader of that Sheet's values.
 */

const { keyValues, list, text } = require('./sheet-tabs');
const { canonicalizeTag } = require('./i18n');
const { domainOf } = require('./link-rules');

const KEYS = ['name', 'domain', 'default_language', 'other_languages', 'theme', 'logo', 'title_template', 'default_og_image', 'container_mode', 'home_page', 'item_sources', 'generator', 'llms_txt', 'nofollow_links', 'sponsored_links'];
const NO = ['no', 'off', 'false', '0'];
const YES_NO = ['yes', ...NO];
const MODES = ['simple', 'nested'];
const DEFAULT_TITLE_TEMPLATE = '{title} · {site}';

const EXTERNAL = 'external';

/** The domains a link rule names; an entry that is no domain is left out with a warning */
function ruleDomains(key, value, warnings) {
  const out = [];
  for (const entry of list(value)) {
    const domain = domainOf(entry);
    if (domain) out.push(domain);
    else warnings.push({ code: 'invalid_link_rule', key, value: entry });
  }
  return out;
}

const isExternal = (value) => text(value).toLowerCase() === EXTERNAL;

/** The folder of a language in pages/, fragments/ and data/. */
const folderOf = (tag) => tag.toLowerCase();

function languagesOf(values, warnings) {
  const main = canonicalizeTag(values.default_language || '') || 'en';
  if (values.default_language && !canonicalizeTag(values.default_language)) warnings.push({ code: 'invalid_language', value: values.default_language });
  const others = [];
  for (const raw of list(values.other_languages)) {
    const tag = canonicalizeTag(raw);
    if (!tag) warnings.push({ code: 'invalid_language', value: raw });
    else if (tag === main || others.includes(tag)) warnings.push({ code: 'duplicate_language', value: raw });
    else others.push(tag);
  }
  return { main, others };
}

/**
 * siteSettings({ site, theme }, { folderName }) -> { settings, tokens, warnings }
 * site and theme are the rows of the Sheet's tabs; folderName names a site without a name.
 */
function siteSettings(tabs = {}, { folderName = '' } = {}) {
  const values = keyValues(tabs.site);
  const warnings = Object.keys(values)
    .filter((key) => !KEYS.includes(key))
    .map((key) => ({ code: 'unknown_site_setting', key }));
  const { main, others } = languagesOf(values, warnings);
  const mode = text(values.container_mode).toLowerCase() || 'simple';
  if (!MODES.includes(mode)) warnings.push({ code: 'invalid_container_mode', value: values.container_mode });
  const multilingual = others.length > 0;
  const settings = {
    name: values.name || folderName,
    domain: (values.domain || '').replace(/\/+$/, '') || '',
    defaultLanguage: main,
    otherLanguages: others,
    languages: [main, ...others],
    multilingual,
    theme: values.theme || 'base',
    logo: values.logo || '',
    titleTemplate: values.title_template || DEFAULT_TITLE_TEMPLATE,
    defaultOgImage: values.default_og_image || '',
    containerMode: MODES.includes(mode) ? mode : 'simple',
    homePage: values.home_page || (multilingual ? `/${folderOf(main)}/` : '/'),
    // other sites (by their names where sites are built together) whose items this site shows too
    itemSources: text(values.item_sources).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    // the generator tag that names SeedPage in each page, for the tools that count what makes websites
    generator: !NO.includes(text(values.generator).toLowerCase()),
    // llms.txt and llms-full.txt, the files AI answer engines read
    llmsTxt: !NO.includes(text(values.llms_txt).toLowerCase()),
    nofollowLinks: isExternal(values.nofollow_links) ? { external: true, domains: [] } : { external: false, domains: ruleDomains('nofollow_links', values.nofollow_links, warnings) },
    sponsoredLinks: ruleDomains('sponsored_links', values.sponsored_links, warnings),
  };
  return { settings, tokens: keyValues(tabs.theme), warnings };
}

/** validSetting(key, value): whether the author interface may write it (empty goes back to the default). */
function validSetting(key, value) {
  if (!KEYS.includes(key)) return false;
  const raw = text(value);
  if (!raw) return true;
  if (key === 'default_language') return Boolean(canonicalizeTag(raw));
  if (key === 'other_languages') return list(raw).every((tag) => canonicalizeTag(tag));
  if (key === 'container_mode') return MODES.includes(raw.toLowerCase());
  if (key === 'generator' || key === 'llms_txt') return YES_NO.includes(raw.toLowerCase());
  if (key === 'nofollow_links' && isExternal(raw)) return true;
  if (key === 'nofollow_links' || key === 'sponsored_links') return list(raw).every((entry) => domainOf(entry));
  return true;
}

module.exports = { siteSettings, validSetting, folderOf, KEYS, DEFAULT_TITLE_TEMPLATE };
