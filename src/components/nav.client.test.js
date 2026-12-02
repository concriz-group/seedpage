'use strict';

const test = require('node:test');
const assert = require('node:assert');

const enhance = require('./nav.client');

const HOME = { pathname: '/' };

function fakeElement() {
  const classes = new Set();
  const attrs = {};
  const listeners = {};
  return {
    hidden: true,
    focused: false,
    classList: {
      add: (c) => classes.add(c),
      contains: (c) => classes.has(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
    },
    setAttribute: (k, v) => { attrs[k] = v; },
    getAttribute: (k) => attrs[k],
    addEventListener: (type, fn) => { listeners[type] = fn; },
    fire: (type, event = {}) => listeners[type](event),
    focus() { this.focused = true; },
  };
}

function fakeNav() {
  const nav = fakeElement();
  const toggle = fakeElement();
  const list = fakeElement();
  toggle.setAttribute('aria-expanded', 'false');
  nav.querySelector = (sel) => ({ '.nav__toggle': toggle, '.nav__list': list })[sel];
  nav.querySelectorAll = () => [];
  return { nav, toggle, list };
}

test('nav client: the toggle opens and closes the menu and announces its state', () => {
  const { nav, toggle } = fakeNav();
  enhance(nav, HOME);
  toggle.fire('click');
  assert.ok(nav.classList.contains('nav--open'));
  assert.strictEqual(toggle.getAttribute('aria-expanded'), 'true');
  toggle.fire('click');
  assert.ok(!nav.classList.contains('nav--open'));
  assert.strictEqual(toggle.getAttribute('aria-expanded'), 'false');
});

test('nav client: Escape closes an open menu and returns focus to the toggle', () => {
  const { nav, toggle } = fakeNav();
  enhance(nav, HOME);
  nav.fire('keydown', { key: 'Escape' });
  assert.strictEqual(toggle.focused, false);
  toggle.fire('click');
  nav.fire('keydown', { key: 'Escape' });
  assert.ok(!nav.classList.contains('nav--open'));
  assert.strictEqual(toggle.focused, true);
});

test('nav client: following a link closes the menu', () => {
  const { nav, toggle, list } = fakeNav();
  enhance(nav, HOME);
  toggle.fire('click');
  list.fire('click', { target: { closest: () => null } });
  assert.ok(nav.classList.contains('nav--open'));
  list.fire('click', { target: { closest: () => ({}) } });
  assert.ok(!nav.classList.contains('nav--open'));
});

test('nav client: a nav without a toggle gets no menu behaviour', () => {
  const nav = fakeElement();
  nav.querySelector = () => null;
  nav.querySelectorAll = () => [];
  assert.doesNotThrow(() => enhance(nav, HOME));
});

// links as the browser resolves them: the pathname of each href
function navWithLinks(hrefs) {
  const { nav } = fakeNav();
  const links = hrefs.map((href) => Object.assign(fakeElement(), { pathname: href }));
  nav.querySelectorAll = (sel) => (sel === 'a.nav__link' ? links : []);
  return { nav, links };
}

test('nav client: every link to the page shown is marked current, index.html or not', () => {
  const { nav, links } = navWithLinks(['/en/', '/en/about/', '/en/menu/', '/en/about/']);
  enhance(nav, { pathname: '/en/about/index.html' });
  assert.deepStrictEqual(links.map((a) => a.getAttribute('aria-current')), [undefined, 'page', undefined, 'page']);
});

test('nav client: under a base path, and nothing marked when no link is the page', () => {
  const based = navWithLinks(['/senda-site/en/', '/senda-site/en/surf/']);
  enhance(based.nav, { pathname: '/senda-site/en/surf/' });
  assert.deepStrictEqual(based.links.map((a) => a.getAttribute('aria-current')), [undefined, 'page']);
  const none = navWithLinks(['/en/', '/en/about/']);
  enhance(none.nav, { pathname: '/en/gone/' });
  assert.deepStrictEqual(none.links.map((a) => a.getAttribute('aria-current')), [undefined, undefined]);
});

test('nav client: a footer menu, without a toggle, is marked too', () => {
  const { nav, links } = navWithLinks(['/en/about/']);
  nav.querySelector = () => null;
  enhance(nav, { pathname: '/en/about/' });
  assert.strictEqual(links[0].getAttribute('aria-current'), 'page');
});
