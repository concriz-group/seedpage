'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { renderNav } = require('./nav');
const { createTranslator } = require('../i18n');
const { CATALOGS } = require('../locales');

const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });

const NAV = {
  type: 'nav',
  variants: [],
  items: [
    { text: 'Magazine', href: '/magazine/', children: [{ text: 'Surf & <Ski>', href: '/magazine/surf/', children: [{ text: 'Waves', href: '/magazine/surf/waves/', children: [] }] }] },
    { text: 'FAQs', href: '/faqs/', children: [] },
    { text: 'FAQ again', href: '/faqs/', children: [] },
  ],
};

test('renderNav: a labeled landmark with list, items and links', () => {
  const html = renderNav(NAV, { t, path: '/', id: 'nav-1' });
  assert.match(html, /^<nav class="nav nav--enhanced" aria-label="Main navigation" data-nav>/);
  assert.match(html, /<ul class="nav__list" id="nav-1">/);
  assert.match(html, /<li class="nav__item"><a class="nav__link" href="\/magazine\/">Magazine<\/a>\s*<ul class="nav__sublist">/);
  assert.match(html, /Surf &amp; &lt;Ski&gt;/);
  assert.match(html, /<a class="nav__link" href="\/magazine\/surf\/waves\/">Waves<\/a>/);
});

test('renderNav: the same markup on every page; the browser marks the current one (nav.client.js)', () => {
  assert.strictEqual(renderNav(NAV, { t, path: '/faqs/', id: 'nav-1' }), renderNav(NAV, { t, path: '/', id: 'nav-1' }));
  assert.doesNotMatch(renderNav(NAV, { t, path: '/faqs/', id: 'nav-1' }), /aria-current/);
});

test('renderNav: the main menu is collapsible from the first paint, so its script moves nothing', () => {
  const html = renderNav(NAV, { t, path: '/', id: 'nav-7' });
  assert.match(html, /^<nav class="nav nav--enhanced" /);
  assert.match(html, /<button class="nav__toggle" type="button" aria-expanded="false" aria-controls="nav-7">Menu<\/button>/);
});

test('renderNav: the footer variant has its own label and no toggle', () => {
  const html = renderNav({ ...NAV, variants: ['footer'] }, { t, path: '/', id: 'nav-2' });
  assert.match(html, /aria-label="Footer navigation"/);
  assert.match(html, /class="nav nav--footer footer"/);
  assert.doesNotMatch(html, /nav__toggle/);
});

test('renderNav: the side variant, the menu of a section, is labeled for it and has no toggle', () => {
  const html = renderNav({ ...NAV, variants: ['side'] }, { t, path: '/faqs/', id: 'nav-3' });
  assert.match(html, /^<nav class="nav nav--side side" aria-label="Section navigation" data-nav>/);
  assert.doesNotMatch(html, /nav__toggle/);
  assert.doesNotMatch(html, /aria-current/);
});

test('renderNav: an empty menu renders nothing', () => {
  assert.strictEqual(renderNav({ type: 'nav', variants: [], items: [] }, { t, path: '/', id: 'nav-1' }), '');
});

const { navCss, collapseBreakpoint } = require('./nav');

test('navCss: without a breakpoint the menu never collapses', () => {
  const css = navCss(null);
  assert.match(css, /\.nav__list/);
  assert.doesNotMatch(css, /@media/);
  assert.match(css, /\.nav__toggle \{\s*display: none;/);
});

test('navCss: below the breakpoint an enhanced menu hides its list until opened', () => {
  const css = navCss({ name: 'lg', px: 1025 });
  const media = css.slice(css.indexOf('@media not all and (min-width: 1025px)'));
  assert.ok(media.length > 0);
  assert.match(media, /\.nav--enhanced \.nav__toggle \{\s*display: inline-block;/);
  assert.match(media, /\.nav--enhanced:not\(\.nav--open\) \.nav__list \{\s*display: none;/);
});

test('navCss: without scripts the collapsible menu shows its list and no toggle', () => {
  const css = navCss({ name: 'md', px: 768 });
  const media = css.slice(css.indexOf('@media (scripting: none)'));
  assert.ok(css.includes('@media (scripting: none)'));
  assert.match(media, /\.nav--enhanced \.nav__toggle \{\s*display: none;/);
  assert.match(media, /\.nav--enhanced \.nav__list \{\s*display: flex;/);
});

const GRID = { breakpoints: [{ name: 'base', px: 0 }, { name: 'md', px: 768 }, { name: 'lg', px: 1025 }] };

test('collapseBreakpoint: the theme\'s breakpoint, else md, else none', () => {
  assert.strictEqual(collapseBreakpoint({ grid: GRID, theme: 'lg' }).name, 'lg');
  assert.strictEqual(collapseBreakpoint({ grid: GRID, theme: 'xxl' }).name, 'md');
  assert.strictEqual(collapseBreakpoint({ grid: { breakpoints: [{ name: 'base', px: 0 }] } }), null);
});
