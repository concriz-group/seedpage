'use strict';

/**
 * Tabs: rows are `label | content`. Without the script each panel shows under
 * its label as a heading; tabs.client.js builds the WAI-ARIA tab list from them.
 */

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const panelsOf = (block) => (block.rows || []).map(([label, content]) => ({ label: label?.text || '', content }));

function prepare(block) {
  const panels = panelsOf(block);
  const warnings = [];
  if (panels.length === 1) warnings.push({ code: 'single_item_container', block: 'tabs' });
  panels.forEach((p, i) => {
    if (!p.label) warnings.push({ code: 'unnamed_item', block: 'tabs', index: i + 1 });
  });
  return { block, warnings };
}

function render(b, { t, nextId, templates }) {
  const panels = panelsOf(b).map((p, i) => ({ label: p.label || t('site.tabs.untitled', { n: i + 1 }), content: safe(cellHtml(p.content)) }));
  return renderTemplate(b, 'tabs', { id: nextId('tabs'), panels }, templates);
}

const css = `
.tabs { margin: var(--space-lg) 0; }
.tabs__list { display: flex; flex-wrap: wrap; gap: 0.25rem; border-bottom: 1px solid var(--color-line); }
.tabs__tab {
  font: inherit; padding: 0.6rem 1rem; border: 0; border-bottom: 3px solid transparent;
  background: none; cursor: pointer; color: inherit;
}
.tabs__tab[aria-selected="true"] { border-bottom-color: var(--color-primary); font-weight: 600; }
.tabs__panel { padding-block: var(--space); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'text',
  form: 'items',
  fields: [{ name: 'label', kind: 'text', required: true }, { name: 'content', kind: 'richtext', required: true }],
  variants: [],
  example: [['Summer', 'Hiking, climbing and kayaking.'], ['Winter', 'Ski touring and snowshoeing.']],
};

module.exports = { name: 'tabs', editor, prepare, render, css, client: 'tabs.client.js' };
