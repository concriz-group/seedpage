'use strict';

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const render = (b, { templates } = {}) => {
  const items = b.rows
    .filter(([question]) => question && question.kind !== 'empty')
    .map(([question, answer]) => ({ question: question.text || '', answer: safe(cellHtml(answer)) }));
  return renderTemplate(b, 'accordion', { items }, templates);
};

const css = `
.accordion { border-top: 1px solid var(--color-line); margin: var(--space-lg) 0; }
.accordion details { border-bottom: 1px solid var(--color-line); }
.accordion summary { cursor: pointer; padding: 0.9em 0; font-weight: 600; }
.accordion__answer { padding-bottom: 1em; max-width: var(--measure); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'items',
  fields: [{ name: 'question', kind: 'text', required: true }, { name: 'answer', kind: 'richtext', required: true }],
  variants: [],
  example: [
    ['Do I need experience?', 'No. Every trip has a level, and guides adapt the pace.'],
    ['What should I bring?', 'Boots, a rain jacket and a water bottle.'],
  ],
};

module.exports = { name: 'accordion', editor, render, css };
