'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { docsPages, componentPage, catalogPage, warningsPage, errorsPage, settingsPage, propertiesPage, templatePage, fieldKindsPage, visitorTextsPage, interfaceTextsPages, shortcutsPage, cliPage, mcpPage, sourceFacts, exampleHtml, referenceIndex, variantLabel, WRITTEN, TEXTS } = require('./docs-pages');
const { writeDocs, pageModel, main } = require('./build-docs');
const { siteCatalog } = require('./catalog');
const { siteComponents } = require('./component-specs');
const { cliTranslator } = require('./cli');

const t = cliTranslator({ locale: 'en', env: {} });
const entries = siteCatalog({ components: siteComponents().components });
const entry = (name) => entries.find((e) => e.name === name);
const LIBRARY = 'https://lib.test/components/';
const text = (page) => JSON.stringify(page.content);

test('componentPage: purpose, the library link, fields with kinds, variants as written, the Doc table and the JSON block', () => {
  const page = componentPage(entry('cards'), t, { library: LIBRARY });
  assert.strictEqual(page.slug, 'components/cards');
  assert.strictEqual(page.title, 'Cards');
  assert.strictEqual(page.description, t('component.cards.purpose'));
  assert.deepStrictEqual(page.content.filter((b) => b.h2).map((b) => b.h2), ['When to use it', 'When not to', 'Accessibility', 'Related components', 'See it live', 'Fields', 'Variants', 'From a collection', 'In Google Docs', 'In a page file']);
  assert.match(text(page), /"href":"https:\/\/lib\.test\/components\/cards\/"/);
  const [fields, variants, doc] = page.content.filter((b) => b.name === 'table');
  assert.deepStrictEqual(fields.rows[0], ['Field', 'Key', 'Kind', 'Required']);
  assert.deepStrictEqual(fields.rows[1], ['Image', 'image', 'An image from the assets, with its description', 'No']);
  assert.deepStrictEqual(variants.rows[1], ['Two columns', 'cards (2-colunas)']);
  assert.deepStrictEqual(doc.rows.slice(0, 2), [['Image', 'Text', 'Link'], ['cards']], 'the columns named, then the Doc table');
  const json = page.content.find((b) => b.name === 'code' && b.rows[1][1] === 'JSON');
  assert.strictEqual(JSON.parse(json.rows[0][1].map((l) => l.text).join('\n')).name, 'cards');
});

test('componentPage: required fields, no variants, no fields, unknown kinds and labels', () => {
  const note = componentPage(entry('steps'), t, { library: LIBRARY });
  assert.match(text(note), /\["Title","title","Plain text, one line","Yes"\]/);
  assert.match(text(note), /no variants of its own/);
  const bare = componentPage({ name: 'odd', base: 'odd', variants: [], form: 'other', fields: [], example: [], fixed: [] }, t, { library: LIBRARY });
  assert.strictEqual(bare.title, 'odd');
  assert.match(text(bare), /has no fields/);
  const odd = componentPage({ name: 'odd', base: 'odd', variants: ['x'], form: 'keyed', fields: [{ name: 'q', kind: 'strange', label: 'Q' }], example: [], fixed: [] }, t, { library: LIBRARY });
  assert.match(text(odd), /\["Q","q","strange","No"\]/);
  assert.match(text(odd), /\["x","odd \(x\)"\]/);
});

test('variantLabel: the component’s own label, then the shared one, then the name', () => {
  const tt = (k) => ({ 'component.hero.variant.dark': 'Hero dark', 'component.variant.wide': 'Wide' })[k] || k;
  assert.strictEqual(variantLabel('hero', 'dark', tt), 'Hero dark');
  assert.strictEqual(variantLabel('hero', 'wide', tt), 'Wide');
  assert.strictEqual(variantLabel('hero', 'odd', tt), 'odd');
});

