'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { prepareTree } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');

const text = (t) => ({ kind: 'richtext', html: `<p>${t}</p>`, text: t });
const link = (href, t) => ({ kind: 'link', href, text: t });
const prepared = (block) => {
  const tree = prepareTree({ regions: [{ name: 'main', blocks: [block] }], warnings: [] });
  return { block: tree.regions[0].blocks[0], warnings: tree.warnings };
};

test('title: level from the first number variant, other variants as hooks', () => {
  const { block, warnings } = prepared({ type: 'title', variants: ['3', 'underline'], rows: [[text('Hello <you>')]] });
  assert.deepStrictEqual(warnings, []);
  assert.strictEqual(renderBlock(block), '<h3 class="title title--underline underline">Hello &lt;you&gt;</h3>');
});

test('title: missing or out-of-range level falls back to 2', () => {
  assert.match(renderBlock(prepared({ type: 'title', variants: [], rows: [[text('A')]] }).block), /^<h2 class="title">A<\/h2>$/);
  const bad = prepared({ type: 'title', variants: ['7'], rows: [[text('A')]] });
  assert.match(renderBlock(bad.block), /^<h2 /);
  assert.deepStrictEqual(bad.warnings, [{ code: 'invalid_title_level', value: '7' }]);
});

test('button: one link with variants', () => {
  const { block } = prepared({ type: 'button', variants: ['primary'], rows: [[link('/a/', 'Go')]] });
  assert.strictEqual(renderBlock(block), '<a class="button button--primary" href="/a/">Go</a>');
});

test('buttons: link cells and links inside rich text, non-links warn', () => {
  const { block, warnings } = prepared({
    type: 'buttons',
    variants: [],
    rows: [[link('/a/', 'A'), { kind: 'richtext', html: '<p><a href="/b/">B</a> and <a href="/c/">C &amp; D</a></p>', text: 'B and C & D' }, text('nope')]],
  });
  assert.strictEqual(
    renderBlock(block),
    '<div class="buttons">\n<a class="button" href="/a/">A</a>\n<a class="button" href="/b/">B</a>\n<a class="button" href="/c/">C &amp; D</a>\n</div>'
  );
  assert.deepStrictEqual(warnings, [{ code: 'button_without_link', text: 'nope' }]);
});

test('separator: a visible divider', () => {
  assert.strictEqual(renderBlock(prepared({ type: 'separator', variants: ['dashed'], rows: [] }).block), '<hr class="separator separator--dashed dashed">');
});
