'use strict';

const test = require('node:test');
const assert = require('node:assert');
const m = require('../author/model');
const { listStarters, loadStarter } = require('./starter-files');
const { modelDoc } = require('./files-pages');
const { exampleDoc } = require('./example-doc');
const { parseDocBlocks } = require('./doc-blocks');

// what the author interface writes for a cell opened and saved unchanged, as the page then shows it
const savedAgain = (cell) => parseDocBlocks(exampleDoc({ documentId: 'D', title: 'T', blocks: [{ name: 'x', rows: [[m.cellToValue(cell).paragraphs]] }] })).blocks[0].rows[0][0];

test('rich text: every text of every starter opens in the dialog and saves back unchanged', () => {
  let checked = 0;
  for (const name of listStarters()) {
    for (const page of loadStarter(name).pages) {
      const { blocks } = parseDocBlocks(modelDoc(page.model, page.path));
      for (const block of blocks) {
        for (const cell of (block.rows || []).flat()) {
          if (cell?.kind !== 'richtext' || !cell.html) continue;
          checked += 1;
          assert.strictEqual(savedAgain(cell).html, cell.html, `${name} ${page.path} ${block.type}`);
        }
      }
    }
  }
  assert.ok(checked > 100, `${checked} texts`);
});

test('rich text: bold, italic and links inside sentences save back as they were', () => {
  const html = '<p>We open <strong>Monday</strong> to <em><strong>Friday</strong></em>, see <a href="https://x.example/">our <em>hours</em></a>.</p><h2>Menu</h2><ul><li>One <em>two</em></li><li><a href="/x/">Three</a></li></ul>';
  assert.strictEqual(savedAgain({ kind: 'richtext', html }).html, html);
});