test('docsPages: the catalog by group linking every component page, the fragment left out', () => {
  const pages = docsPages(entries, t, { library: LIBRARY });
  assert.strictEqual(pages[0].slug, 'components/index');
  assert.ok(!pages.some((p) => p.slug === 'components/fragment'));
  assert.strictEqual(pages.length, entries.length);
  const catalog = catalogPage([entry('cards')], t, {});
  assert.deepStrictEqual(catalog.content.filter((b) => b.h2).map((b) => b.h2), ['Lists']);
  assert.match(text(catalog), /cms-ref:content%2Fpages%2Fen%2Fdocs%2Fcomponents%2Fcards\.json/);
});

test('writeDocs: pages and settings on the docs template; pages no longer written are removed, others kept', () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-'));
  const docs = path.join(site, 'content/pages/en/docs');
  fs.mkdirSync(path.join(docs, 'components'), { recursive: true });
  fs.writeFileSync(path.join(docs, 'components/gone.json'), '{}');
  fs.writeFileSync(path.join(docs, 'tutorial.json'), '{}');
  const page = { slug: 'components/cards', title: 'Cards', description: 'D', content: [{ p: 'x' }, { name: 'note', rows: [] }] };
  assert.deepStrictEqual(writeDocs(site, [page]), { written: ['components/cards'], removed: ['components/gone'] });
  assert.ok(!fs.existsSync(path.join(docs, 'components/gone.json')));
  assert.ok(fs.existsSync(path.join(docs, 'tutorial.json')));
  const written = JSON.parse(fs.readFileSync(path.join(docs, 'components/cards.json'), 'utf8'));
  assert.deepStrictEqual(written, pageModel(page, 'en'));
  assert.deepStrictEqual(written.content.map((b) => b.name || Object.keys(b)[0]), ['main', 'h1', 'p', 'note', '/main']);
  assert.match(written.content[3].id, /^[0-9a-f]{12}$/);
  const settings = JSON.parse(fs.readFileSync(path.join(site, 'content/page-settings/en/docs/components/cards.json'), 'utf8'));
  assert.deepStrictEqual(settings.properties.slice(1), [['description', 'D'], ['template', 'docs'], ['doc_id', 'content/pages/en/docs/components/cards.json']]);
  assert.deepStrictEqual(writeDocs(fs.mkdtempSync(path.join(os.tmpdir(), 'docs-')), []), { written: [], removed: [] });
});

test('main: writes the whole catalog, says how many, and needs --out', () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-'));
  const lines = [];
  const result = main(['--out', site], (l) => lines.push(l));
  assert.strictEqual(result.written.length, entries.length + 12 + TEXTS.en.interfaceScreens.length);
  assert.deepStrictEqual(lines, [`${entries.length + 12 + TEXTS.en.interfaceScreens.length} pages written`]);
  fs.writeFileSync(path.join(site, 'content/pages/en/docs/components/old.json'), '{}');
  main(['--out', site, '--library', LIBRARY], (l) => lines.push(l));
  assert.strictEqual(lines[1], `${entries.length + 12 + TEXTS.en.interfaceScreens.length} pages written, 1 removed`);
  assert.throws(() => main([]), /--out/);
});

test('docs texts: every component has when to use it, when not and accessibility; related ones exist', () => {
  for (const e of entries.filter((x) => x.name !== 'fragment')) {
    const w = WRITTEN.en.components[e.base];
    assert.ok(w, `${e.base} has no docs text`);
    for (const key of ['use', 'avoid', 'accessibility']) assert.ok(w[key]?.length > 20, `${e.base}.${key}`);
    for (const name of w.related) assert.ok(entry(name) && name !== 'fragment', `${e.base} relates to unknown ${name}`);
  }
  const page = componentPage(entry('cards'), t, { library: LIBRARY });
  assert.deepStrictEqual(page.content.find((b) => b.ul).ul[0], [{ link: 'Teaser', href: 'cms-ref:content%2Fpages%2Fen%2Fdocs%2Fcomponents%2Fteaser.json' }]);
});

