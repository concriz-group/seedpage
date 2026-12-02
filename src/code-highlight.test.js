'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { highlight, languageOf } = require('./code-highlight');

const kinds = (html) => [...html.matchAll(/<span class="code__(\w+)">([^<]*)<\/span>/g)].map((m) => `${m[1]}:${m[2]}`);

test('languageOf: names and aliases; unknown, null', () => {
  assert.strictEqual(languageOf('Bash'), 'shell');
  assert.strictEqual(languageOf(' JSON '), 'json');
  assert.strictEqual(languageOf('Liquid template'), 'html');
  assert.strictEqual(languageOf('Doc table'), null);
  assert.strictEqual(languageOf(undefined), null);
});

test('highlight: JSON keys, strings, numbers and literals', () => {
  assert.deepStrictEqual(kinds(highlight('{ "a": "b", "n": -2.5, "ok": null }', 'json')), ['key:&quot;a&quot;', 'string:&quot;b&quot;', 'key:&quot;n&quot;', 'number:-2.5', 'key:&quot;ok&quot;', 'keyword:null']);
});

test('highlight: shell flags, variables and comments, not a # inside a word', () => {
  assert.deepStrictEqual(kinds(highlight('npm run docs -- --out $HOME/s # go\nnode a#b', 'Bash')), ['keyword:--out', 'key:$HOME', 'comment:# go']);
});

test('highlight: JavaScript, CSS and HTML with Liquid', () => {
  assert.deepStrictEqual(kinds(highlight('const a = `x`; // c', 'js')), ['keyword:const', 'string:`x`', 'comment:// c']);
  assert.deepStrictEqual(kinds(highlight('/* c */ .a { color: red; } @media (width > 2rem) {}', 'CSS')), ['comment:/* c */', 'key:color', 'keyword:@media', 'number:2rem']);
  assert.deepStrictEqual(kinds(highlight('<a href="x">{{ t }}</a><!-- n -->', 'HTML')), ['keyword:&lt;a', 'key:href', 'string:&quot;x&quot;', 'keyword:&gt;', 'keyword:{{ t }}', 'keyword:&lt;/a', 'keyword:&gt;', 'comment:&lt;!-- n --&gt;']);
});

test('highlight: unknown languages and text between tokens are only escaped', () => {
  assert.strictEqual(highlight('a < b & "c"', 'Text'), 'a &lt; b &amp; &quot;c&quot;');
  assert.strictEqual(highlight('x < 1', 'js'), 'x &lt; <span class="code__number">1</span>');
});
