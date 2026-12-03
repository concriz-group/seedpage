'use strict';

/**
 * Site navigation: the menu nav-menu.js builds from the page tree becomes a
 * labeled <nav> with up to two levels of submenus. On narrow screens it arrives
 * collapsed, so its script moves nothing; without scripts the list stays visible.
 */

const { renderTemplate } = require('./render-template');

/** The menu (`nav/nav.liquid`, one level of submenus); the footer and side variants have no toggle. */
function renderNav(block, { t, id, templates }) {
  if (!block.items?.length) return '';
  const footer = block.variants.includes('footer');
  const side = block.variants.includes('side');
  const label = footer ? 'site.nav.footer' : side ? 'site.nav.side' : 'site.nav.label';
  return renderTemplate(
    block,
    'nav',
    { label: t(label), menu: t('site.nav.menu'), toggle: !footer && !side, id, items: block.items },
    templates
  );
}

const NAV_CSS = `
.nav__list, .nav__sublist { list-style: none; margin: 0; padding: 0; }
.nav__list { display: flex; flex-wrap: wrap; gap: var(--space); }
.nav--side .nav__list { flex-direction: column; flex-wrap: nowrap; gap: 0.35rem; }
.nav--side .nav__sublist { margin-top: 0.35rem; display: grid; gap: 0.35rem; }
.nav--side .nav__link { text-decoration: none; }
.nav--side .nav__link:hover { text-decoration: underline; }
.nav__sublist { padding-inline-start: var(--space); }
.nav__link[aria-current="page"] { font-weight: 700; }
.nav__toggle {
  display: none;
  font: inherit;
  padding: 0.4em 0.9em;
  border: 1px solid var(--color-line);
  border-radius: var(--radius);
  background: transparent;
  color: inherit;
  cursor: pointer;
}`;

/** The menu spans the page, so unlike other blocks it collapses by screen width. */
function navCss(breakpoint) {
  if (!breakpoint) return NAV_CSS.trim();
  return `${NAV_CSS.trim()}

@media not all and (min-width: ${breakpoint.px}px) {
  .nav--enhanced .nav__toggle {
    display: inline-block;
  }

  .nav--enhanced .nav__list {
    flex-direction: column;
  }

  .nav--enhanced:not(.nav--open) .nav__list {
    display: none;
  }
}

@media (scripting: none) {
  .nav--enhanced .nav__toggle {
    display: none;
  }

  .nav--enhanced .nav__list {
    display: flex;
  }
}`;
}

/** Where the menu collapses: the theme's breakpoint (`navCollapse`), else the grid's `md`. */
function collapseBreakpoint({ grid, theme }) {
  const byName = (name) => grid.breakpoints.find((b) => b.name === name);
  return byName(theme) || byName('md') || null;
}

const component = {
  name: 'nav',
  editor: {
    group: 'navigation',
    form: 'keyed',
    fields: [
      { name: 'root', kind: 'link' },
      { name: 'depth', kind: 'option', choices: ['1', '2'] },
      { name: 'order', kind: 'option', choices: ['title', 'manual'] },
      { name: 'open', kind: 'option', choices: ['all', 'current'] },
      { name: 'items', kind: 'list' },
    ],
    variants: ['footer', 'side'],
    example: [['depth', '1']],
  },
  render: (b, { t, nextId, templates }) => renderNav(b, { t, id: nextId('nav'), templates }),
  css: ({ navBreakpoint } = {}) => navCss(navBreakpoint),
  client: 'nav.client.js',
};

module.exports = { renderNav, navCss, collapseBreakpoint, component };
