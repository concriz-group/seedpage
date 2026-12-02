'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');
const { createTranslator } = require('../i18n');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const rows = [[text('Feature'), text('SeedPage'), text('Other')], [text('Static output'), text('Yes'), text('no')], [text('Price'), text('Free'), text('Sim')]];

test('table compare: yes and no cells become marks with their word for screen readers; other cells stay', () => {
  const html = renderBlock({ type: 'table', variants: ['compare'], rows });
  assert.match(html, /<th scope="col"><p>SeedPage<\/p><\/th>/, 'the header is never a mark');
  assert.match(html, /<td><span class="table__mark table__mark--yes"><span class="visually-hidden">Yes<\/span><\/span><\/td>/);
  assert.match(html, /<td><span class="table__mark table__mark--no"><span class="visually-hidden">No<\/span><\/span><\/td>/);
  assert.match(html, /<td><p>Free<\/p><\/td>/);
});

test('table compare: the words of the site language count too; without the variant nothing changes', () => {
  const t = createTranslator({ catalogs: { 'pt-BR': require('../../locales/pt-BR.json'), en: require('../../locales/en.json') }, locale: 'pt-BR' });
  assert.match(renderBlock({ type: 'table', variants: ['compare'], rows }, { t }), /table__mark--yes"><span class="visually-hidden">Sim</);
  assert.doesNotMatch(renderBlock({ type: 'table', variants: [], rows }), /table__mark/);
  assert.strictEqual(renderBlock({ type: 'table', variants: [], rows: [] }), '');
});
