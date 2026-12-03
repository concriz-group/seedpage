'use strict';

const { escapeAttr } = require('./markup');
const { image } = require('./atoms');
const { renderTeaser } = require('./teaser');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

/** Filter data: tag labels and the filter texts on the list. */
function filterData(b, t) {
  const labels = {};
  for (const m of b.meta || []) for (const tag of m.tags) labels[tag.key] = labels[tag.key] || tag.label;
  const messages = { label: t('site.filter.label'), all: t('site.filter.all'), results: t.raw('site.filter.results') };
  return { tag_labels: JSON.stringify(labels), messages: JSON.stringify(messages) };
}

// made once per language: a list of a thousand pages formats a thousand dates
const formats = new Map();
const dateFormat = (locale) => {
  if (!formats.has(locale)) formats.set(locale, new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }));
  return formats.get(locale);
};

const modeOf = (variants) => ['dates', 'teasers', 'cards'].find((v) => variants.includes(v)) || 'plain';

/**
 * Rows are filled by resolveListPages: [link, description, image?]; `meta` holds
 * tags and dates. The markup is `list-pages/list-pages.liquid`, one branch per
 * mode (plain, dates, cards, teasers).
 */
const render = (b, { t, templates } = {}) => {
  if (!b.rows?.length) return '<!-- list-pages: no pages found -->';
  const mode = modeOf(b.variants);
  const format = dateFormat(t?.intlLocale || t?.locale);
  const items = b.rows.map(([title, desc, img], i) => {
    const meta = b.meta?.[i] || {};
    const item = {
      // the plain list escaped only quotes in addresses, as it still does
      href: mode === 'plain' ? safe(escapeAttr(title.href)) : title.href,
      title: title.text,
      tags: (meta.tags || []).map((tag) => tag.key).join(' '),
      // a card names its page's first tag above its title, as a magazine does
      kicker: meta.tags?.[0]?.label || '',
      has_summary: mode === 'plain' ? Boolean(desc && desc.kind !== 'empty') : desc?.kind === 'richtext',
      summary: desc?.text || '',
      date: meta.date || null,
      date_text: meta.date ? format.format(new Date(`${meta.date}T00:00:00Z`)) : '',
      when: meta.when || null,
      later: Boolean(meta.later),
      image: img?.kind === 'image' ? { src: img.src, alt: img.alt || '', html: safe(image(img, 'list-pages__image')) } : null,
    };
    if (mode === 'teasers') {
      const fields = { image: img?.kind === 'image' ? img : null, pretitle: null, title: title.text, text: desc?.html || null, actions: [title] };
      item.teaser = safe(renderTeaser(fields, { templates }));
    }
    return item;
  });
  const filter = (mode === 'cards' || mode === 'teasers') && b.variants.includes('filter') ? filterData(b, t) : null;
  const dated = b.dated ? { op: b.dated.op, limit: b.dated.limit || '' } : null;
  return renderTemplate(b, 'list-pages', { mode, items, filter, dated }, templates);
};

const css = `
.list-pages--cards .list-pages__item { position: relative; }
.list-pages--cards .list-pages__title a::after { content: ""; position: absolute; inset: 0; }
.list-pages__filter { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: var(--space) 0; }
.list-pages__filter-button { font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--color-line); background: var(--color-bg); cursor: pointer; }
.list-pages__filter-button[aria-pressed="true"] { background: var(--color-fg); color: var(--color-bg); }
.list-pages__status { color: var(--color-muted); font-size: 0.9rem; }
.list-pages__date { color: var(--color-muted); font-size: 0.9rem; margin-inline-start: 0.5rem; }
.list-pages__meta { margin: 0.5rem 0 0; color: var(--color-muted); font-size: 0.85rem; }
.list-pages__meta .list-pages__date { margin: 0; font-size: inherit; }
.list-pages__kicker + .list-pages__date::before { content: " · "; }
.list-pages--cards, .list-pages--teasers {
  list-style: none; padding: 0; margin: var(--space-lg) 0;
  display: grid; gap: var(--space);
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
}
.list-pages--cards .list-pages__item, .list-pages--teasers .list-pages__item { border: 0; padding: 0; }
.list-pages__image { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: var(--radius); }
.list-pages__title { font-size: 1.1rem; margin: 0.75rem 0 0.25rem; }
.list-pages__title a { text-decoration: none; }
.list-pages { list-style: none; padding: 0; margin: var(--space-lg) 0; }
.list-pages li { border-bottom: 1px solid var(--color-line); padding: 0.8em 0; }
.list-pages a { font-weight: 600; text-decoration: none; }
.list-pages a:hover { text-decoration: underline; }
.list-pages__summary { display: block; color: var(--color-muted); font-size: 0.92rem; }
`;



/** The orders a list may take (`sort`), each comparing two page summaries. */
// localeCompare's own order, without making a collator for every comparison
const { compare } = new Intl.Collator();
const SORTS = {
  path: (a, b) => compare(a.path, b.path),
  title: (a, b) => compare(a.title, b.title) || compare(a.path, b.path),
  date: (a, b) => compare(b.date || '', a.date || '') || compare(a.path, b.path),
};

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  // pages and content items chosen by hand: rows of one link each, offered in the dialog
  picks: true,
  form: 'row',
  fields: [
    // `source`: the dialog offers the site's own (author/model.js folderChoices, tagChoices)
    { name: 'folder', kind: 'text', source: 'folders' },
    { name: 'sort', kind: 'option', choices: Object.keys(SORTS) },
    { name: 'limit', kind: 'option' },
    { name: 'tag', kind: 'option', source: 'tags' },
    // items of a content model, sorted and filtered by its fields (item-lists.js)
    { name: 'model', kind: 'option', source: 'models' },
    { name: 'filter', kind: 'option' },
  ],
  variants: ['cards', 'teasers', 'dates', 'related', 'filter'],
  example: [['magazine'], ['limit', '3']],
};

module.exports = { name: 'list-pages', SORTS, editor, render, css, variantClients: { filter: 'list-filter.client.js', dated: 'list-dated.client.js' } };
