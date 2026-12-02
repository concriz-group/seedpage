'use strict';

/**
 * Quote: what someone said, with their name, what they do and, if there is one, their photo:
 * a client's word, a review, a line from the press.
 */

const { cellHtml, image } = require('./atoms');
const { splitRows } = require('./fields');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const KEYS = new Set(['text', 'name', 'roles', 'photo']);

/** quoteFields(block) -> { text (html), name, roles, photo }: by key, or in order when the rows have none */
function quoteFields(block) {
  const f = { text: '', name: '', roles: '', photo: null };
  const { keyed, loose } = splitRows(block, KEYS);
  for (const [key, cell] of keyed) {
    if (key === 'photo') f.photo = cell?.kind === 'image' ? cell : null;
    else if (key === 'text') f.text = cellHtml(cell);
    else f[key] = cell?.text || '';
  }
  for (const cell of loose) {
    if (cell?.kind === 'image') f.photo = f.photo || cell;
    else if (!f.text) f.text = cellHtml(cell);
    else if (!f.name) f.name = cell?.text || '';
    else if (!f.roles) f.roles = cell?.text || '';
  }
  return f;
}

const render = (b, { templates } = {}) => {
  const f = quoteFields(b);
  const photo = f.photo && { html: safe(image({ ...f.photo, alt: f.name || f.photo.alt }, 'quote__photo')) };
  return renderTemplate(b, 'quote', { text: safe(f.text), name: f.name, roles: f.roles, photo }, templates);
};

const css = `
.quote { margin: var(--space-lg) 0; }
.quote__text { margin: 0; font-family: var(--font-heading); font-size: clamp(1.4rem, 1.1rem + 1.2vw, 2rem); line-height: 1.3; }
.quote__text > :last-child { margin-bottom: 0; }
.quote__by { display: flex; align-items: center; gap: 0.75rem; margin-top: var(--space); }
.quote__photo { width: 3rem; height: 3rem; border-radius: 50%; object-fit: cover; }
.quote__who { display: grid; }
.quote__name { font-weight: 600; }
.quote__roles { color: var(--color-muted); font-size: 0.9rem; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'keyed',
  fields: [
    { name: 'text', kind: 'richtext', required: true },
    { name: 'name', kind: 'text' },
    { name: 'roles', kind: 'text' },
    { name: 'photo', kind: 'image' },
  ],
  variants: [],
  example: [['text', 'The guides knew every path, and every story behind it.'], ['name', 'Ana Ruiz'], ['roles', 'Hiked the coast in May'], ['photo', { image: 'Portrait of Ana' }]],
};

module.exports = { name: 'quote', editor, render, css, quoteFields };