test('warningsPage: every warning once, by subject, the rest under Other', () => {
  const messages = require('../locales/en.json').messages;
  const page = warningsPage(messages);
  const codes = page.content.filter((b) => b.name === 'table').flatMap((b) => b.rows.slice(1).map((r) => r[0].text));
  const all = Object.keys(messages).filter((k) => k.startsWith('editor.warning.'));
  assert.strictEqual(codes.length, all.length);
  assert.strictEqual(new Set(codes).size, codes.length);
  const odd = warningsPage({ 'editor.warning.zzz_strange': 'Odd {thing}.', 'editor.warning.missing_title': 'No title.', other: 'x' });
  assert.deepStrictEqual(odd.content.filter((b) => b.h2).map((b) => b.h2), ['Pages and links', 'Other']);
  assert.deepStrictEqual(odd.content.at(-1).rows[1], [{ text: 'zzz_strange' }, 'Odd {thing}.', '']);
});

test('warningsPage: what to do about every warning SeedPage has', () => {
  const messages = require('../locales/en.json').messages;
  const rows = warningsPage(messages).content.filter((b) => b.name === 'table').flatMap((b) => b.rows);
  assert.ok(rows.filter((r) => r[0] === 'Code').every((r) => r.length === 3 && r[2] === 'How to fix'));
  const missing = rows.filter((r) => r[0] !== 'Code' && !r[2]).map((r) => r[0].text);
  assert.deepStrictEqual(missing, []);
  assert.match(rows.find((r) => r[0].text === 'missing_title')[2], /Heading 1/);
});

test('errorsPage: every error of the list and the wizard once, by subject, with what to do', () => {
  const messages = require('../locales/en.json').messages;
  const page = errorsPage(messages);
  const rows = page.content.filter((b) => b.name === 'table').flatMap((b) => b.rows.slice(1));
  const texts = new Set(Object.keys(messages).filter((k) => /^(wizard|author)\.error\./.test(k)).map((k) => `${k.split('.').pop()} ${messages[k]}`));
  assert.strictEqual(rows.length, texts.size);
  for (const row of rows) assert.strictEqual(row.length, 3);
  const odd = errorsPage({ 'wizard.error.repo_taken': 'Taken {repo}.', 'author.error.repo_taken': 'Taken {repo}.', 'author.error.zzz': 'Odd.', 'wizard.error.too_large': 'Big.', other: 'x' });
  assert.deepStrictEqual(odd.content.filter((b) => b.h2).map((b) => b.h2), ['GitHub', 'Editing pages', 'Other']);
  assert.deepStrictEqual(odd.content.find((b) => b.h2 === 'GitHub' ) && odd.content[odd.content.findIndex((b) => b.h2 === 'GitHub') + 1].rows[1], [{ text: 'repo_taken' }, 'Taken {repo}.', '']);
  assert.ok(odd.content.at(-1).rows[1][2].length > 10);
});

test('referenceIndex and docsPages: the reference section links its pages, only when texts are given', () => {
  const index = referenceIndex([{ slug: 'reference/warnings', title: 'Warnings', description: 'All of them.' }]);
  assert.deepStrictEqual(index.content[2].ul[0], [{ link: 'Warnings', href: 'cms-ref:content%2Fpages%2Fen%2Fdocs%2Freference%2Fwarnings.json' }, ': All of them.']);
  const slugs = docsPages(entries, t, { library: LIBRARY, messages: { 'editor.warning.a': 'A' } }).map((p) => p.slug);
  assert.deepStrictEqual(slugs.slice(slugs.indexOf('reference/index'), slugs.indexOf('reference/index') + 12), ['reference/index', 'reference/site-settings', 'reference/page-properties', 'reference/templates', 'reference/field-kinds', 'reference/warnings', 'reference/errors', 'reference/visitor-texts', 'reference/interface-texts/index', 'reference/keyboard-shortcuts', 'reference/commands', 'reference/mcp-tools']);
});

test('settingsPage: every key of the site settings once, by the console group, with its label and default', () => {
  const { KEYS } = require('./site-settings');
  const page = settingsPage(KEYS, t);
  const rows = page.content.filter((b) => b.name === 'table').flatMap((b) => b.rows.slice(1));
  assert.deepStrictEqual(rows.map((r) => r[0].text).sort(), [...KEYS].sort());
  assert.deepStrictEqual(rows.find((r) => r[0].text === 'theme'), [{ text: 'theme' }, 'Theme', rows.find((r) => r[0].text === 'theme')[2], 'base']);
  assert.ok(rows.every((r) => r[2] && r[3]), 'every key says what to write and what empty means');
  const unknown = settingsPage(['strange'], t).content;
  assert.deepStrictEqual(unknown.at(-2), { h2: 'Only in the file' });
  assert.deepStrictEqual(unknown.at(-1).rows[1], [{ text: 'strange' }, '', '', '']);
});

