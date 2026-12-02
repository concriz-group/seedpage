'use strict';

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const render = (b, { templates } = {}) => {
  const [head, ...body] = b.rows;
  if (!head) return '';
  const cells = (row) => row.map((c) => safe(cellHtml(c)));
  return renderTemplate(b, 'table', { head: cells(head), body: body.map(cells) }, templates);
};

const css = `
.table { overflow-x: auto; margin: var(--space-lg) 0; }
.table__grid { width: 100%; border-collapse: collapse; }
.table th, .table td { border-bottom: 1px solid var(--color-line); padding: 0.6em 0.8em; text-align: left; }
.table.striped tbody tr:nth-child(odd) { background: var(--color-surface); }
.table img { max-width: 6rem; height: auto; border-radius: var(--radius); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'items',
  fields: [{ name: 'header', kind: 'text' }, { name: 'cell', kind: 'richtext' }, { name: 'source', kind: 'option' }, { name: 'columns', kind: 'option' }, { name: 'labels', kind: 'option' }, { name: 'limit', kind: 'option' }, { name: 'sort', kind: 'option' }, { name: 'filter', kind: 'option' }],
  variants: ['striped'],
  example: [['Trip', 'Days', 'Level'], ['Alps traverse', '7', 'Hard'], ['Coastal cycling', '3', 'Easy']],
};

module.exports = { name: 'table', editor, render, css };
