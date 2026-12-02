'use strict';

const test = require('node:test');
const assert = require('node:assert');

const enhance = require('./list-filter.client');
const { createDocument, h } = require('../../fixtures/fake-dom');

const MESSAGES = { label: 'Filter', all: 'All', results: { one: '{count} result', other: '{count} results' } };

function list() {
  const d = createDocument();
  const item = (tags) => h(d, 'li', { class: 'list-pages__item', 'data-tags': tags });
  const ul = h(d, 'ul', {
    class: 'list-pages',
    'data-filter': true,
    'data-tag-labels': JSON.stringify({ cycling: 'Cycling', climbing: 'Climbing' }),
    'data-messages': JSON.stringify(MESSAGES),
  }, item('climbing'), item('cycling climbing'), item('cycling'), item(''));
  const wrap = h(d, 'div', {}, ul);
  return { d, ul, wrap, items: () => ul.querySelectorAll('.list-pages__item') };
}
const shown = (c) => c.items().map((i) => !i.hidden);

test('list filter: builds All plus one button per tag, alphabetical, before the list', () => {
  const c = list();
  enhance(c.ul, c.d, { lang: 'en' });
  const group = c.wrap.children[0];
  assert.ok(group.classList.contains('list-pages__filter'));
  assert.strictEqual(group.getAttribute('role'), 'group');
  assert.strictEqual(group.getAttribute('aria-label'), 'Filter');
  assert.deepStrictEqual(group.children.map((b) => [b.textContent, b.getAttribute('aria-pressed')]), [
    ['All', 'true'], ['Climbing', 'false'], ['Cycling', 'false'],
  ]);
  assert.strictEqual(c.wrap.children[1].getAttribute('aria-live'), 'polite');
  assert.deepStrictEqual(shown(c), [true, true, true, true]);
});

test('list filter: choosing a tag shows only its items and announces the count', () => {
  const c = list();
  enhance(c.ul, c.d, { lang: 'en' });
  const [all, climbing, cycling] = c.wrap.children[0].children;
  const status = c.wrap.children[1];
  climbing.click();
  assert.deepStrictEqual(shown(c), [true, true, false, false]);
  assert.strictEqual(climbing.getAttribute('aria-pressed'), 'true');
  assert.strictEqual(all.getAttribute('aria-pressed'), 'false');
  assert.strictEqual(status.textContent, '2 results');
  cycling.click();
  assert.deepStrictEqual(shown(c), [false, true, true, false]);
  all.click();
  assert.deepStrictEqual(shown(c), [true, true, true, true]);
  assert.strictEqual(status.textContent, '4 results');
});

test('list filter: a list without tags is left alone', () => {
  const d = createDocument();
  const ul = h(d, 'ul', { class: 'list-pages', 'data-filter': true, 'data-tag-labels': '{}', 'data-messages': JSON.stringify(MESSAGES) });
  const wrap = h(d, 'div', {}, ul);
  enhance(ul, d, { lang: 'en' });
  assert.strictEqual(wrap.children.length, 1);
});
