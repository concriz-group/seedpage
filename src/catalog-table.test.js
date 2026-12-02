'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { clipboardTable } = require('./catalog-table');

const t = (key) => ({ 'component.field.image': 'Image', 'component.field.photo': 'Photo' })[key] || key;

const ENTRY = {
  name: 'trip-teaser',
  base: 'teaser',
  fixed: ['wide'],
  fields: [{ name: 'image', kind: 'image' }],
  example: [
    ['image', { image: 'A mountain' }],
    ['title', 'Rock & <ice>'],
    ['link', { link: 'Read more', href: 'https://senda.example/a?x=1&y="2"' }],
    [{ list: ['One', 'Two'] }],
  ],
};

const unstyled = (html) => html.replace(/ style="[^"]*"/g, '');

test('clipboardTable: visible borders, so the pasted table reads as a table', () => {
  const { html } = clipboardTable(ENTRY, t);
  assert.ok(html.startsWith('<table style="border-collapse:collapse">'));
  assert.strictEqual(html.match(/<td style="border:1px solid #999;padding:4px">/g).length, 8, 'every cell');
});

test('clipboardTable: an HTML table Docs pastes as the component, first cell with the fixed variants', () => {
  const html = unstyled(clipboardTable(ENTRY, t).html);
  assert.ok(html.startsWith('<table><tr><td>trip-teaser (wide)</td></tr>'));
  assert.match(html, /<tr><td>image<\/td><td>\[Image\]<\/td><\/tr>/);
  assert.match(html, /<td>Rock &amp; &lt;ice&gt;<\/td>/);
  assert.match(html, /<td><a href="https:\/\/senda.example\/a\?x=1&amp;y=&quot;2&quot;">Read more<\/a><\/td>/);
  assert.match(html, /<td><ul><li>One<\/li><li>Two<\/li><\/ul><\/td>/);
  assert.ok(html.endsWith('</table>'));
});

test('clipboardTable: plain text with tabs between cells and a line per row', () => {
  const { text } = clipboardTable(ENTRY, t);
  assert.deepStrictEqual(text.split('\n'), ['trip-teaser (wide)', 'image\t[Image]', 'title\tRock & <ice>', 'link\tRead more (https://senda.example/a?x=1&y="2")', 'One, Two']);
});

test('clipboardTable: a component without fixed variants has its bare name', () => {
  const { text } = clipboardTable({ name: 'separator', fixed: [], fields: [], example: [] }, t);
  assert.strictEqual(text, 'separator');
});

test('clipboardTable: titled cells and link list items', () => {
  const { html, text } = clipboardTable({ name: 'nav', fixed: [], example: [[{ title: 'Alps', text: 'Snow' }, { list: [{ link: 'Home', href: '/' }, 'Plain'] }]] }, t);
  assert.match(unstyled(html), /<td><b>Alps<\/b><br>Snow<\/td><td><ul><li><a href="\/">Home<\/a><\/li><li>Plain<\/li><\/ul><\/td>/);
  assert.strictEqual(text.split('\n')[1], 'Alps — Snow\tHome (/), Plain');
});
