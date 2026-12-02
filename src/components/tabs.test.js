'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { prepareTree } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');
const { createTranslator } = require('../i18n');
const { CATALOGS } = require('../locales');

const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });
const text = (s) => ({ kind: 'richtext', html: `<p>${s}</p>`, text: s });

test('tabs: without scripts every panel shows under its label as a heading', () => {
  const html = renderBlock({ type: 'tabs', variants: [], rows: [[text('Booking <now>'), text('How to book')], [{ kind: 'empty' }, text('Second')]] }, { t });
  assert.strictEqual(html, [
    '<div class="tabs" data-tabs>',
    '<h3 class="tabs__label" id="tabs-1-label-1">Booking &lt;now&gt;</h3>',
    '<div class="tabs__panel" id="tabs-1-panel-1"><p>How to book</p></div>',
    '<h3 class="tabs__label" id="tabs-1-label-2">Tab 2</h3>',
    '<div class="tabs__panel" id="tabs-1-panel-2"><p>Second</p></div>',
    '</div>',
  ].join('\n'));
});

test('tabs: a single panel or an unlabeled panel warns', () => {
  const run = (rows) => prepareTree({ regions: [{ name: 'main', blocks: [{ type: 'tabs', variants: [], rows }] }], warnings: [] }).warnings;
  assert.deepStrictEqual(run([[text('A'), text('a')]]), [{ code: 'single_item_container', block: 'tabs' }]);
  assert.deepStrictEqual(run([[text('A'), text('a')], [{ kind: 'empty' }, text('b')]]), [{ code: 'unnamed_item', block: 'tabs', index: 2 }]);
});
