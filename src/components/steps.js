'use strict';

/**
 * Steps: a numbered procedure, one row per step: its title, what to do, and an
 * optional image (a screenshot of the step).
 */

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const html = (cell) => (cellHtml(cell) ? safe(cellHtml(cell)) : '');

const step = ([title, text, image]) => ({
  title: title?.text?.trim() || '',
  text: html(text),
  image: image?.kind === 'image' ? html(image) : '',
});

function prepare(block) {
  const warnings = (block.rows || [])
    .map((row, i) => ({ row, number: i + 1 }))
    .filter(({ row }) => !row[0]?.text?.trim())
    .map(({ number }) => ({ code: 'untitled_step', number }));
  return { block, warnings };
}

const render = (b, { templates } = {}) => {
  const items = (b.rows || []).map(step).filter((s) => s.title);
  if (!items.length) return '';
  return renderTemplate(b, 'steps', { items }, templates);
};

const css = `
.steps { list-style: none; counter-reset: steps; margin: var(--space-lg) 0; padding: 0; display: grid; gap: var(--space-lg); }
.steps__step { counter-increment: steps; display: grid; grid-template-columns: 2.25rem 1fr; column-gap: var(--space); }
.steps__step::before { content: counter(steps); grid-row: span 3; width: 2.25rem; height: 2.25rem; border-radius: 50%; display: grid; place-items: center; font-weight: 700; background: var(--color-accent, currentColor); color: var(--color-accent-text, #fff); }
.steps__title { grid-column: 2; margin: 0.35rem 0 0.25rem; font-weight: 700; }
.steps__text { grid-column: 2; }
.steps__text > :last-child { margin-bottom: 0; }
.steps__image { grid-column: 2; margin: var(--space) 0 0; }
.steps__image img { display: block; max-width: 100%; height: auto; border: 1px solid var(--color-line); border-radius: var(--radius); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'items',
  fields: [{ name: 'title', kind: 'text', required: true }, { name: 'text', kind: 'richtext' }, { name: 'image', kind: 'image' }],
  variants: [],
  example: [
    ['Open the site', 'In the list of sites, choose Edit.'],
    ['Publish', 'Choose Publish at the top, then Publish again.'],
  ],
};

module.exports = { name: 'steps', editor, prepare, render, css };
