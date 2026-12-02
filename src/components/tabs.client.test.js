'use strict';

const test = require('node:test');
const assert = require('node:assert');

const enhance = require('./tabs.client');
const { createDocument, h } = require('../../fixtures/fake-dom');

function tabs(n = 3) {
  const d = createDocument();
  const kids = [];
  for (let i = 1; i <= n; i += 1) {
    kids.push(h(d, 'h3', { class: 'tabs__label', id: `t-label-${i}`, text: `Tab ${i}` }));
    kids.push(h(d, 'div', { class: 'tabs__panel', id: `t-panel-${i}` }));
  }
  const root = h(d, 'div', { class: 'tabs', 'data-tabs': true }, ...kids);
  return { d, root, tabsEls: () => root.querySelectorAll('.tabs__tab'), panels: () => root.querySelectorAll('.tabs__panel') };
}
const shown = (c) => c.panels().map((p) => !p.hidden);

test('tabs client: builds a tab list from the labels and shows the first panel', () => {
  const c = tabs();
  enhance(c.root, c.d);
  const list = c.root.children[0];
  assert.ok(list.classList.contains('tabs__list'));
  assert.strictEqual(list.getAttribute('role'), 'tablist');
  const [first, second] = c.tabsEls();
  assert.strictEqual(first.textContent, 'Tab 1');
  assert.strictEqual(first.getAttribute('role'), 'tab');
  assert.strictEqual(first.getAttribute('aria-controls'), 't-panel-1');
  assert.strictEqual(first.getAttribute('aria-selected'), 'true');
  assert.strictEqual(second.getAttribute('tabindex'), '-1');
  assert.strictEqual(c.panels()[0].getAttribute('role'), 'tabpanel');
  assert.strictEqual(c.panels()[0].getAttribute('aria-labelledby'), first.id);
  assert.ok(c.root.querySelectorAll('.tabs__label').every((l) => l.hidden));
  assert.deepStrictEqual(shown(c), [true, false, false]);
});

test('tabs client: clicking and arrow keys select tabs, moving focus', () => {
  const c = tabs();
  enhance(c.root, c.d);
  const t = c.tabsEls();
  t[2].click();
  assert.deepStrictEqual(shown(c), [false, false, true]);
  t[2].dispatch('keydown', { key: 'ArrowRight' });
  assert.deepStrictEqual(shown(c), [true, false, false]);
  assert.strictEqual(c.d.activeElement, t[0]);
  t[0].dispatch('keydown', { key: 'ArrowLeft' });
  assert.deepStrictEqual(shown(c), [false, false, true]);
  t[2].dispatch('keydown', { key: 'Home' });
  assert.deepStrictEqual(shown(c), [true, false, false]);
  t[0].dispatch('keydown', { key: 'End' });
  assert.deepStrictEqual(shown(c), [false, false, true]);
  t[2].dispatch('keydown', { key: 'a' });
  assert.deepStrictEqual(shown(c), [false, false, true]);
});

test('tabs client: a single panel stays as it is', () => {
  const c = tabs(1);
  enhance(c.root, c.d);
  assert.strictEqual(c.tabsEls().length, 0);
});
