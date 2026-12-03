'use strict';

/**
 * Renders a block through its component in the registry (src/components).
 * The parser knows nothing about HTML; this file nothing about Drive.
 */

const { createTranslator } = require('./i18n');
const { cellHtml } = require('./components/atoms');
const { classAttr } = require('./components/markup');
const { COMPONENTS } = require('./components');

/** Ids unique in their piece: counter('footer') gives footer-nav-1, footer-tabs-1... */
const counter = (scope = null) => {
  let n = 0;
  return (prefix) => `${scope ? `${scope}-` : ''}${prefix}-${(n += 1)}`;
};
const { CATALOGS } = require('./locales');
const { CORE_TEMPLATES } = require('./core-templates');
const { renderTemplateComponent } = require('./template-components');

const DEFAULT_LOCALE = 'en';
const defaultTranslator = () => createTranslator({ catalogs: CATALOGS, locale: DEFAULT_LOCALE });

/** Blocks the renderer itself handles: a fragment expands into its own blocks. */
const internal = {
  fragment: (b, ctx) => {
    if (!b.resolved) {
      return `<!-- unresolved fragment: ${b.ref || 'no ref'} -->`;
    }
    return b.resolved.blocks.map((inner) => renderBlock(inner, ctx)).join('\n');
  },
};

/** A derived component keeps its own name, and the names it extends, as the first classes of the root. */
const withDerivedClass = (html, names) => (names?.length ? html.replace(/^(<[a-z][a-z0-9]*[^>]*?class=")/, `$1${names.join(' ')} `) : html);

/**
 * ctx: { t, path, nextId, page, templates, language } — path marks the current page, nextId
 * gives ids unique per page, page is { url, title } of the page being rendered,
 * templates replaces component parts (component-templates), language is the page's
 * language ({ tag, prefix }) on a site in several languages.
 */
function renderBlock(block, { t = defaultTranslator(), path = '/', nextId = counter(), page = { url: null, title: '' }, templates = CORE_TEMPLATES, language = null } = {}) {
  const fn = internal[block.type] || COMPONENTS[block.type]?.render;
  if (fn) return withDerivedClass(fn(block, { t, path, nextId, page, templates, language }), block.chain || (block.derived ? [block.derived] : null));
  const made = renderTemplateComponent(block, templates);
  if (made !== null) return made;
  // unknown blocks degrade to a visible table instead of disappearing
  const rows = (block.rows || [])
    .map((r) => `  <tr>${r.map((c) => `<td>${cellHtml(c)}</td>`).join('')}</tr>`)
    .join('\n');
  return `<!-- unknown block: ${block.type} -->\n<table ${classAttr(
    block.type,
    block.variants
  )}>\n${rows}\n</table>`;
}

module.exports = { renderBlock, cellHtml, defaultTranslator, counter };
