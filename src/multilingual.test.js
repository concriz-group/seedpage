'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const b = require('../fixtures/docs-builder');
const { build } = require('./pipeline');
const { driveSite, fileIdFor } = require('./drive-site');
const { createFakeDrive } = require('./drive-client');

const id = (key, path) => fileIdFor('ML', key, path);
const link = (path) => `https://docs.google.com/document/d/${id('pages', path)}/edit`;
const main = b.table([[b.cell('main')]]);
const page = (title, ...content) => b.doc('x', title, [main, b.h1(title), ...content]);
const header = () => b.doc('h', 'header', [b.table([[b.cell('nav')]]), b.table([[b.cell('language-switcher')]])]);
const STRUCTURE = [['component_id', 'component_type', 'parent', 'editable', 'element', 'fragment'], ['header', 'fragment', '', '', 'header', 'header'], ['main', 'container', '', 'yes', 'main', '']];

const SPEC = {
  id: 'ML',
  conf: {
    site: { site: [['key', 'value'], ['name', 'Senda'], ['domain', 'https://senda.example'], ['default_language', 'en'], ['other_languages', 'pt-BR']] },
    templates: { home: { structure: STRUCTURE }, page: { structure: STRUCTURE } },
  },
  content: {
    pages: {
      'en/index': page('Home', b.p([b.t('About us', { link: link('en/about') })])),
      'en/about': page('About'),
      'en/team': page('Team'),
      'pt-br/index': page('Início', b.p([b.t('Sobre', { link: link('en/about') })])),
      'pt-br/about': page('Sobre'),
      index: page('Stray'),
    },
    fragments: { 'en/header': header(), 'pt-br/header': header(), footer: b.doc('f', 'footer', [b.p('x')]) },
  },
};

const run = () => {
  const site = driveSite(SPEC);
  return build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false } });
};
const html = (out, path) => out.files.find((f) => f.path === path)?.content;

test('languages: each language under its prefix; the root shows the home page; stray pages warn', async () => {
  const out = await run();
  const paths = out.files.map((f) => f.path);
  for (const p of ['/en/index.html', '/en/about/index.html', '/pt-br/index.html', '/pt-br/about/index.html']) assert.ok(paths.includes(p), p);
  assert.strictEqual(html(out, '/index.html'), html(out, '/en/index.html'), 'no redirect page flashes before the home page');
  assert.match(html(out, '/index.html'), /<link rel="canonical" href="https:\/\/senda\.example\/en\/">/);
  assert.match(html(out, '/pt-br/index.html'), /<html lang="pt-BR"[ >]/);
  assert.deepStrictEqual(out.report.warnings.filter((w) => /outside_language/.test(w.code)).map((w) => [w.code, w.path]), [['page_outside_language', 'index'], ['fragment_outside_language', 'footer']]);
});

test('languages: menus, switchers and links stay in the page\'s language', async () => {
  const out = await run();
  const pt = html(out, '/pt-br/index.html');
  const nav = pt.match(/<ul class="nav__list"[\s\S]*?<\/nav>/)[0];
  assert.match(nav, /href="\/pt-br\/about\/">Sobre</);
  assert.doesNotMatch(nav, /\/en\//);
  assert.match(pt, /<a href="\/pt-br\/about\/">Sobre<\/a>/, 'a link to the English page leads to its translation');
  assert.match(pt, /language-switcher[\s\S]*href="\/en\/"/);
  assert.match(html(out, '/en/team/index.html'), /language-switcher[\s\S]*href="\/pt-br\/"/, 'an untranslated page switches to the other language\'s home');
});

test('languages: hreflang alternates, a search index per language and a sitemap with every version', async () => {
  const out = await run();
  const about = html(out, '/en/about/index.html');
  assert.match(about, /<link rel="alternate" hreflang="pt-BR" href="https:\/\/senda\.example\/pt-br\/about\/">/);
  assert.match(about, /<link rel="alternate" hreflang="x-default" href="https:\/\/senda\.example\/en\/about\/">/);
  assert.ok(out.files.some((f) => f.path === '/pt-br/search-index.json'));
  assert.match(JSON.parse(html(out, '/en/search-index.json')).docs.map((d) => d.path).join(' '), /\/en\/about\//);
  assert.match(html(out, '/sitemap.xml'), /<xhtml:link rel="alternate" hreflang="pt-BR" href="https:\/\/senda\.example\/pt-br\/about\/"\/>/);
});

const runWithHome = (homePage) => {
  const site = driveSite({ ...SPEC, conf: { ...SPEC.conf, site: { site: [...SPEC.conf.site.site, ['home_page', homePage]] } } });
  return build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false } });
};

test('languages: home_page sets which page the root shows', async () => {
  const out = await runWithHome('/pt-br/');
  assert.strictEqual(html(out, '/index.html'), html(out, '/pt-br/index.html'));
});

test('languages: a home_page that is no page of the site leaves the root leading there', async () => {
  const out = await runWithHome('/elsewhere/');
  assert.match(html(out, '/index.html'), /<meta http-equiv="refresh" content="0; url=\/elsewhere\/">/);
});
