'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { cssKey, checkComponentCss } = require('./component-css');

test('cssKey: <component>.css names the component; anything else is not component CSS', () => {
  assert.strictEqual(cssKey('Price Box.CSS'), 'price-box');
  assert.strictEqual(cssKey('teaser.title.css'), null);
  assert.strictEqual(cssKey('notice.liquid'), null);
});

test('checkComponentCss: rules scoped to the component pass, comments go, media and container blocks are checked inside', () => {
  const source = `/* notice */
.notice { border: 1px solid var(--color-line); }
.notice__title, .notice--wide .notice__title:hover { color: red; }
.notice > p + p ~ a, .notice[data-x], .notice.highlight, .notice:focus-within {}
@media (min-width: 40rem) { .notice { padding: 2rem; } }
@container (min-width: 30rem) { @supports (display: grid) { .notice { display: grid; } } }`;
  const out = checkComponentCss('notice', source);
  assert.ok(out.css, out.reason);
  assert.doesNotMatch(out.css, /\/\*/);
  assert.match(out.css, /@container \(min-width: 30rem\) \{ @supports/);
});

test('checkComponentCss: anything reaching outside the component or loading resources is refused', () => {
  const refused = {
    'body { color: red; }': 'body',
    '.notice, h1 { color: red; }': 'h1',
    '.notice-other { color: red; }': '.notice-other',
    '.noticeboard {}': '.noticeboard',
    '* .notice {}': '* .notice',
    '.notice { background: url(https://x.example/a.png); }': 'url(',
    '.notice { background: URL( "x" ); }': 'url(',
    '@import "x.css";': '@import',
    '@font-face { font-family: x; }': '@font-face',
    '.notice { width: expression(alert(1)); }': 'expression(',
    '.notice { content: "\\3c script"; }': '\\',
    '.notice { } </style><script>': '<',
    '.notice { color: red; ': 'unbalanced',
    '.notice { .x { color: red; } }': 'nested rule',
    '}': 'unbalanced',
    '@media screen { body { color: red; } }': 'body',
  };
  for (const [source, reason] of Object.entries(refused)) {
    assert.deepStrictEqual(checkComponentCss('notice', source), { reason }, source);
  }
});