test('propertiesPage: every page property once with its dialog label and default, then meta tags', () => {
  const { KEYS } = require('./page-settings');
  const page = propertiesPage(KEYS, t);
  const rows = page.content.find((b) => b.name === 'table').rows.slice(1);
  assert.deepStrictEqual(rows.map((r) => r[0].text), KEYS);
  assert.ok(rows.every((r) => r[2] && r[3]), 'every key says what to write and what empty means');
  assert.strictEqual(rows.find((r) => r[0].text === 'og_image')[1], t('author.properties.ogImage'));
  assert.strictEqual(rows.find((r) => r[0].text === 'doc_id')[1], '', 'not in the dialog');
  assert.deepStrictEqual(propertiesPage(['odd'], t).content[2].rows[1], [{ text: 'odd' }, '', '', '']);
  assert.match(JSON.stringify(page.content), /meta-author/);
});

test('templatePage: the template, structure and layout columns SeedPage reads, and both grids\' breakpoints', () => {
  const { KNOWN } = require('./layout-rows');
  const page = templatePage();
  const tables = page.content.filter((b) => b.name === 'table').map((b) => b.rows.slice(1));
  const [template, structure, layout, breakpoints] = tables;
  assert.deepStrictEqual(template.map((r) => r[0].text), ['label', 'allowed_models']);
  assert.deepStrictEqual(structure.map((r) => r[0].text), ['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants', 'fields']);
  assert.deepStrictEqual(layout.map((r) => r[0].text).filter((c) => !c.includes(' ')).sort(), [...KNOWN].sort());
  assert.match(structure.find((r) => r[0].text === 'element')[1], /div, section, article, aside, nav, main, header, footer/);
  assert.match(layout.find((r) => r[0].text === 'width')[1], /^content, band, full:/);
  assert.deepStrictEqual(breakpoints.find((r) => r[0].text === 'md'), [{ text: 'md' }, '768px', '768px']);
  assert.deepStrictEqual(breakpoints.find((r) => r[0].text === '2xl'), [{ text: '2xl' }, '', '1536px']);
  assert.ok([...structure, ...layout].every((r) => r[1] && r[2]), 'every column says what to write and what empty means');
});

test('fieldKindsPage: every kind the components use and every model type, each with its texts; unknown ones left blank', () => {
  const { TYPES } = require('./model-sheet');
  const kinds = [...new Set(entries.flatMap((e) => (e.fields || []).map((f) => f.kind)))];
  const page = fieldKindsPage(kinds, TYPES);
  const [components, models, columns, attributes] = page.content.filter((b) => b.name === 'table').map((b) => b.rows.slice(1));
  assert.deepStrictEqual(components.map((r) => r[0].text), kinds);
  assert.deepStrictEqual(models.map((r) => r[0].text), TYPES);
  assert.ok([...components, ...models].every((r) => r[1] && r[2]), 'every kind and type is explained');
  assert.deepStrictEqual(columns.map((r) => r[0].text), ['name', 'type', 'label', 'label:<language>', 'required', 'translated', 'options']);
  assert.deepStrictEqual(attributes.map((r) => r[0].text.split(':')[0]), ['name', 'kind', 'required', 'title', 'choices', 'source'], 'written as code, so no row is read as a table setting');
  assert.deepStrictEqual(fieldKindsPage(['odd'], []).content[2].rows[1], [{ text: 'odd' }, '', '']);
});

