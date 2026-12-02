'use strict';

/**
 * Dishes: a menu card or a price list. Each row is a dish or a service, written in the Doc or
 * read from a collection (`source | menu`, see data-sources.js): its section, name, description,
 * price, tags and, if there is one, a link to order or book it.
 * Dishes are grouped by section, in the order they come; a row with a section and a text but
 * no name is that section's note. Known tags (new, popular, vegan, vegetarian, gluten-free,
 * spicy), written as the key or as its label in the page's language, become a badge or a
 * diet mark explained below the menu; any other tag shows as written.
 */

const { slugify } = require('../doc-content');
const { renderTemplate } = require('./render-template');

const BADGES = ['new', 'popular'];
const MARKS = ['vegan', 'vegetarian', 'gluten-free', 'spicy'];

const textOf = (cell) => String(cell?.text || '').trim();
const linkOf = (cell) => (cell?.kind === 'link' && cell.href ? { href: cell.href, text: cell.text } : null);

/** tagKey(tag, t) -> the known key a tag names, by key or by its label, or null */
function tagKey(tag, t) {
  const wanted = slugify(tag);
  return [...BADGES, ...MARKS].find((key) => key === wanted || slugify(t(`site.dishes.tag.${key}`)) === wanted) || null;
}

/** dishSections(rows, t) -> { sections: [{ id, title, note, items }], marks: [key] } */
function dishSections(rows, t) {
  const sections = [];
  const used = new Set();
  for (const row of rows || []) {
    const [section, name, description, price, tags] = row.map(textOf);
    if (!section && !name && !description) continue;
    let current = sections[sections.length - 1];
    if (!current || (section && section !== current.title)) {
      current = { id: slugify(section) || `section-${sections.length + 1}`, title: section, note: '', items: [] };
      sections.push(current);
    }
    if (!name) {
      current.note = current.note || description;
      continue;
    }
    const item = { name, description, price, link: linkOf(row[5]), badges: [], marks: [], others: [] };
    for (const tag of (tags || '').split(',').map((x) => x.trim()).filter(Boolean)) {
      const key = tagKey(tag, t);
      if (BADGES.includes(key)) item.badges.push({ key, label: t(`site.dishes.tag.${key}`) });
      else if (key) {
        item.marks.push({ key, mark: t(`site.dishes.mark.${key}`), label: t(`site.dishes.tag.${key}`) });
        used.add(key);
      } else item.others.push(tag);
    }
    current.items.push(item);
  }
  const marks = MARKS.filter((key) => used.has(key)).map((key) => ({ key, mark: t(`site.dishes.mark.${key}`), label: t(`site.dishes.tag.${key}`) }));
  return { sections: sections.filter((s) => s.items.length || s.note), marks };
}

const render = (b, { t = (key) => key, templates } = {}) => {
  const { sections, marks } = dishSections(b.rows, t);
  if (!sections.length) return '';
  return renderTemplate(b, 'dishes', { sections, marks, showIndex: b.variants.includes('index') && sections.length > 1, index: t('site.dishes.index'), legend: t('site.dishes.legend') }, templates);
};

const css = `
.dishes { margin: var(--space-lg) 0; }
.dishes__index { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: var(--space); }
.dishes__index a { padding: 0.35em 0.9em; border: 1px solid var(--color-line); border-radius: 999px; text-decoration: none; color: inherit; font-size: 0.9rem; }
.dishes__section { break-inside: avoid; margin-bottom: var(--space-lg); scroll-margin-top: 5rem; }
.dishes__heading { margin: 0 0 0.25rem; }
.dishes__note { margin: 0 0 0.5rem; color: var(--color-muted); font-style: italic; }
.dishes__list { list-style: none; margin: 0; padding: 0; }
.dishes__item { padding: 0.55rem 0; border-bottom: 1px solid var(--color-line); }
.dishes__line { display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0.75rem; margin: 0; }
.dishes__title { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.45rem; }
.dishes__name { font-weight: 600; }
.dishes__price { font-variant-numeric: tabular-nums; white-space: nowrap; }
.dishes__line:has(.dishes__book) { grid-template-columns: 1fr auto auto; }
.dishes__book { padding: 0.3em 0.9em; border: 1px solid currentColor; border-radius: 999px; font-size: 0.85rem; font-weight: 700; text-decoration: none; white-space: nowrap; }
.dishes__description { margin: 0.15rem 0 0; color: var(--color-muted); font-size: 0.95rem; }
.dishes__badge { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 0.1em 0.5em; border-radius: 999px; background: var(--color-surface); border: 1px solid var(--color-line); }
.dishes__mark { display: inline-grid; place-items: center; min-width: 1.5em; height: 1.5em; padding: 0 0.25em; border: 1px solid currentColor; border-radius: 4px; font-size: 0.65rem; font-weight: 700; }
.dishes__legend { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; list-style: none; margin: var(--space) 0 0; padding: 0; font-size: 0.85rem; color: var(--color-muted); }
.dishes__legend li { display: flex; align-items: center; gap: 0.4rem; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'items',
  fields: [
    { name: 'section', kind: 'text' },
    { name: 'name', kind: 'text', required: true },
    { name: 'text', kind: 'text' },
    { name: 'price', kind: 'text' },
    { name: 'tags', kind: 'text' },
    { name: 'link', kind: 'link' },
    { name: 'source', kind: 'option' },
    { name: 'filter', kind: 'option' },
  ],
  variants: ['index'],
  example: [
    ['To share', 'Hummus and flatbread', 'Chickpeas, tahini, lemon and warm bread.', '7.50', 'vegan'],
    ['To share', 'Crispy potatoes', 'With a smoked paprika mayonnaise.', '5.90', 'new, vegetarian'],
    ['Bowls', 'Market bowl', 'Grains, roasted vegetables and a soft egg.', '12.50', 'popular, gluten-free'],
  ],
};

module.exports = { name: 'dishes', editor, render, css, dishSections };
