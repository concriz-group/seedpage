'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');
const { dishSections } = require('./dishes');

const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const row = (...values) => values.map((v) => (v ? text(v) : { kind: 'empty' }));
const LABELS = { 'site.dishes.tag.new': 'Novo', 'site.dishes.tag.popular': 'Mais pedido', 'site.dishes.tag.vegan': 'Vegano', 'site.dishes.tag.gluten-free': 'Sem glúten', 'site.dishes.mark.vegan': 'VG', 'site.dishes.mark.gluten-free': 'SG' };
const t = (key) => LABELS[key] || key;

test('dishes: grouped by section in order, a row without a name is the section note', () => {
  const { sections } = dishSections([row('To share', '', 'For the table.'), row('To share', 'Hummus', 'Chickpeas.', '7.50'), row('', 'Bread', '', '2.00'), row('Bowls', 'Market bowl', '', '12.50')], t);
  assert.deepStrictEqual(sections.map((s) => [s.id, s.title, s.note, s.items.map((i) => i.name)]), [['to-share', 'To share', 'For the table.', ['Hummus', 'Bread']], ['bowls', 'Bowls', '', ['Market bowl']]]);
});

test('dishes: tags by key or by label become badges and diet marks; the legend lists the marks used', () => {
  const { sections, marks } = dishSections([row('A', 'Bowl', '', '9', 'new, Vegano, sem glúten, chef choice')], t);
  const [item] = sections[0].items;
  assert.deepStrictEqual(item.badges, [{ key: 'new', label: 'Novo' }]);
  assert.deepStrictEqual(item.marks.map((m) => m.key), ['vegan', 'gluten-free']);
  assert.deepStrictEqual(item.others, ['chef choice']);
  assert.deepStrictEqual(marks.map((m) => [m.mark, m.label]), [['VG', 'Vegano'], ['SG', 'Sem glúten']]);
});

test('dishes: renders headings, lines, badges, marks and the section links when asked', () => {
  const block = { type: 'dishes', variants: ['index'], rows: [row('To share', 'Hummus', 'Chickpeas.', '7.50', 'vegan, popular'), row('Bowls', 'Market bowl', '', '12.50')] };
  const html = renderBlock(block, { t });
  assert.match(html, /<nav class="dishes__index" aria-label="site.dishes.index"><a href="#to-share">To share<\/a><a href="#bowls">Bowls<\/a><\/nav>/);
  assert.match(html, /<section class="dishes__section" id="to-share">\s*<h3 class="dishes__heading">To share<\/h3>/);
  assert.match(html, /<span class="dishes__name">Hummus<\/span><abbr class="dishes__mark dishes__mark--vegan" title="Vegano">VG<\/abbr><span class="dishes__badge dishes__badge--popular">Mais pedido<\/span><\/span><span class="dishes__price">7.50<\/span><\/p>\s*<p class="dishes__description">Chickpeas.<\/p>/);
  assert.match(html, /<ul class="dishes__legend"/);
  assert.doesNotMatch(renderBlock({ ...block, variants: [] }, { t }), /dishes__index/);
});

test('dishes: nothing to show renders nothing; sections without a title get an id of their own', () => {
  assert.strictEqual(renderBlock({ type: 'dishes', variants: [], rows: [row('', '', '')] }, {}), '');
  const { sections } = dishSections([row('', 'Water', '', '1')], t);
  assert.strictEqual(sections[0].id, 'section-1');
  assert.doesNotMatch(renderBlock({ type: 'dishes', variants: [], rows: [row('', 'Water', '', '1')] }, {}), /dishes__(heading|legend|description)/);
});

test('dishes: a row with a link gets a button to order or book it', () => {
  const book = { kind: 'link', href: 'https://wa.me/1?text=x', text: 'Book' };
  const html = renderBlock({ type: 'dishes', variants: [], rows: [[...row('Hair', 'Haircut', '30 min', '18'), { kind: 'empty' }, book]] }, { t });
  assert.match(html, /<span class="dishes__price">18<\/span><a class="dishes__book" href="https:\/\/wa.me\/1\?text=x">Book<\/a><\/p>/);
});
