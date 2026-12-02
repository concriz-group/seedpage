'use strict';

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const render = (b, { templates } = {}) => {
  const images = b.rows.flat().filter((c) => c?.kind === 'image').map((c) => safe(cellHtml(c)));
  return renderTemplate(b, 'gallery', { images }, templates);
};

const css = `
.gallery {
  list-style: none; padding: 0;
  display: grid; gap: 0.5rem;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
}
.gallery img { aspect-ratio: 1; object-fit: cover; border-radius: var(--radius); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'media',
  form: 'cells',
  fields: [{ name: 'image', kind: 'image', required: true }],
  variants: [],
  example: [[{ image: 'Camp at night' }, { image: 'Summit view' }, { image: 'River crossing' }]],
};

module.exports = { name: 'gallery', editor, render, css };
