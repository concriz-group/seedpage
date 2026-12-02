'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { headTags, pageTitle } = require('./head');
const { siteSettings } = require('./site-settings');
const { pageSettings } = require('./page-settings');

const settings = siteSettings({ site: [['key', 'value'], ['name', 'Senda']] }).settings;
const props = (rows = []) => pageSettings({ properties: [['key', 'value'], ...rows] }).properties;

test('pageTitle: the site title template, or whichever of the two exists', () => {
  assert.strictEqual(pageTitle('Surf', settings), 'Surf · Senda');
  assert.strictEqual(pageTitle('', settings), 'Senda');
  assert.strictEqual(pageTitle('Surf', { ...settings, name: '' }), 'Surf');
});

test('headTags: an article page with its description, canonical, image, alternates and meta-* tags', () => {
  const tags = headTags({
    title: 'Surf <camps>',
    properties: props([['description', 'Waves & sun'], ['meta-google-site-verification', 'abc']]),
    settings,
    address: 'https://senda.com',
    path: '/en/surf/',
    image: 'https://senda.com/assets/x.jpg',
    favicon: { href: '/favicon.png', type: 'image/png' },
    language: 'pt-BR',
    alternates: [{ tag: 'en', path: '/en/surf/', main: true }, { tag: 'pt-BR', path: '/pt-br/surf/' }, { tag: 'es', path: null }],
  }).split('\n');
  assert.deepStrictEqual(tags, [
    '<title>Surf &lt;camps&gt; · Senda</title>',
    '<meta name="description" content="Waves &amp; sun">',
    '<link rel="canonical" href="https://senda.com/en/surf/">',
    '<link rel="alternate" hreflang="en" href="https://senda.com/en/surf/">',
    '<link rel="alternate" hreflang="pt-BR" href="https://senda.com/pt-br/surf/">',
    '<link rel="alternate" hreflang="x-default" href="https://senda.com/en/surf/">',
    '<meta property="og:title" content="Surf &lt;camps&gt;">',
    '<meta property="og:description" content="Waves &amp; sun">',
    '<meta property="og:type" content="article">',
    '<meta property="og:url" content="https://senda.com/en/surf/">',
    '<meta property="og:site_name" content="Senda">',
    '<meta property="og:locale" content="pt_BR">',
    '<meta property="og:image" content="https://senda.com/assets/x.jpg">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="generator" content="SeedPage">',
    '<link rel="icon" href="/favicon.png" type="image/png">',
    '<meta name="google-site-verification" content="abc">',
  ]);
});

test('headTags: an index page is a website; noindex and an absolute canonical are kept', () => {
  const tags = headTags({ title: 'Home', properties: props([['noindex', 'yes'], ['canonical', 'https://other.example/']]), settings, isIndex: true });
  assert.match(tags, /<meta name="robots" content="noindex/);
  assert.match(tags, /<link rel="canonical" href="https:\/\/other\.example\/">/);
  assert.match(tags, /og:type" content="website"/);
  assert.match(tags, /twitter:card" content="summary"/);
  assert.doesNotMatch(headTags({ title: 'x', properties: props(), settings }), /canonical/);
  assert.match(headTags({ title: 'x', properties: props(), settings, noindex: true }), /noindex/);
});

test('headTags: the generator tag names SeedPage, without a version, unless the site turns it off', () => {
  assert.match(headTags({ title: 'x', properties: props(), settings }), /<meta name="generator" content="SeedPage">/);
  assert.doesNotMatch(headTags({ title: 'x', properties: props(), settings: { ...settings, generator: false } }), /generator/);
});

test('headTags: a share image of known size says it, so a preview shows it on the first share', () => {
  const tags = headTags({ title: 'x', properties: props(), settings, image: 'https://s.example/a-share.jpg', imageSize: { width: 1200, height: 630 } });
  assert.match(tags, /<meta property="og:image" content="https:\/\/s\.example\/a-share\.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">/);
  assert.doesNotMatch(headTags({ title: 'x', properties: props(), settings, imageSize: { width: 1200, height: 630 } }), /og:image/);
});
