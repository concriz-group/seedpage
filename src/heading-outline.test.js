'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { outlineHeadings } = require('./heading-outline');

test('outlineHeadings: a heading never goes more than one level below the one before it', () => {
  const html = '<h1 class="t">Blog</h1><ul><li><h3 class="x">A</h3></li><li><h3 class="x">B</h3></li></ul><h2>More</h2><h4>C</h4>';
  assert.strictEqual(outlineHeadings(html), '<h1 class="t">Blog</h1><ul><li><h2 class="x">A</h2></li><li><h2 class="x">B</h2></li></ul><h2>More</h2><h3>C</h3>');
});

test('outlineHeadings: a page already in order, or the first heading of a page, keeps its levels', () => {
  const html = '<h2>Intro</h2><h3>Detail</h3><h2>Next</h2><h1>Big</h1><h2>Under</h2>';
  assert.strictEqual(outlineHeadings(html), html);
  assert.strictEqual(outlineHeadings('<p>No headings</p>'), '<p>No headings</p>');
});

test('outlineHeadings: a deeper heading after a lowered one follows the lowered level', () => {
  assert.strictEqual(outlineHeadings('<h1>A</h1><h3>B</h3><h4>C</h4><h5>D</h5>'), '<h1>A</h1><h2>B</h2><h3>C</h3><h4>D</h4>');
});
