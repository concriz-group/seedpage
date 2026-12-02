'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { parseLength } = require('./css-length');

test('parseLength: keeps the text as written and converts to px for ordering', () => {
  const cases = [
    ['0', 0],
    ['768px', 768],
    ['48rem', 768],
    ['3em', 48],
    ['12pt', 16],
    ['1in', 96],
    ['2.54cm', 96],
    ['25.4mm', 96],
    ['101.6Q', 96],
    ['1pc', 16],
    ['1.5REM', 24],
  ];
  for (const [text, px] of cases) {
    const out = parseLength(text);
    assert.strictEqual(out.text, text, text);
    assert.ok(Math.abs(out.px - px) < 1e-9, `${text} -> ${out.px}`);
  }
});

test('parseLength: trims surrounding spaces', () => {
  assert.deepStrictEqual(parseLength(' 40rem '), { text: '40rem', px: 640 });
});

test('parseLength: rejects anything that is not a non-negative supported length', () => {
  for (const text of ['wide', '-10px', '10%', '50vw', '20ch', '2ex', '10', '', '1e3px', 'px', '10 px', null, undefined]) {
    assert.strictEqual(parseLength(text), null, String(text));
  }
});