test('docsPages: no table row starts with source, which would make the table read its rows as settings of a list', () => {
  const { slugify } = require('./doc-content');
  const pages = docsPages(entries, t, { library: LIBRARY, messages: require('../locales/en.json').messages, settingKeys: require('./site-settings').KEYS, propertyKeys: require('./page-settings').KEYS });
  const taken = pages.flatMap((p) => p.content.filter((b) => b.name === 'table').flatMap((b) => b.rows.filter((r) => r.length >= 2 && slugify(r[0]?.text ?? r[0] ?? '') === 'source').map(() => p.slug)));
  assert.deepStrictEqual(taken, []);
});

test('visitorTextsPage: every site text once, under its component or part, plural forms spelled out', () => {
  const messages = require('../locales/en.json').messages;
  const page = visitorTextsPage(messages, t, { languages: ['English', 'Spanish'] });
  const rows = page.content.filter((b) => b.name === 'table').flatMap((b) => b.rows.slice(1));
  assert.deepStrictEqual(rows.map((r) => r[0].text).sort(), Object.keys(messages).filter((k) => k.startsWith('site.')).sort());
  assert.strictEqual(rows.find((r) => r[0].text === 'site.search.results')[1], 'one: {count} result; other: {count} results');
  assert.match(page.content[0].p, /\(English, Spanish\)/);
  const headings = page.content.filter((b) => b.h2).map((b) => b.h2);
  assert.ok(headings.includes('Carousel') && headings.includes('Common field names'));
  assert.deepStrictEqual([...headings].sort((a, b) => a.localeCompare(b)), headings, 'in alphabetical order');
  assert.ok(visitorTextsPage({ 'site.odd.x': 'X' }, t).content.some((b) => b.h2 === 'odd'), 'a part without a name shows its key');
});

test('languageNames: shipped tags as English names', () => {
  assert.deepStrictEqual(require('./build-docs').languageNames(['en', 'pt-BR', 'es']), ['English', 'Brazilian Portuguese', 'Spanish']);
});

test('interfaceTextsPages: every console and wizard text on exactly one screen, the first page linking each screen', () => {
  const messages = require('../locales/en.json').messages;
  const [index, ...screens] = interfaceTextsPages(messages);
  const tables = screens.flatMap((p) => p.content.filter((b) => b.name === 'table'));
  const keys = tables.flatMap((b) => b.rows.slice(1).map((r) => r[0].text));
  assert.deepStrictEqual([...keys].sort(), Object.keys(messages).filter((k) => k.startsWith('author.') || k.startsWith('wizard.')).sort());
  assert.ok(tables.every((b) => b.rows.length > 1), 'no section is empty');
  assert.ok(screens.every((p) => p.content.some((b) => b.h2)), 'each screen has headings for its contents list');
  assert.strictEqual(index.slug, 'reference/interface-texts/index');
  assert.strictEqual(index.content[2].ul.length, screens.length);
  assert.deepStrictEqual(index.content[2].ul[0][0], { link: 'List of sites texts', href: 'cms-ref:content%2Fpages%2Fen%2Fdocs%2Freference%2Finterface-texts%2Flist-of-sites.json' });
});

test('shortcutsPage: a table per place, each row its keys, where and what', () => {
  const page = shortcutsPage();
  const tables = page.content.filter((b) => b.name === 'table');
  assert.deepStrictEqual(page.content.filter((b) => b.h2).map((b) => b.h2), ['Everywhere', 'Lists', 'Editors', 'Forms']);
  assert.ok(tables.every((b) => b.rows.slice(1).every((r) => r[0].text && r[1] && r[2])));
  assert.ok(tables.flatMap((b) => b.rows).some((r) => r[0].text === 'Shift+Enter'));
});

test('cliPage: every npm script once with what it does and a usage, the catalog\'s usage where it has one', () => {
  const messages = require('../locales/en.json').messages;
  const page = cliPage(messages);
  const scripts = page.content.filter((b) => b.h3).map((b) => b.h3.replace('npm run ', ''));
  assert.deepStrictEqual([...scripts].sort(), Object.keys(require('../package.json').scripts).sort());
  const codes = page.content.filter((b) => b.name === 'code');
  assert.strictEqual(codes.length, scripts.length);
  assert.ok(codes.every((b) => b.rows[0][1].length && b.rows[0][1][0].text), 'every command shows how to run it');
  const build = codes[scripts.indexOf('build')].rows[0][1].map((l) => l.text).join('\n');
  assert.strictEqual(build, messages['cli.build.usage']);
  assert.ok(!cliPage({}).content.some((b) => b.name === 'code' && !b.rows[0][1].length), 'a usage missing from the catalog leaves the code out');
});

