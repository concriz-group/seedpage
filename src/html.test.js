'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { escapeHtml } = require('./html');

test('escapeHtml: escapes the characters that end text or attribute values', () => {
  assert.strictEqual(escapeHtml(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.strictEqual(escapeHtml(null), '');
  assert.strictEqual(escapeHtml(3), '3');
});

test('htmlToText: drops tags, decodes entities, collapses spaces', () => {
  const { htmlToText, decodeEntities } = require('./html');
  assert.strictEqual(htmlToText('<h2>B &amp; C</h2>\n<p>x  &lt;y&gt;</p>'), 'B & C x <y>');
  assert.strictEqual(htmlToText(null), '');
  assert.strictEqual(decodeEntities('&quot;a&#39;'), `"a'`);
});

test('indentHtml: every line moved right but those inside a pre or a textarea; empty lines stay empty', () => {
  const { indentHtml } = require('./html');
  assert.strictEqual(indentHtml('<div>\n<pre><code>a\n  b</code></pre>\n<p>x</p>\n\n</div>'), '  <div>\n  <pre><code>a\n  b</code></pre>\n  <p>x</p>\n\n  </div>');
  assert.strictEqual(indentHtml('<textarea>\none\n</textarea>\n<p>y</p>', '    '), '    <textarea>\none\n</textarea>\n    <p>y</p>');
});
