'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { image, button, heading, rich, cellHtml } = require('./atoms');

test('image: escapes every attribute and keeps responsive hints', () => {
  const html = image({ kind: 'image', src: '/a.webp" onerror="x', alt: 'A "quote" <b>', srcset: '/a-400.webp 400w', sizes: '100vw', width: 800, height: 600 });
  assert.strictEqual(
    html,
    '<img src="/a.webp&quot; onerror=&quot;x" srcset="/a-400.webp 400w" sizes="100vw" alt="A &quot;quote&quot; &lt;b&gt;" width="800" height="600" loading="lazy" decoding="async">'
  );
  assert.strictEqual(image({ kind: 'image', src: '/x.png' }), '<img src="/x.png" alt="" loading="lazy" decoding="async">');
});

test('button: an escaped link with optional variants', () => {
  assert.strictEqual(button({ kind: 'link', href: '/a/?q="x"', text: '<script>alert(1)</script>' }),
    '<a class="button" href="/a/?q=&quot;x&quot;">&lt;script&gt;alert(1)&lt;/script&gt;</a>');
  assert.strictEqual(button({ kind: 'link', href: '/a/', text: 'Go' }, ['primary']), '<a class="button button--primary" href="/a/">Go</a>');
});

test('heading and rich text', () => {
  assert.strictEqual(heading(3, 'Hi &amp; bye', 'teaser__title'), '<h3 class="teaser__title">Hi &amp; bye</h3>');
  assert.strictEqual(heading(2, 'X'), '<h2>X</h2>');
  assert.strictEqual(rich({ kind: 'richtext', html: '<p>ok</p>' }), '<p>ok</p>');
});

test('cellHtml: dispatches by cell kind', () => {
  assert.match(cellHtml({ kind: 'image', src: '/i.png' }), /^<img /);
  assert.match(cellHtml({ kind: 'link', href: '/', text: 'Home' }), /^<a class="button"/);
  assert.strictEqual(cellHtml({ kind: 'richtext', html: '<p>t</p>' }), '<p>t</p>');
  assert.strictEqual(cellHtml({ kind: 'empty' }), '');
  assert.strictEqual(cellHtml(null), '');
});
