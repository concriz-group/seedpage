'use strict';

/** Facts: `label | value` rows as a description list (trip details, specs). */

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

function prepare(block) {
  const warnings = (block.rows || [])
    .filter((row) => !row[1] || row[1].kind === 'empty')
    .map((row) => ({ code: 'incomplete_fact', label: row[0]?.text || '' }));
  return { block, warnings };
}

const render = (b, { templates } = {}) =>
  renderTemplate(b, 'facts', { items: (b.rows || []).map(([label, value]) => ({ label: label?.text || '', value: safe(cellHtml(value)) })) }, templates);

const css = `
.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); gap: var(--space); margin: var(--space-lg) 0; }
.facts__term { font-size: 0.85rem; color: var(--color-muted); text-transform: uppercase; }
.facts__value { margin: 0.25rem 0 0; }
.facts__value > :last-child { margin-bottom: 0; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'items',
  fields: [{ name: 'label', kind: 'text', required: true }, { name: 'value', kind: 'richtext', required: true }],
  variants: [],
  example: [['Duration', '7 days'], ['Level', 'Moderate']],
};

module.exports = { name: 'facts', editor, prepare, render, css };
