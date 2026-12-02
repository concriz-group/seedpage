'use strict';

const { renderTemplate } = require('./render-template');

/** Items come from resolveToc: [{ text, id, level }]. */
function render(b, { t, templates }) {
  if (!b.items?.length) return '';
  return renderTemplate(b, 'toc', { label: t('site.toc.label'), items: b.items }, templates);
}

const css = `
.toc { margin: var(--space-lg) 0; }
.toc__list { padding-inline-start: 1.25rem; margin: 0; }
.toc__item--sub { margin-inline-start: var(--space); }
`;

/** What editors see in the component catalog. */
const editor = { group: 'text', fields: [], variants: ['deep'], example: [] };

module.exports = { name: 'toc', editor, render, css };
