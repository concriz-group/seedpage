'use strict';

/**
 * Pager: links to the page before and after this one, in the order of a menu of the
 * same settings as `nav` (its root, order and items); resolveNav fills them.
 */

const { renderTemplate } = require('./render-template');

function render(b, { t, templates }) {
  if (!b.previous && !b.next) return '';
  return renderTemplate(
    b,
    'pager',
    { label: t('site.pager.label'), previousLabel: t('site.pager.previous'), nextLabel: t('site.pager.next'), previous: b.previous, next: b.next },
    templates
  );
}

const css = `
.pager { display: flex; justify-content: space-between; gap: var(--space); margin: var(--space-lg) 0; }
.pager__link { display: grid; gap: 0.15rem; max-width: 48%; padding: 0.6rem 0.9rem; border: 1px solid var(--color-line); border-radius: var(--radius); text-decoration: none; color: inherit; }
.pager__link--next { margin-inline-start: auto; text-align: end; }
.pager__label { font-size: 0.8rem; color: var(--color-muted); }
.pager__title { font-weight: 600; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'navigation',
  form: 'keyed',
  fields: [
    { name: 'root', kind: 'link' },
    { name: 'order', kind: 'option', choices: ['title', 'manual'] },
    { name: 'items', kind: 'list' },
  ],
  variants: [],
  example: [],
};

module.exports = { name: 'pager', editor, render, css };
