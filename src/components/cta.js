'use strict';

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe, cellValue } = require('../component-templates');

const render = (b, { templates } = {}) => {
  const [body, action] = b.rows[0] || [];
  return renderTemplate(b, 'cta', { body: safe(cellHtml(body)), action: safe(cellHtml(action)), link: cellValue.link(action) }, templates);
};

const css = `
.cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space);
  align-items: center;
  justify-content: space-between;
  background: var(--color-surface);
  border-radius: var(--radius);
  padding: var(--space);
  margin: var(--space-lg) 0;
}

.cta > :first-child { margin: 0; font-size: 1.1rem; }
.cta.verde { background: var(--color-primary); color: var(--color-on-primary); }
.cta.verde .button { background: var(--color-on-primary); color: var(--color-primary); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'row',
  fields: [{ name: 'text', kind: 'richtext', title: true }, { name: 'link', kind: 'link' }],
  variants: ['verde'],
  example: [['Ready for your next trip?', { link: 'Book now', href: 'https://example.com/book/' }]],
};

module.exports = { name: 'cta', editor, render, css };
