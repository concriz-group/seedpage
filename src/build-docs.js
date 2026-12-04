#!/usr/bin/env node
'use strict';

/**
 * Writes the documentation pages SeedPage knows about itself (src/docs-pages.js) into a site
 * kept as a folder, under content/pages/<language>/docs/, with their page settings on the
 * `docs` template. Pages it wrote before and no longer writes are removed; hand-written pages
 * are never touched.
 *
 *   npm run docs -- --out <site folder> [--library <address of the component library>] [--library-dir <the library, built>]
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { siteCatalog } = require('./catalog');
const { siteComponents } = require('./component-specs');
const { cliTranslator } = require('./cli');
const { docsPages, exampleHtml } = require('./docs-pages');
const { shippedLanguages } = require('./locales');
const { createMcpTools } = require('./mcp-tools');

const GENERATED = ['components', 'reference'];
const COMPONENTS = path.join(__dirname, 'components');
const STARTERS = path.join(__dirname, '..', 'starters');
const DEMOS = 'demo.seedpage.uk';
const LIBRARY = 'https://demo.seedpage.uk/library/components/';

/** languageNames(['en', 'pt-BR']) -> ['English', 'Portuguese (Brazil)'] */
const languageNames = (tags) => tags.map((tag) => new Intl.DisplayNames(['en'], { type: 'language' }).of(tag));

const id = (...parts) => crypto.createHash('sha256').update(parts.join(':')).digest('hex').slice(0, 12);

/** pageModel(page, language) -> the page file: the main container, the title, the content, every component with a stable id */
function pageModel(page, language) {
  const at = (i) => id(language, page.slug, i);
  const content = page.content.map((b, i) => (b.name ? { ...b, id: at(i) } : b));
  return { title: page.title, content: [{ name: 'main', rows: [], id: at('main') }, { h1: page.title }, ...content, { name: '/main', rows: [], id: at('/main') }] };
}

const settingsModel = (page, language) => ({
  properties: [['key', 'value'], ['description', page.description], ['template', 'docs'], ['doc_id', `content/pages/${language}/docs/${page.slug}.json`]],
});

/** componentFiles(base, dir) -> { 'src/components/<file>': text }: its module, its Liquid parts, its browser scripts */
function componentFiles(base, dir = COMPONENTS) {
  const out = {};
  const add = (rel) => {
    const file = path.join(dir, rel);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) out[`src/components/${rel}`] = fs.readFileSync(file, 'utf8');
  };
  add(`${base}.js`);
  const parts = path.join(dir, base);
  if (fs.existsSync(parts)) for (const f of fs.readdirSync(parts).filter((n) => n.endsWith('.liquid')).sort()) add(`${base}/${f}`);
  const scripts = new Set([`${base}.client.js`, ...[...(out[`src/components/${base}.js`] || '').matchAll(/([a-z][a-z0-9-]*)\.client\b/g)].map((m) => `${m[1]}.client.js`)]);
  for (const s of scripts) add(s);
  return out;
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const jsonFiles = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.json')).map((f) => f.split(path.sep).join('/')).sort() : []);
const blockNames = (file) => (readJson(file).content || []).map((b) => b && b.name).filter(Boolean);

/**
 * starterUses(dir, demos) -> { component: [{ starter, page, href }] }: one place per starter site whose English
 * pages, fragments or templates use the component, a page that shows it first; href is that page in the starter's demo.
 */
