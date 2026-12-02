'use strict';

const { renderTemplate } = require('./render-template');

// a real form that submits to the same page (?q=), where the script runs the search;
// with JS it filters the local index as the visitor types
const render = (b, { t, templates, language }) => {
  const [ph] = b.rows[0] || [];
  const messages = JSON.stringify({
    results: t.raw('site.search.results'),
    noResults: t.raw('site.search.noResults'),
    loadError: t.raw('site.search.loadError'),
  });
  return renderTemplate(
    b,
    'search',
    { label: ph?.text || t('site.search.label'), placeholder: ph?.text || t('site.search.placeholder'), submit: t('site.search.submit'), messages, index: `${language?.prefix || '/'}search-index.json` },
    templates
  );
};

const css = `
.search { margin: var(--space-lg) 0; }

.search__form { display: flex; gap: 0.5rem; flex-wrap: wrap; }

.search__form input[type="search"] {
  flex: 1 1 14rem;
  padding: 0.6em 0.8em;
  border: 1px solid var(--color-line);
  border-radius: var(--radius);
  font: inherit;
  color: inherit;
  background: var(--color-bg);
}

.search__status { color: var(--color-muted); font-size: 0.92rem; margin: 0.8em 0 0; }

.search__results { list-style: none; padding: 0; margin: 0.5em 0 0; }
.search__results li { border-bottom: 1px solid var(--color-line); padding: 0.8em 0; }
.search__results a { font-weight: 600; text-decoration: none; }
.search__results a:hover { text-decoration: underline; }
.search__results .search__summary { color: var(--color-muted); font-size: 0.92rem; margin: 0.3em 0 0; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'navigation',
  form: 'row',
  fields: [{ name: 'placeholder', kind: 'text' }],
  variants: [],
  example: [['Search trips']],
};

module.exports = { name: 'search', editor, render, css, client: 'search.client.js' };
