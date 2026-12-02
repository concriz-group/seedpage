'use strict';

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const render = (b, { templates } = {}) => renderTemplate(b, 'columns', { columns: (b.rows[0] || []).map((c) => safe(cellHtml(c))) }, templates);

const css = `
.columns {
  display: grid;
  gap: var(--space);
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  margin: var(--space-lg) 0;
}
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'layout',
  form: 'cells',
  fields: [{ name: 'content', kind: 'richtext' }],
  variants: [],
  example: [['What we offer: small groups and local guides.', 'Where we go: mountains, forests and coasts.']],
};

module.exports = { name: 'columns', editor, render, css };
