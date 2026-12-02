'use strict';

const { renderTemplate } = require('./render-template');

/**
 * Items come from resolveLanguageSwitcher: [{ tag, name, code, href, current }], href each
 * language's home; language-switcher.client.js leads to the page's translation when it has one.
 */
function render(b, { t, templates }) {
  if (!b.items?.length) return '';
  const short = (b.variants || []).includes('short');
  const items = b.items.map((item) => ({ ...item, text: short ? item.code : item.name }));
  return renderTemplate(b, 'language-switcher', { label: t('site.languages.label'), items, short }, templates);
}

const css = `
.language-switcher__list { list-style: none; display: flex; flex-wrap: wrap; gap: 0.25rem 0.75rem; margin: 0; padding: 0; font-size: 0.9rem; }
.language-switcher__link { color: inherit; text-decoration: none; }
.language-switcher__link:hover { text-decoration: underline; }
.language-switcher__link[aria-current] { font-weight: 700; }
`;

// it renders only on sites in several languages, so the (one-language) library shows no live example
const editor = { group: 'navigation', root: false, fields: [], variants: ['short'], example: [] };

module.exports = { name: 'language-switcher', editor, render, css, client: 'language-switcher.client.js' };
