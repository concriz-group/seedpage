'use strict';

/**
 * Lead: a sentence or two that opens the page or a part of it, larger than the text around it:
 * what the place is, what it promises. A paragraph, not a heading; each theme gives it its look.
 */

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const render = (b, { templates } = {}) => renderTemplate(b, 'lead', { html: safe(cellHtml((b.rows?.[0] || [])[0])) }, templates);

const css = `
.lead { max-width: 46rem; margin: var(--space-lg) auto; text-align: center; font-family: var(--font-heading); font-size: clamp(1.3rem, 1.1rem + 0.9vw, 1.8rem); line-height: 1.45; }
.lead p { margin: 0; }
.lead p + p { margin-top: 0.75em; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'row',
  fields: [{ name: 'text', kind: 'richtext', required: true }],
  variants: [],
  example: [['A neighbourhood bistro where the menu follows the market and the bread comes out of our oven every morning.']],
};

module.exports = { name: 'lead', editor, render, css };