test('mcpPage: every tool in the overview and with its arguments, every refusal code', () => {
  const { createMcpTools } = require('./mcp-tools');
  const messages = require('../locales/en.json').messages;
  const tools = createMcpTools({ sites: () => [], operations: {}, t });
  const page = mcpPage(tools, messages);
  const overview = page.content.filter((b) => b.name === 'table')[1].rows.slice(1);
  assert.deepStrictEqual(overview.map((r) => r[0].link), tools.map((x) => x.name));
  assert.deepStrictEqual(overview.find((r) => r[0].link === 'delete_page').slice(1, 2), ['Deletes']);
  assert.deepStrictEqual(overview.find((r) => r[0].link === 'get_site')[0].href, '#get-site');
  assert.deepStrictEqual(page.content.filter((b) => b.h3).map((b) => b.h3), tools.map((x) => x.name));
  const insert = page.content[page.content.findIndex((b) => b.h3 === 'insert_component') + 2].rows;
  assert.deepStrictEqual(insert.find((r) => r[0].text === 'variants').slice(1, 3), ['list of string', 'No']);
  assert.deepStrictEqual(insert.find((r) => r[0].text === 'type').slice(1, 3), ['string', 'Yes']);
  const codes = page.content.at(-1).rows.slice(1).map((r) => r[0].text);
  assert.ok(codes.includes('not_allowed') && codes.includes('signed_out'));
  assert.ok(!mcpPage([{ name: 'x', description: 'X', annotations: {}, inputSchema: {} }], {}).content.some((b) => b.name === 'table' && b.rows[0][0] === 'Argument'), 'no arguments, no table');
});

test('sourceFacts: classes by kind, the visitor texts named or under the component, its files', () => {
  const entry = { base: 'tabs', variants: ['boxed'] };
  const files = {
    'src/components/tabs.js': "t('site.tabs.label'); t(`site.shared.${x}`); const c = 'tabs--enhanced'; // site-tabs__x is another's",
    'src/components/tabs/tabs.liquid': '<div class="{{ classes }}"><ul class="tabs__list"><li class="tabs__tab">',
  };
  const messages = { 'site.tabs.label': 'Tabs', 'site.tabs.more': 'More', 'site.shared.a': 'A', 'site.other': 'O' };
  const facts = sourceFacts(entry, files, messages);
  assert.deepStrictEqual(facts.classes, [['tabs', 'block'], ['tabs__list', 'part'], ['tabs__tab', 'part'], ['tabs--boxed', 'variant'], ['tabs--enhanced', 'state']]);
  assert.deepStrictEqual(facts.texts, ['site.tabs.label', 'site.tabs.more', 'site.shared.a']);
  assert.deepStrictEqual(facts.files, Object.keys(files));
});

test('componentPage with its files: markup, visitor texts, extending, and a note when it has a browser script', () => {
  const carousel = entries.find((e) => e.name === 'carousel');
  const messages = require('../locales/en.json').messages;
  const { componentFiles } = require('./build-docs');
  const page = componentPage(carousel, t, { library: LIBRARY, componentFiles: { carousel: componentFiles('carousel') }, messages });
  const headings = page.content.filter((b) => b.h2).map((b) => b.h2);
  assert.deepStrictEqual(headings.slice(-3), ['Markup and classes', 'Visitor texts', 'Extending it']);
  assert.match(JSON.stringify(page.content.at(-1)), /browser script/);
  assert.ok(page.content.some((b) => b.ul && b.ul.some((r) => r[0] === 'src/components/carousel/carousel.liquid')));
  const steps = componentPage(entries.find((e) => e.name === 'steps'), t, { library: LIBRARY, componentFiles: { steps: componentFiles('steps') }, messages });
  assert.ok(!steps.content.some((b) => b.h2 === 'Visitor texts'), 'no texts, no section');
  assert.ok(!componentPage(carousel, t, { library: LIBRARY }).content.some((b) => b.h2 === 'Extending it'), 'without its files, nothing about them');
});

