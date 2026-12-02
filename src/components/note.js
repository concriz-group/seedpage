'use strict';

/**
 * Note: a short aside the reader should not miss, with an optional title; its kind
 * (a tip, a warning) is a variant.
 */

const { cellHtml } = require('./atoms');
const { splitRows } = require('./fields');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const KEYS = new Set(['title', 'text']);

/** noteFields(block) -> { title, text (html) }: by key; in order, one cell is the text, two a title and the text */
function noteFields(block) {
  const f = { title: '', text: '' };
  const { keyed, loose } = splitRows(block, KEYS);
  for (const [key, cell] of keyed) f[key] = key === 'text' ? cellHtml(cell) : cell?.text?.trim() || '';
  if (loose.length > 1 && !f.title) f.title = loose.shift()?.text?.trim() || '';
  if (!f.text && loose.length) f.text = cellHtml(loose[0]);
  return f;
}

const render = (b, { templates } = {}) => {
  const f = noteFields(b);
  if (!f.text) return '';
  return renderTemplate(b, 'note', { title: f.title, text: safe(f.text) }, templates);
};

const css = `
.note { margin: var(--space-lg) 0; padding: var(--space); border-inline-start: 4px solid var(--color-accent, currentColor); border-radius: var(--radius); background: color-mix(in srgb, var(--color-accent, currentColor) 8%, transparent); }
.note--tip { border-inline-start-color: #2e7d4f; background: color-mix(in srgb, #2e7d4f 10%, transparent); }
.note--warning { border-inline-start-color: #b25d00; background: color-mix(in srgb, #b25d00 10%, transparent); }
.note__title { margin: 0 0 0.25rem; font-weight: 700; }
.note__text > :first-child { margin-top: 0; }
.note__text > :last-child { margin-bottom: 0; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'keyed',
  fields: [
    { name: 'title', kind: 'text' },
    { name: 'text', kind: 'richtext', required: true },
  ],
  variants: ['tip', 'warning'],
  example: [['title', 'Before you start'], ['text', 'Keep a copy of the site folder.']],
};

module.exports = { name: 'note', editor, render, css, noteFields };