function starterUses(dir = STARTERS, demos = DEMOS) {
  const uses = {};
  const add = (name, use) => {
    if (!uses[name]) uses[name] = [];
    if (!uses[name].some((u) => u.starter === use.starter)) uses[name].push(use);
  };
  for (const name of fs.readdirSync(dir).sort()) {
    const root = path.join(dir, name);
    if (!fs.existsSync(path.join(root, 'starter.json'))) continue;
    const starter = readJson(path.join(root, 'starter.json')).title;
    const home = `https://${name}.${demos}/en/`;
    const pages = jsonFiles(path.join(root, 'pages', 'en')).filter((f) => f !== '404.json').sort((a, b) => (a === 'index.json' ? -1 : b === 'index.json' ? 1 : a.localeCompare(b)));
    for (const file of pages) {
      const address = file.slice(0, -5).replace(/(^|\/)index$/, '');
      const page = readJson(path.join(root, 'pages', 'en', file)).title;
      for (const block of blockNames(path.join(root, 'pages', 'en', file))) add(block, { starter, page, href: `${home}${address ? `${address}/` : ''}` });
    }
    for (const file of jsonFiles(path.join(root, 'fragments', 'en'))) for (const block of blockNames(path.join(root, 'fragments', 'en', file))) add(block, { starter, page: null, href: home });
    for (const file of jsonFiles(path.join(root, 'conf', 'templates'))) {
      for (const row of (readJson(path.join(root, 'conf', 'templates', file)).structure || []).slice(1)) add(row[1], { starter, page: null, href: home });
    }
  }
  return uses;
}

/** libraryExamples(dir, names) -> { name: html } from a built component library, for the components it has */
function libraryExamples(dir, names) {
  const examples = {};
  for (const name of names) {
    const file = path.join(dir, 'components', name, 'index.html');
    const html = fs.existsSync(file) ? exampleHtml(fs.readFileSync(file, 'utf8')) : null;
    if (html) examples[name] = html;
  }
  return examples;
}

/** sitePictures(site, names) -> { name: asset path } for the components whose picture (npm run docs:examples) is in the site */
const sitePictures = (site, names) => Object.fromEntries(names.filter((n) => fs.existsSync(path.join(site, 'content', 'assets', 'docs', 'components', `${n}.png`))).map((n) => [n, `docs/components/${n}.png`]));

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

// the JSON files under a folder, as slugs relative to the docs folder
function slugsUnder(docs, folder) {
  const dir = path.join(docs, folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.json')).map((f) => `${folder}/${f.slice(0, -5).split(path.sep).join('/')}`);
}

/** writeDocs(site, pages, language) -> { written, removed } slugs */
function writeDocs(site, pages, language = 'en') {
  const pagesDir = path.join(site, 'content', 'pages', language, 'docs');
  const settingsDir = path.join(site, 'content', 'page-settings', language, 'docs');
  const slugs = new Set(pages.map((p) => p.slug));
  const removed = GENERATED.flatMap((folder) => slugsUnder(pagesDir, folder)).filter((slug) => !slugs.has(slug));
  for (const slug of removed) {
    fs.rmSync(path.join(pagesDir, `${slug}.json`), { force: true });
    fs.rmSync(path.join(settingsDir, `${slug}.json`), { force: true });
  }
  for (const page of pages) {
    writeJson(path.join(pagesDir, `${page.slug}.json`), pageModel(page, language));
    writeJson(path.join(settingsDir, `${page.slug}.json`), settingsModel(page, language));
  }
  return { written: [...slugs], removed };
}

function main(argv = process.argv.slice(2), log = console.log) {
  const arg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
  const out = arg('--out');
  if (!out) throw new Error('npm run docs -- --out <site folder> [--library <address>] [--library-dir <built library>]');
  const t = cliTranslator({ locale: 'en', env: {} });
  const entries = siteCatalog({ components: siteComponents().components });
  const result = writeDocs(out, docsPages(entries, t, { language: 'en', library: arg('--library') || LIBRARY, messages: require('../locales/en.json').messages, settingKeys: require('./site-settings').KEYS, propertyKeys: require('./page-settings').KEYS, languages: languageNames(shippedLanguages()), mcpTools: createMcpTools({ sites: () => [], operations: {}, t }), componentFiles: Object.fromEntries(entries.map((e) => [e.base, componentFiles(e.base)])), uses: starterUses(), examples: arg('--library-dir') ? libraryExamples(arg('--library-dir'), entries.map((e) => e.name)) : {}, pictures: sitePictures(out, entries.map((e) => e.name)) }), 'en');
  log(`${result.written.length} pages written${result.removed.length ? `, ${result.removed.length} removed` : ''}`);
  return result;
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = { writeDocs, pageModel, languageNames, componentFiles, starterUses, libraryExamples, sitePictures, main };
