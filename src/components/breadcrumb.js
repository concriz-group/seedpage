'use strict';

const { renderTemplate } = require('./render-template');

/** Items come from resolveBreadcrumb: [{ text, href, current }]. */
function render(b, { t, templates }) {
  if (!b.items?.length) return '';
  const items = b.items.map((item) => ({ ...item, text: item.current ? item.text ?? '' : item.text ?? t('site.breadcrumb.home') }));
  return renderTemplate(b, 'breadcrumb', { label: t('site.breadcrumb.label'), items }, templates);
}

const css = `
.breadcrumb__list { list-style: none; display: flex; flex-wrap: wrap; gap: 0.25rem; padding: 0; margin: var(--space) 0; font-size: 0.9rem; }
.breadcrumb__item + .breadcrumb__item::before { content: "›"; margin-inline-end: 0.25rem; color: var(--color-muted); }
.breadcrumb__item[aria-current="page"] { color: var(--color-muted); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'navigation',
  form: 'keyed',
  fields: [{ name: 'home', kind: 'option' }],
  variants: ['home'],
  example: [],
};

module.exports = { name: 'breadcrumb', editor, render, css };
