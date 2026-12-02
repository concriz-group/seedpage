'use strict';

/**
 * The documentation pages SeedPage can write about itself (npm run docs): the component
 * catalog, from the registry and the interface texts, as pages of a folder site
 * (`{ title, content }`). Hand-written pages live beside them; these are written again on
 * every run, so they never drift from the product.
 */

const { clipboardTable } = require('./catalog-table');

const WRITTEN = { en: require('./docs-texts/en.json') };

const TEXTS = {
  en: {
    catalog: 'Component catalog',
    catalogIntro: 'Every component that comes with SeedPage, by group. Each page says what the component is for, its fields and variants, the table to write in Google Docs and the block of a page file.',
    catalogDescription: 'Every component that comes with SeedPage: what it is for, its fields, its variants and how to write it.',
    groups: { text: 'Text', media: 'Media', lists: 'Lists', navigation: 'Navigation', layout: 'Layout' },
    columns: ['Component', 'What it is for'],
    use: 'When to use it',
    avoid: 'When not to',
    accessibility: 'Accessibility',
    related: 'Related components',
    live: 'See it live',
    liveText: 'The component library shows this component in the default theme, in every variant:',
    liveLink: 'open it in the component library',
    fields: 'Fields',
    fieldsIntro: 'What the component’s dialog asks for. In a Doc, keyed rows start with the key; rows in order follow the order below.',
    noFields: 'This component has no fields: it takes what it shows from the site.',
    fieldColumns: ['Field', 'Key', 'Kind', 'Required'],
    yes: 'Yes',
    no: 'No',
    kinds: {
      text: 'Plain text, one line',
      richtext: 'Text with headings, lists, links and bold',
      option: 'A value from a short list, or a setting',
      link: 'A link: its text and address',
      image: 'An image from the assets, with its description',
      code: 'Text kept exactly as written',
      list: 'A list of items',
      choice: 'One of several choices',
    },
    form: {
      keyed: 'Each row is a key and its value, in any order.',
      items: 'Each row is one item, its cells in the order of the fields.',
      row: 'One row, its cells in the order of the fields.',
      single: 'One cell.',
    },
    variants: 'Variants',
    variantsIntro: 'A variant changes how the component looks. Write it in parentheses after the name in the table’s first cell, several separated by commas.',
    variantColumns: ['Variant', 'Write in the first cell'],
    noVariants: 'This component has no variants of its own; a theme can add some.',
    docs: 'In Google Docs',
    docsIntro: 'A component is a table. Its first cell names it; the rows below hold its fields. This is the example table:',
    file: 'In a page file',
    fileIntro: 'In a site kept as a folder or in Git, the same component is a block of the page’s JSON file:',
  },
};

const ref = (file) => `cms-ref:${encodeURIComponent(file)}`;
const pageFile = (language, slug) => `content/pages/${language}/docs/${slug}.json`;
const code = (text, language) => ({ name: 'code', rows: [['code', text.split('\n').map((line) => ({ text: line }))], ['language', language]] });

/** A variant's label: the component's own, then the shared one, then its name. */
function variantLabel(base, variant, t) {
  for (const key of [`component.${base}.variant.${variant}`, `component.variant.${variant}`]) if (t(key) !== key) return t(key);
  return variant;
}

const nameOf = (entry, t) => (t(`component.${entry.base}.name`) === `component.${entry.base}.name` ? entry.name : t(`component.${entry.base}.name`));
const purposeOf = (entry, t) => entry.purpose || t(`component.${entry.base}.purpose`);

// what a person wrote about the component (src/docs-texts): when to use it, when not, accessibility, related
function writtenBlocks(entry, t, x, language) {
  const w = WRITTEN[language].components[entry.base];
  if (!w) return [];
  const link = (name) => ({ link: t(`component.${name}.name`), href: ref(pageFile(language, `components/${name}`)) });
  return [
    { h2: x.use }, { p: w.use },
    { h2: x.avoid }, { p: w.avoid },
    { h2: x.accessibility }, { p: w.accessibility },
    ...(w.related?.length ? [{ h2: x.related }, { ul: w.related.map((name) => [link(name)]) }] : []),
  ];
}

function fieldBlocks(entry, t, x) {
  if (!entry.fields.length) return [{ h2: x.fields }, { p: x.noFields }];
  const rows = entry.fields.map((f) => [f.label || t(`component.field.${f.name}`), f.name, x.kinds[f.kind] || f.kind, f.required ? x.yes : x.no]);
  return [{ h2: x.fields }, { p: `${x.fieldsIntro} ${x.form[entry.form] || ''}`.trim() }, { name: 'table', rows: [x.fieldColumns, ...rows] }];
}

function variantBlocks(entry, t, x) {
  if (!entry.variants.length) return [{ h2: x.variants }, { p: x.noVariants }];
  const rows = entry.variants.map((v) => [variantLabel(entry.base, v, t), `${entry.name} (${v})`]);
  return [{ h2: x.variants }, { p: x.variantsIntro }, { name: 'table', rows: [x.variantColumns, ...rows] }];
}

/** componentPage(entry, t, { language, library }) -> { slug, title, description, content } */
function componentPage(entry, t, { language = 'en', library }) {
  const x = TEXTS[language];
  const table = clipboardTable(entry, t).text;
  const block = { name: entry.name, ...(entry.variants.length ? { variants: [entry.variants[0]] } : {}), rows: entry.example };
  return {
    slug: `components/${entry.name}`,
    title: nameOf(entry, t),
    description: purposeOf(entry, t),
    content: [
      { p: purposeOf(entry, t) },
      ...writtenBlocks(entry, t, x, language),
      { h2: x.live },
      { p: [x.liveText, ' ', { link: x.liveLink, href: `${library}${entry.name}/` }] },
      ...fieldBlocks(entry, t, x),
      ...variantBlocks(entry, t, x),
      { h2: x.docs },
      { p: x.docsIntro },
      { name: 'table', rows: table.split('\n').map((line) => line.split('\t')) },
      { h2: x.file },
      { p: x.fileIntro },
      code(JSON.stringify(block, null, 2), 'JSON'),
    ],
  };
}

/** catalogPage(entries, t, { language }) -> the overview: one table per group, linking each page */
function catalogPage(entries, t, { language = 'en' }) {
  const x = TEXTS[language];
  const content = [{ p: x.catalogIntro }];
  for (const [group, label] of Object.entries(x.groups)) {
    const members = entries.filter((e) => e.group === group);
    if (!members.length) continue;
    const rows = members.map((e) => [{ text: nameOf(e, t), href: ref(pageFile(language, `components/${e.name}`)) }, purposeOf(e, t)]);
    content.push({ h2: label }, { name: 'table', rows: [x.columns, ...rows] });
  }
  return { slug: 'components/index', title: x.catalog, description: x.catalogDescription, content };
}

/** docsPages(entries, t, options) -> the catalog and one page per component, fragments left out */
function docsPages(entries, t, options) {
  const listed = entries.filter((e) => e.name !== 'fragment');
  return [catalogPage(listed, t, options), ...listed.map((e) => componentPage(e, t, options))];
}

module.exports = { docsPages, componentPage, catalogPage, variantLabel, TEXTS, WRITTEN };
