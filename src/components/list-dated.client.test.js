'use strict';

const test = require('node:test');
const assert = require('node:assert');

const enhance = require('./list-dated.client');
const { createDocument, h } = require('../../fixtures/fake-dom');

// a list as the build sends it: the items of the build's day, then hidden the ones a later day may show
function list(op, limit, items) {
  const d = createDocument();
  const ul = h(d, 'ul', { class: 'list-pages', 'data-dated': op, 'data-limit': limit }, ...items.map(([when, later]) => h(d, 'li', { 'data-when': when, ...(later ? { hidden: true } : {}), text: when })));
  return { ul, shown: () => ul.querySelectorAll('li').filter((li) => !li.hidden).map((li) => li.textContent) };
}

test('list dated: upcoming events as of the visitor\'s day; the ones gone by leave, the next fill the limit', () => {
  const c = list('>=', '2', [['2027-03-01'], ['2027-03-10'], ['2027-03-20', true], ['2027-04-01', true]]);
  enhance(c.ul, '2027-03-05');
  assert.deepStrictEqual(c.shown(), ['2027-03-10', '2027-03-20']);
  assert.strictEqual(c.ul.querySelectorAll('li').length, 2, 'what is not shown is gone, so a tag filter cannot bring it back');
  assert.strictEqual(c.ul.hidden, false);
});

test('list dated: a past list takes an event once its day is over; a date and time counts from the day\'s start', () => {
  const c = list('<', '', [['2027-03-10T20:00', true], ['2027-03-01T09:00'], ['2027-02-01T09:00']]);
  enhance(c.ul, '2027-03-11');
  assert.deepStrictEqual(c.shown(), ['2027-03-10T20:00', '2027-03-01T09:00', '2027-02-01T09:00']);
  const today = list('=', '', [['2027-03-10'], ['2027-03-11', true]]);
  enhance(today.ul, '2027-03-11');
  assert.deepStrictEqual(today.shown(), ['2027-03-11']);
  for (const [op, at, want] of [['<=', '2027-03-10', ['2027-03-10']], ['>', '2027-03-10', ['2027-03-11']], ['!=', '2027-03-10', ['2027-03-11']]]) {
    const other = list(op, '', [['2027-03-10'], ['2027-03-11', true]]);
    enhance(other.ul, at);
    assert.deepStrictEqual(other.shown(), want, op);
  }
});

test('list dated: a list left empty hides; an unknown comparison leaves the list as built', () => {
  const c = list('>=', '3', [['2027-03-01']]);
  enhance(c.ul, '2027-04-01');
  assert.strictEqual(c.ul.hidden, true);
  const odd = list('~', '', [['2027-03-01'], ['2027-03-02', true]]);
  enhance(odd.ul, '2027-04-01');
  assert.deepStrictEqual(odd.shown(), ['2027-03-01']);
});
