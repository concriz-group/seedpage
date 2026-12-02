'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');
const { codeFields, codeLines } = require('./code');
const enhance = require('./code.client');

const key = (k) => ({ kind: 'richtext', text: k, html: `<p>${k}</p>` });
const cell = (html) => ({ kind: 'richtext', text: html.replace(/<[^>]+>/g, ' '), html });

test('code: one line per paragraph, its spaces kept and its marks read as plain text', () => {
  assert.strictEqual(codeLines(cell('<p>if (a &lt; b) {</p><p>  return &quot;&amp;&quot;;</p><p></p><p>}</p>')), 'if (a < b) {\n  return "&";\n\n}');
  assert.strictEqual(codeLines(cell('<h2>npm <strong>start</strong></h2>')), 'npm start');
  assert.strictEqual(codeLines({ kind: 'link', text: 'https://seedpage.uk', href: 'https://seedpage.uk' }), 'https://seedpage.uk');
  assert.strictEqual(codeLines({ kind: 'empty' }), '');
  assert.strictEqual(codeLines(undefined), '');
});

test('code: by key or in order, the language optional', () => {
  assert.deepStrictEqual(codeFields({ rows: [[key('language'), cell('<p>Bash</p>')], [key('code'), cell('<p>npm start</p>')]] }), { code: 'npm start', language: 'Bash' });
  assert.deepStrictEqual(codeFields({ rows: [[cell('<p>npm test</p>')]] }), { code: 'npm test', language: '' });
  assert.deepStrictEqual(codeFields({ rows: [[cell('<p>a</p>')], [cell('<p>JSON</p>')]] }), { code: 'a', language: 'JSON' });
});

test('code: escaped in a focusable pre, its language named, the copy labels for the script', () => {
  const html = renderBlock({ type: 'code', variants: [], rows: [[key('language'), cell('<p>HTML</p>')], [key('code'), cell('<p>&lt;p&gt;hi&lt;/p&gt;</p>')]] });
  assert.match(html, /<figure class="code" data-code data-copy="Copy" data-copied="Copied">/);
  assert.match(html, /<figcaption class="code__language">HTML<\/figcaption>/);
  assert.match(html, /<pre class="code__pre" tabindex="0"><code class="code__text"><span class="code__keyword">&lt;p<\/span><span class="code__keyword">&gt;<\/span>hi/, 'escaped, and coloured at build time');
  assert.doesNotMatch(renderBlock({ type: 'code', variants: [], rows: [[cell('<p>x</p>')]] }), /figcaption/);
  assert.strictEqual(renderBlock({ type: 'code', variants: [], rows: [] }), '');
});

function fakeDocument(text, { clipboard = true } = {}) {
  const made = [];
  const copied = [];
  const node = (tag) => {
    const n = { tag, attrs: {}, children: [], listeners: {}, textContent: '' };
    n.setAttribute = (k, v) => (n.attrs[k] = v);
    n.getAttribute = (k) => n.attrs[k];
    n.addEventListener = (e, f) => (n.listeners[e] = f);
    n.appendChild = (c) => n.children.push(c);
    made.push(n);
    return n;
  };
  const root = node('figure');
  root.attrs = { 'data-copy': 'Copy', 'data-copied': 'Copied' };
  const code = { textContent: text };
  root.querySelector = () => code;
  const win = { navigator: clipboard ? { clipboard: { writeText: (t) => (copied.push(t), Promise.resolve()) } } : {}, setTimeout: (f) => f() };
  return { root, doc: { createElement: node }, win, copied };
}

test('code.client: a copy button that copies the code and says so, then goes back', async () => {
  const { root, doc, win, copied } = fakeDocument('npm start');
  enhance(root, doc, win);
  const button = root.children[0];
  assert.deepStrictEqual([button.tag, button.attrs.class, button.attrs.type, button.textContent], ['button', 'code__copy', 'button', 'Copy']);
  await button.listeners.click();
  assert.deepStrictEqual(copied, ['npm start']);
  assert.strictEqual(button.textContent, 'Copy', 'back to its label once the time passed');

  const slow = fakeDocument('x');
  slow.win.setTimeout = () => {};
  enhance(slow.root, slow.doc, slow.win);
  await slow.root.children[0].listeners.click();
  assert.strictEqual(slow.root.children[0].textContent, 'Copied');
});

test('code.client: without a clipboard there is no button', () => {
  const { root, doc, win } = fakeDocument('x', { clipboard: false });
  enhance(root, doc, win);
  assert.strictEqual(root.children.length, 0);
});
