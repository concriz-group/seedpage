'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { siteSettings, validSetting } = require('./site-settings');

test('an empty Sheet gives every default; the folder names the site', () => {
  const { settings, tokens, warnings } = siteSettings({}, { folderName: 'Senda' });
  assert.deepStrictEqual(settings, {
    name: 'Senda',
    domain: '',
    defaultLanguage: 'en',
    otherLanguages: [],
    languages: ['en'],
    multilingual: false,
    theme: 'base',
    logo: '',
    titleTemplate: '{title} · {site}',
    defaultOgImage: '',
    containerMode: 'simple',
    homePage: '/',
    itemSources: [],
    generator: true,
    llmsTxt: true,
    nofollowLinks: { external: false, domains: [] },
    sponsoredLinks: [],
  });
  assert.deepStrictEqual(tokens, {});
  assert.deepStrictEqual(warnings, []);
});

test('the ten keys are read; languages are canonical; the home page follows the main language', () => {
  const site = [
    ['key', 'value'],
    ['name', 'Senda'],
    ['domain', 'https://senda.com/'],
    ['default_language', 'pt-br'],
    ['other_languages', 'en, es'],
    ['theme', 'senda'],
    ['logo', 'logo.svg'],
    ['title_template', '{title} | {site}'],
    ['default_og_image', 'share.jpg'],
    ['container_mode', 'Nested'],
  ];
  const { settings, tokens } = siteSettings({ site, theme: [['token', 'value'], ['color-primary', '#7a3e1d']] });
  assert.strictEqual(settings.domain, 'https://senda.com');
  assert.deepStrictEqual(settings.languages, ['pt-BR', 'en', 'es']);
  assert.strictEqual(settings.multilingual, true);
  assert.strictEqual(settings.containerMode, 'nested');
  assert.strictEqual(settings.homePage, '/pt-br/');
  assert.strictEqual(settings.titleTemplate, '{title} | {site}');
  assert.deepStrictEqual(tokens, { 'color-primary': '#7a3e1d' });
  assert.strictEqual(siteSettings({ site: [['key', 'value'], ['other_languages', 'en'], ['home_page', '/en/']] }).settings.homePage, '/en/');
});

test('unknown keys, bad languages and a bad container mode warn and fall back', () => {
  const site = [['key', 'value'], ['default_language', '??'], ['other_languages', 'en, xx-!!, en'], ['container_mode', 'deep'], ['header', 'x']];
  const { settings, warnings } = siteSettings({ site });
  assert.strictEqual(settings.containerMode, 'simple');
  assert.deepStrictEqual(settings.languages, ['en']);
  assert.deepStrictEqual(warnings, [
    { code: 'unknown_site_setting', key: 'header' },
    { code: 'invalid_language', value: '??' },
    { code: 'duplicate_language', value: 'en' },
    { code: 'invalid_language', value: 'xx-!!' },
    { code: 'duplicate_language', value: 'en' },
    { code: 'invalid_container_mode', value: 'deep' },
  ]);
});

test('validSetting: known keys only; languages that are languages; a container mode of the two; empty is the default', () => {
  assert.deepStrictEqual(
    [['name', 'X'], ['colour', 'red'], ['default_language', 'pt-BR'], ['default_language', '!!'], ['other_languages', 'en, es'], ['other_languages', 'en, !!'], ['container_mode', 'Nested'], ['container_mode', 'deep'], ['domain', '']].map(([k, v]) => validSetting(k, v)),
    [true, false, true, false, true, false, true, false, true],
  );
});

test('generator: on unless the site says no; validSetting takes only yes or no', () => {
  const generator = (value) => siteSettings({ site: [['key', 'value'], ['generator', value]] }).settings.generator;
  assert.deepStrictEqual(['no', 'No', 'off', 'false', '0', 'yes', ''].map(generator), [false, false, false, false, false, true, true]);
  assert.deepStrictEqual(['yes', 'no', '', 'maybe'].map((v) => validSetting('generator', v)), [true, true, true, false]);
});

test('link rules: nofollow for every outgoing link or for domains, sponsored for domains, written loosely', () => {
  const rules = (rows) => siteSettings({ site: [['key', 'value'], ...rows] });
  const { settings, warnings } = rules([['nofollow_links', 'https://www.Partner.org/x, shop.example.'], ['sponsored_links', 'pay.example, not a domain']]);
  assert.deepStrictEqual(settings.nofollowLinks, { external: false, domains: ['partner.org', 'shop.example'] });
  assert.deepStrictEqual(settings.sponsoredLinks, ['pay.example']);
  assert.deepStrictEqual(warnings, [{ code: 'invalid_link_rule', key: 'sponsored_links', value: 'not a domain' }]);
  assert.deepStrictEqual(rules([['nofollow_links', 'External']]).settings.nofollowLinks, { external: true, domains: [] });
  assert.deepStrictEqual(
    [['nofollow_links', 'external'], ['nofollow_links', 'a.com, b.org'], ['nofollow_links', 'a.com, ??'], ['sponsored_links', 'external'], ['sponsored_links', 'pay.example'], ['sponsored_links', '']].map(([k, v]) => validSetting(k, v)),
    [true, true, false, false, true, true],
  );
});

test('llms_txt: the AI files on unless the site says no; validSetting takes only yes or no', () => {
  const llms = (value) => siteSettings({ site: [['key', 'value'], ['llms_txt', value]] }).settings.llmsTxt;
  assert.deepStrictEqual(['no', 'Off', 'yes', ''].map(llms), [false, false, true, true]);
  assert.deepStrictEqual(['yes', 'no', '', 'maybe'].map((v) => validSetting('llms_txt', v)), [true, true, true, false]);
});
