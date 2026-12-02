'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { splitRows } = require('./fields');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const empty = { kind: 'empty' };

test('splitRows: a key row may have empty cells after its value, as rows of a wide Docs table do', () => {
  const { keyed, loose } = splitRows({ rows: [[text('title'), text('A'), empty], [text('x'), text('y'), text('z')], [text('title'), empty, empty]] }, new Set(['title']));
  assert.deepStrictEqual(keyed, [['title', text('A')], ['title', empty]]);
  assert.deepStrictEqual(loose, [text('x'), text('y'), text('z')]);
});