test('componentPage: a Doc table of three columns or more gets a header row, by field where the fields match', () => {
  const tableOf = (name) => {
    const page = componentPage(entries.find((e) => e.name === name), t, { library: LIBRARY });
    return page.content[page.content.findIndex((b) => b.h2 === 'In Google Docs') + 2].rows;
  };
  assert.deepStrictEqual(tableOf('carousel')[0], ['Image', 'Text', 'Link']);
  assert.deepStrictEqual(tableOf('carousel')[1], ['carousel']);
  assert.deepStrictEqual(tableOf('table')[0], ['Column 1', 'Column 2', 'Column 3']);
  assert.deepStrictEqual(tableOf('quote')[0], ['quote'], 'two columns: the Doc table as it is');
});

test('componentPage: the starter sites that use it, linked; none, no section', () => {
  const uses = { hero: [{ starter: 'Bistro Verde', page: 'Home', href: 'https://restaurant.demo.test/en/' }, { starter: 'Shop', page: null, href: 'https://shop.demo.test/en/' }] };
  const page = componentPage(entry('hero'), t, { library: LIBRARY, uses });
  const at = page.content.findIndex((b) => b.h2 === 'Where it is used');
  assert.deepStrictEqual(page.content[at + 2].ul, [[{ link: 'Bistro Verde: Home', href: 'https://restaurant.demo.test/en/' }], [{ link: 'Shop: on every page', href: 'https://shop.demo.test/en/' }]]);
  assert.ok(!componentPage(entry('steps'), t, { library: LIBRARY, uses }).content.some((b) => b.h2 === 'Where it is used'));
});

test('starterUses: one place per starter, its pages first by address, then fragments and templates', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { starterUses } = require('./build-docs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'starters-'));
  const write = (file, value) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), JSON.stringify(value)); };
  write('cafe/starter.json', { title: 'Cafe' });
  write('cafe/pages/en/index.json', { title: 'Home', content: [{ name: 'main' }, { h1: 'x' }, { name: 'hero' }] });
  write('cafe/pages/en/menu/index.json', { title: 'Menu', content: [{ name: 'table' }, { name: 'hero' }] });
  write('cafe/pages/en/404.json', { title: 'Lost', content: [{ name: 'search' }] });
  write('cafe/fragments/en/header.json', { content: [{ name: 'nav' }] });
  write('cafe/conf/templates/page.json', { structure: [['component_id', 'component_type'], ['crumbs', 'breadcrumb']] });
  write('notes/readme.json', {});
  const uses = starterUses(dir, 'demo.test');
  assert.deepStrictEqual(uses.hero, [{ starter: 'Cafe', page: 'Home', href: 'https://cafe.demo.test/en/' }]);
  assert.deepStrictEqual(uses.table, [{ starter: 'Cafe', page: 'Menu', href: 'https://cafe.demo.test/en/menu/' }]);
  assert.deepStrictEqual(uses.nav, [{ starter: 'Cafe', page: null, href: 'https://cafe.demo.test/en/' }]);
  assert.deepStrictEqual(uses.breadcrumb, [{ starter: 'Cafe', page: null, href: 'https://cafe.demo.test/en/' }]);
  assert.strictEqual(uses.search, undefined, 'the page-not-found page is not a use');
  assert.ok(Object.keys(starterUses()).includes('hero'), 'the shipped starters use components');
});

