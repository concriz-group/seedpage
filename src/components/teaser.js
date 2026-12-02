'use strict';

/**
 * Teaser: an image and text that lead to another page. Rows may be keyed
 * (`title | …`) or plain cells classified by kind; a link alone is enough
 * when the linked page provides the rest (see resolveTeasers).
 */

const { htmlToText } = require('../html');
const { image, button, heading } = require('./atoms');
const { classList } = require('./markup');
const { splitRows } = require('./fields');
const { safe, cellValue, namesOf } = require('../component-templates');
const { CORE_TEMPLATES } = require('../core-templates');

const KEYS = new Set(['image', 'pretitle', 'title', 'text', 'link']);
const LEAD = /^\s*(?:<h[1-6]>(.*?)<\/h[1-6]>|<p><strong>(.*?)<\/strong><\/p>)/;

/** teaserFields(block) -> { image, pretitle, title, text, actions } */
function teaserFields(block) {
  const f = { image: null, pretitle: null, title: null, text: null, actions: [] };
  const take = (key, cell) => {
    if (!cell || cell.kind === 'empty') return;
    if (key === 'image' && cell.kind === 'image') f.image = f.image || cell;
    else if (key === 'link' && cell.kind === 'link') f.actions.push(cell);
    else if (key === 'pretitle' || key === 'title') f[key] = f[key] || cell.text || '';
    else if (key === 'text') f.text = f.text || cell.html || '';
  };
  const { keyed, loose } = splitRows(block, KEYS);
  for (const [key, cell] of keyed) take(key, cell);
  for (const cell of loose) {
    if (cell?.kind === 'image') take('image', cell);
    else if (cell?.kind === 'link') take('link', cell);
    else if (cell?.kind === 'richtext') {
      const lead = !f.title && cell.html.match(LEAD);
      if (lead) {
        f.title = htmlToText(lead[1] ?? lead[2]);
        const rest = cell.html.slice(lead[0].length).trim();
        if (rest) f.text = f.text || rest;
      } else take('text', cell);
    }
  }
  return f;
}

function prepare(block) {
  const f = teaserFields(block);
  const empty = !f.image && !f.title && !f.text && f.actions.length === 0;
  return { block, warnings: empty ? [{ code: 'empty_teaser' }] : [] };
}

/**
 * Teaser markup, also used inside carousels and page lists. The markup is
 * `teaser/*.liquid`: the whole teaser and its parts (media, pretitle, title,
 * text, actions), each overridable; a derived name is looked up first.
 */
function renderTeaser(f, { variants = [], defaults = {}, templates = CORE_TEMPLATES, names = ['teaser'] } = {}) {
  if (!f.image && !f.title && !f.text && f.actions.length === 0) return '';
  const [primary] = f.actions;
  const labelled = f.actions.map((a) => (defaults.action && a.text === a.href ? { ...a, text: defaults.action } : a));
  const level = variants.includes('hero') ? 2 : 3;
  const part = templates.parts(names, variants);
  const shown = (html) => (html ? safe(html) : null);
  const parts = {
    media: f.image ? shown(part('media', { image: cellValue.image(f.image) })) : null,
    pretitle: f.pretitle ? shown(part('pretitle', { pretitle: f.pretitle })) : null,
    title: f.title ? shown(part('title', { title: f.title, href: primary?.href || '', level })) : null,
    text: f.text ? shown(part('text', { text: safe(f.text) })) : null,
    actions: labelled.length ? shown(part('actions', { actions: labelled.map(cellValue.link) })) : null,
  };
  const body = [parts.pretitle, parts.title, parts.text, parts.actions].filter(Boolean);
  return part('teaser', { classes: classList('teaser', variants), parts, body, title: f.title || '', level });
}

const render = (b, { templates } = {}) =>
  renderTeaser(teaserFields(b), { variants: b.variants, defaults: b.defaults, templates, names: namesOf(b, 'teaser') });

const css = `
.teaser { display: grid; gap: var(--space); margin: var(--space-lg) 0; }
.teaser__media img { width: 100%; border-radius: var(--radius); }
.teaser__pretitle { color: var(--color-muted); font-size: 0.9rem; text-transform: uppercase; margin: 0; }
.teaser__title a { color: inherit; text-decoration: none; }
.teaser__actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }

@container (min-width: 46rem) {
  .teaser--featured { grid-template-columns: 2fr 1fr; align-items: stretch; }
  .teaser--featured .teaser__body { background: var(--color-surface); padding: var(--space-lg) var(--space); }
  .teaser--image-right:has(.teaser__media) { grid-template-columns: 3fr 2fr; align-items: center; }
  .teaser--image-right .teaser__media { order: 2; }
}
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'keyed',
  fields: [
    { name: 'image', kind: 'image' },
    { name: 'pretitle', kind: 'text' },
    { name: 'title', kind: 'text', required: true },
    { name: 'text', kind: 'richtext' },
    { name: 'link', kind: 'link' },
  ],
  variants: ['hero', 'featured', 'image-right'],
  // empty, these show the linked page's own (resolveTeasers): field -> what of the page
  linked: { by: 'link', fields: { image: 'image', title: 'title', text: 'description' } },
  example: [
    ['image', { image: 'Surfer on a cold beach' }],
    ['pretitle', 'Magazine'],
    ['title', 'Surfing the cold north'],
    ['text', 'Wetsuits, waves and northern light.'],
    ['link', { link: 'Read more', href: 'https://example.com/magazine/' }],
  ],
};

module.exports = { name: 'teaser', editor, prepare, render, css, defaults: ['action'], teaserFields, renderTeaser };
