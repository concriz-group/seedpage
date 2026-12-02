'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { contrastRatio, readableOn } = require('./color-contrast');

test('contrastRatio: black on white is 21, a color on itself is 1, #rgb reads as #rrggbb', () => {
  assert.strictEqual(Math.round(contrastRatio('#000000', '#ffffff')), 21);
  assert.strictEqual(contrastRatio('#c29b47', '#c29b47'), 1);
  assert.strictEqual(contrastRatio('#fff', '#000'), contrastRatio('#ffffff', '#000000'));
});

test('readableOn: a color that already reads on the background is kept', () => {
  assert.strictEqual(readableOn('#1a1a1a', '#ffffff', 4.5), '#1a1a1a');
});

test('readableOn: a light accent on a light background is darkened just enough', () => {
  const gold = readableOn('#c29b47', '#f3efe6', 4.5);
  assert.ok(contrastRatio(gold, '#f3efe6') >= 4.5, gold);
  assert.ok(contrastRatio(gold, '#f3efe6') < 5, `${gold} not darker than needed`);
});

test('readableOn: on a dark background the color is lightened instead', () => {
  const green = readableOn('#2f6b55', '#13201b', 4.5);
  assert.ok(contrastRatio(green, '#13201b') >= 4.5, green);
});

test('readableOn: a value that is not a hex color is returned as it is', () => {
  assert.strictEqual(readableOn('var(--x)', '#ffffff', 4.5), 'var(--x)');
});