test('exampleHtml: the first component after the heading, its indentation off, long ones cut', () => {
  const page = (inner) => `<header><div class="col-12">no</div></header><main><div class="row">\n  <div class="col-12">\n    <div class="text"><h1>x</h1></div>\n  </div>\n  <div class="col-12">\n${inner}\n  </div>\n  <div class="col-12">after</div></main>`;
  assert.strictEqual(exampleHtml(page('    <div class="steps">\n      <div class="steps__step">One</div>\n    </div>')), '<div class="steps">\n  <div class="steps__step">One</div>\n</div>');
  const long = exampleHtml(page(Array.from({ length: 50 }, (_, i) => `    <p>${i}</p>`).join('\n'))).split('\n');
  assert.strictEqual(long.length, 41);
  assert.strictEqual(long.at(-1), '<!-- and more -->');
  assert.strictEqual(exampleHtml('<main><div class="col-12">only</div></main>'), null);
  assert.strictEqual(exampleHtml('<p>no main</p>'), null);
});

test('componentPage and libraryExamples: the example\'s HTML under markup, read from a built library', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { libraryExamples, componentFiles } = require('./build-docs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'library-'));
  fs.mkdirSync(path.join(dir, 'components', 'steps'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'components', 'steps', 'index.html'), '<main><div class="col-12">h</div><div class="col-12"><ol class="steps"></ol></div></main>');
  const examples = libraryExamples(dir, ['steps', 'gone']);
  assert.deepStrictEqual(examples, { steps: '<ol class="steps"></ol>' });
  const page = componentPage(entry('steps'), t, { library: LIBRARY, componentFiles: { steps: componentFiles('steps') }, examples });
  const code = page.content[page.content.findIndex((b) => b.h2 === 'Markup and classes') + 4];
  assert.deepStrictEqual(code.rows, [['code', [{ text: '<ol class="steps"></ol>' }]], ['language', 'html']]);
});

test('componentPage and sitePictures: the example\'s picture under its live link when the site has one', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { sitePictures } = require('./build-docs');
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  fs.mkdirSync(path.join(site, 'content', 'assets', 'docs', 'components'), { recursive: true });
  fs.writeFileSync(path.join(site, 'content', 'assets', 'docs', 'components', 'hero.png'), '');
  const pictures = sitePictures(site, ['hero', 'steps']);
  assert.deepStrictEqual(pictures, { hero: 'docs/components/hero.png' });
  const page = componentPage(entry('hero'), t, { library: LIBRARY, pictures });
  const image = page.content[page.content.findIndex((b) => b.h2 === 'See it live') + 2];
  assert.deepStrictEqual(image, { name: 'image', rows: [[{ image: 'docs/components/hero.png', alt: `The ${t('component.hero.name').toLowerCase()} example as the component library shows it in the default theme` }]] });
  assert.ok(!componentPage(entry('steps'), t, { library: LIBRARY, pictures }).content.some((b) => b.name === 'image'));
});

test('componentPage: the warnings its module names and, for a block filled from a collection, the rows that name it', () => {
  const messages = { 'editor.warning.untitled_step': 'Step {number} has no title.', 'editor.warning.unknown_data_source': 'No collection named "{source}".', 'editor.warning.empty_teaser': 'Empty.' };
  const steps = componentPage(entry('steps'), t, { library: LIBRARY, messages, componentFiles: { steps: { 'src/components/steps.js': "({ code: 'untitled_step', number })" } } });
  const at = steps.content.findIndex((b) => b.h2 === 'Warnings it can raise');
  assert.deepStrictEqual(steps.content[at + 2].rows.slice(1), [[{ text: 'untitled_step' }, 'Step {number} has no title.', 'Write the step\'s title in its first cell.']]);
  assert.ok(!steps.content.some((b) => b.h2 === 'From a collection'));
  const table = componentPage(entry('table'), t, { library: LIBRARY, messages, componentFiles: { table: { 'src/components/table.js': '' } } });
  const data = table.content.findIndex((b) => b.h2 === 'From a collection');
  assert.deepStrictEqual(table.content[data + 2].ul.map((item) => item[0].text), ['source', 'sort', 'limit', 'filter', 'columns', 'labels']);
  assert.deepStrictEqual(table.content[table.content.findIndex((b) => b.h2 === 'Warnings it can raise') + 2].rows.slice(1).map((r) => r[0].text), ['unknown_data_source']);
  assert.ok(!componentPage(entry('hero'), t, { library: LIBRARY, messages }).content.some((b) => b.h2 === 'Warnings it can raise'));
});
