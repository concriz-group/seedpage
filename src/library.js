'use strict';

/**
 * The component library as an in-memory Drive site: one page per catalog
 * entry with its example in every variant, the table to write and its fields,
 * plus the context some components need (sibling pages with tags, an author,
 * a fragment, a domain). It is built by the normal pipeline, so what editors
 * see is what SeedPage really renders.
 */

const { exampleDoc } = require('./example-doc');
const { driveSite, fileIdFor } = require('./drive-site');
const { clipboardTable } = require('./catalog-table');

const SITE = 'LIBRARY';
const FRAGMENT = 'note';
const MAIN = { name: 'main', rows: [] };
const pageId = (name) => fileIdFor(SITE, 'pages', `components/${name}`);
const settings = (description) => ({ properties: [['key', 'value'], ['description', description], ['tags', 'sea']] });

/** A variant's label: the component's own, then the shared one, then its name. */
function variantLabel(base, variant, t) {
  const specific = `component.${base}.variant.${variant}`;
  const shared = `component.variant.${variant}`;
  const label = t(specific);
  if (label !== specific) return label;
  return t(shared) === shared ? variant : t(shared);
}

function componentPage(entry, t) {
  const block = (variants) => ({ name: entry.name, variants, rows: entry.example });
  const variants = entry.variants.map((v) => ({ heading: variantLabel(entry.base, v, t), ...block([v]) }));
  const written = clipboardTable(entry, t).text.split('\n').map((line) => line.split('\t'));
  const fields = entry.fields.map((f) => [f.label || t(`component.field.${f.name}`), f.name, t(f.required ? 'library.yes' : 'library.no')]);
  const items = (entry.items || []).map((f) => [t('library.itemField', { label: f.label }), f.name, t('library.no')]);
  fields.push(...items);
  const blocks = [
    MAIN,
    { h1: entry.name },
    { heading: t('library.default'), ...block([]) },
    ...variants,
    { heading: t('library.write'), name: 'table', rows: written },
    ...(fields.length ? [{ heading: t('library.fields'), name: 'table', rows: [[t('library.field'), t('library.name'), t('library.required')], ...fields] }] : []),
  ];
  return exampleDoc({ documentId: pageId(entry.name), title: entry.name, blocks });
}

/** librarySite({ entries, t, theme, language }) -> { rootId, files, docs, sheets } for a FakeDrive */
function librarySite({ entries, t, theme = 'base', language = 'en', domain = 'https://example.com' }) {
  const page = (title, blocks = []) => exampleDoc({ documentId: title, title, blocks: [MAIN, { h1: title }, ...blocks] });
  const list = [{ name: 'list-pages', variants: ['cards'], rows: [['components']] }];
  const pages = {
    index: page(t('library.title'), list),
    // the page above every component's page, as every page needs one
    'components/index': page(t('library.components'), list),
    'magazine/index': page(t('library.sample')),
    'magazine/trip': page(t('library.sampleOther')),
    ...Object.fromEntries(entries.map((e) => [`components/${e.name}`, componentPage(e, t)])),
  };
  const pageSettings = {
    index: settings(t('library.description')),
    'components/index': settings(t('library.description')),
    'magazine/index': settings(t('library.description')),
    'magazine/trip': settings(t('library.description')),
    ...Object.fromEntries(entries.map((e) => [`components/${e.name}`, settings(e.purpose || t(`component.${e.base}.purpose`))])),
  };
  const site = driveSite({
    id: SITE,
    conf: { site: { site: [['key', 'value'], ['name', t('library.title')], ['default_language', language], ['domain', domain], ['theme', theme]] } },
    content: {
      pages,
      pageSettings,
      fragments: {
        ana: exampleDoc({ documentId: 'ana', title: 'ana', blocks: [{ name: 'profile', rows: [['name', 'Ana Ruiz'], ['roles', 'Mountain guide']] }] }),
        [FRAGMENT]: exampleDoc({ documentId: FRAGMENT, title: FRAGMENT, blocks: [{ name: 'title', rows: [[t('library.sample')]] }] }),
      },
    },
  });
  return withIds(site, { [fileIdFor(SITE, 'fragments', FRAGMENT)]: 'FRAGMENT_DOC_ID', [fileIdFor(SITE, 'fragments', 'ana')]: 'PERSON_DOC_ID' });
}

/** The components' examples link to fixed Drive IDs (FRAGMENT_DOC_ID): the library's files take them. */
function withIds(site, renames) {
  const rename = (id) => renames[id] || id;
  const files = Object.fromEntries(Object.entries(site.files).map(([parent, list]) => [parent, list.map((f) => ({ ...f, id: rename(f.id) }))]));
  const docs = Object.fromEntries(Object.entries(site.docs).map(([id, doc]) => [rename(id), { ...doc, documentId: rename(id) }]));
  return { ...site, files, docs };
}

module.exports = { librarySite, pageId };
