'use strict';

const test = require('node:test');
const assert = require('node:assert');

const enhance = require('./nav.client');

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
  return { nav, toggle, list };
}

test('nav client: the toggle opens and closes the menu and announces its state', () => {
  const { nav, toggle } = fakeNav();
  enhance(nav);
  toggle.fire('click');
  assert.ok(nav.classList.contains('nav--open'));
  assert.strictEqual(toggle.getAttribute('aria-expanded'), 'true');
  toggle.fire('click');
  assert.ok(!nav.classList.contains('nav--open'));
  assert.strictEqual(toggle.getAttribute('aria-expanded'), 'false');
});

test('nav client: Escape closes an open menu and returns focus to the toggle', () => {
  const { nav, toggle } = fakeNav();
  enhance(nav);
  nav.fire('keydown', { key: 'Escape' });
  assert.strictEqual(toggle.focused, false);
  toggle.fire('click');
  nav.fire('keydown', { key: 'Escape' });
  assert.ok(!nav.classList.contains('nav--open'));
  assert.strictEqual(toggle.focused, true);
});

test('nav client: following a link closes the menu', () => {
  const { nav, toggle, list } = fakeNav();
  enhance(nav);
  toggle.fire('click');
  list.fire('click', { target: { closest: () => null } });
  assert.ok(nav.classList.contains('nav--open'));
  list.fire('click', { target: { closest: () => ({}) } });
  assert.ok(!nav.classList.contains('nav--open'));
});

test('nav client: a nav without a toggle is left alone', () => {
  const nav = fakeElement();
  nav.querySelector = () => null;
  assert.doesNotThrow(() => enhance(nav));
});
