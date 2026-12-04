'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { escapeHtml, readableText } = require('./html');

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

test('readableText: the main content a reader sees, a line per block, without menus, scripts or buttons', () => {
  const html = `<html><body><header><nav><a href="/">Home</a></nav></header>
<main><h1>Our &amp; menu</h1><nav aria-label="Pages"><a>Next</a></nav>
<p>Fresh <strong>bread</strong>
every morning.</p><ul><li>Soup</li><li>Tart</li></ul><button type="button">Copy</button>
<table><tr><th>Dish</th><th>Price</th></tr><tr><td>Soup</td><td>6.00</td></tr></table>
<script>var x = "<p>no</p>";</script><style>p{}</style><svg><title>icon</title></svg><p>6.00</p><p>6.00</p><p>Soup</p></main>
<footer><p>Footer</p></footer></body></html>`;
  assert.strictEqual(readableText(html), ['Our & menu', 'Fresh bread every morning.', 'Soup', 'Tart', 'Dish Price', 'Soup 6.00', '6.00', 'Soup'].join('\n'));
});

test('readableText: the body when a page has no main element', () => {
  assert.strictEqual(readableText('<body><p>One</p><p>Two</p></body>'), 'One\nTwo');
});

test('readableText: a code block keeps its lines', () => {
  assert.strictEqual(readableText('<main><p>Run:</p><pre><code>npm install\nnpm start</code></pre></main>'), 'Run:\nnpm install\nnpm start');
});
