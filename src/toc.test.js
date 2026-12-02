'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { resolveToc } = require('./resolve-components');
const title = require('./components/title');

test('table of contents: the headings of title components count, with an anchor each, beside those of the text', () => {
  const tree = { regions: [{ blocks: [
    { type: 'toc', variants: [] },
    { type: 'title', variants: [], level: 2, text: 'What you need' },
    { type: 'text', html: '<h2>Install</h2><p>Run it.</p>' },
    { type: 'title', variants: [], level: 3, text: 'Small print' },
  ] }] };
  const out = resolveToc(tree);
  const blocks = out.regions[0].blocks;
  assert.deepStrictEqual(blocks[0].items, [{ text: 'What you need', id: 'what-you-need', level: 2 }, { text: 'Install', id: 'install', level: 2 }]);
  assert.strictEqual(blocks[1].anchor, 'what-you-need');
  assert.match(title.render(blocks[1]), /<h2 id="what-you-need"/);
  assert.strictEqual(blocks[3].anchor, 'small-print', 'a third level has an anchor; it is listed only in the deep variant');
  assert.doesNotMatch(title.render({ variants: [], level: 2, text: 'Plain' }), / id=/, 'a title without a table of contents has no anchor');
});
