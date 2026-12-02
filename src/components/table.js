'use strict';

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const { escapeHtml } = require('../html');

const MARKS = ['yes', 'no'];

/**
 * In the compare variant a cell that says only yes or no (in English or in the site's
 * language) becomes a mark, its word kept for screen readers.
 */
function markOf(cell, t) {
  const text = String(cell?.text || '').trim().toLowerCase();
  const mark = MARKS.find((m) => text === m || text === t(`site.table.${m}`).toLowerCase());
  return mark && `<span class="table__mark table__mark--${mark}"><span class="visually-hidden">${escapeHtml(t(`site.table.${mark}`))}</span></span>`;
}

const render = (b, { templates, t = (k) => k } = {}) => {
  const [head, ...body] = b.rows;
  if (!head) return '';
  const compare = (b.variants || []).includes('compare');
  const cells = (row, marks) => row.map((c) => safe((marks && markOf(c, t)) || cellHtml(c)));
  return renderTemplate(b, 'table', { head: cells(head, false), body: body.map((row) => cells(row, compare)) }, templates);
};

const css = `
.table { overflow-x: auto; margin: var(--space-lg) 0; }
.table__grid { width: 100%; border-collapse: collapse; }
.table th, .table td { border-bottom: 1px solid var(--color-line); padding: 0.6em 0.8em; text-align: left; }
.table.striped tbody tr:nth-child(odd) { background: var(--color-surface); }
.table img { max-width: 6rem; height: auto; border-radius: var(--radius); }
.table__mark::before { font-weight: 700; }
/* the word is read; the drawn mark is not */
.table__mark--yes::before { content: "\\2713"; content: "\\2713" / ""; color: #1f7a45; }
.table__mark--no::before { content: "\\2715"; content: "\\2715" / ""; color: var(--color-muted); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'items',
  fields: [{ name: 'header', kind: 'text' }, { name: 'cell', kind: 'richtext' }, { name: 'source', kind: 'option' }, { name: 'columns', kind: 'option' }, { name: 'labels', kind: 'option' }, { name: 'limit', kind: 'option' }, { name: 'sort', kind: 'option' }, { name: 'filter', kind: 'option' }],
  variants: ['striped', 'compare'],
  example: [['Trip', 'Days', 'Level'], ['Alps traverse', '7', 'Hard'], ['Coastal cycling', '3', 'Easy']],
};

module.exports = { name: 'table', editor, render, css };
