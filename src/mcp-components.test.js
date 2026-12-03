'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { componentForAgent, rowsFromAgent, textToParagraphs, paragraphsToText } = require('./mcp-components');

const HERO = { name: 'hero', form: 'row', fields: [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext' }, { name: 'link', kind: 'link' }] };
const TEASER = { name: 'teaser', form: 'keyed', fields: [{ name: 'image', kind: 'image' }, { name: 'title', kind: 'text' }, { name: 'text', kind: 'richtext' }, { name: 'link', kind: 'link' }] };
const CARDS = { name: 'cards', form: 'items', fields: [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext' }, { name: 'link', kind: 'link' }, { name: 'limit', kind: 'option' }] };
const rich = (html) => ({ kind: 'richtext', html });

test('text as the agent writes it: a line a paragraph, headings, bullets, bold and a link per line, and back', () => {
  const text = '## Booking\nPick a date.\n- Free cancellation\n**Pay later**\n[See trips](https://example.com/trips/)';
  const paragraphs = textToParagraphs(text);
  assert.deepStrictEqual(paragraphs, [
    { text: 'Booking', style: 'HEADING_2' },
    { text: 'Pick a date.' },
    { text: 'Free cancellation', bullet: true },
    { text: 'Pay later', bold: true },
    { text: 'See trips', href: 'https://example.com/trips/' },
  ]);
  assert.strictEqual(paragraphsToText(paragraphs), text);
  assert.deepStrictEqual(textToParagraphs('one\n\n  \ntwo'), [{ text: 'one' }, { text: 'two' }], 'blank lines are not paragraphs');
});

test('text as the agent writes it: bold, italic and links inside a line, and back', () => {
  const text = 'We open **Monday** to ***Friday***, see [our *hours*](https://example.com/h/).\n- [Menu](/menu/) and *more*\n5 * 3 stays as it is';
  const paragraphs = textToParagraphs(text);
  assert.deepStrictEqual(paragraphs, [
    {
      text: 'We open Monday to Friday, see our hours.',
      runs: [
        { text: 'We open ' },
        { text: 'Monday', bold: true },
        { text: ' to ' },
        { text: 'Friday', bold: true, italic: true },
        { text: ', see ' },
        { text: 'our ', href: 'https://example.com/h/' },
        { text: 'hours', italic: true, href: 'https://example.com/h/' },
        { text: '.' },
      ],
    },
    { text: 'Menu and more', bullet: true, runs: [{ text: 'Menu', href: '/menu/' }, { text: ' and ' }, { text: 'more', italic: true }] },
    { text: '5 * 3 stays as it is' },
  ]);
  assert.strictEqual(paragraphsToText(paragraphs), text);
});

test('a component as the agent reads it: its fields by name, its items as objects, its options', () => {
  const hero = { id: 'h1', type: 'hero', variants: ['dark'], rows: [[{ kind: 'image', src: 'https://x/img', alt: 'Dog' }, rich('<h2>Hi</h2><p>There</p>'), { kind: 'link', text: 'Go', href: 'https://x/' }]] };
  assert.deepStrictEqual(componentForAgent(hero, HERO), { id: 'h1', type: 'hero', variants: ['dark'], fields: { image: { image: 'https://x/img', alt: 'Dog' }, text: '## Hi\nThere', link: { text: 'Go', href: 'https://x/' } } });
  const cards = { id: 'c1', type: 'cards', variants: [], rows: [[{ kind: 'empty' }, rich('<p>A</p>')], ['limit', rich('<p>3</p>')].map((c) => (typeof c === 'string' ? rich(`<p>${c}</p>`) : c))] };
  assert.deepStrictEqual(componentForAgent(cards, CARDS), { id: 'c1', type: 'cards', variants: [], items: [{ text: 'A' }], options: { limit: '3' } });
  assert.deepStrictEqual(componentForAgent({ id: 't1', type: 'text', html: '<h1>Title</h1><p>Body</p>' }, null), { id: 't1', type: 'text', text: '# Title\nBody' }, 'text between components, changed with update_text');
  assert.deepStrictEqual(componentForAgent({ id: 'x', type: 'unknown', variants: [], rows: [] }, null), { id: 'x', type: 'unknown', variants: [] });
});

test('rows written from what the agent sends, over what the component had: fields not given keep their value', () => {
  const teaser = { id: 't', type: 'teaser', variants: [], rows: [[rich('<p>title</p>'), rich('<p>Old</p>')], [rich('<p>text</p>'), rich('<p>Keep me</p>')]] };
  const rows = rowsFromAgent({ fields: { title: 'New title', link: { text: 'Read', href: 'https://x/a/' } } }, TEASER, teaser);
  assert.deepStrictEqual(rows, [['title', [{ text: 'New title' }]], ['text', [{ text: 'Keep me' }]], ['link', { text: 'Read', href: 'https://x/a/' }]]);
  const fresh = rowsFromAgent({ fields: { text: 'Hello', image: { asset: 'photos/dog.jpg' } } }, HERO, null, { assetOf: (p) => (p === 'photos/dog.jpg' ? { name: 'dog.jpg', fileId: 'F1' } : null) });
  assert.deepStrictEqual(fresh, [[{ text: 'dog.jpg', href: 'cms-ref:F1' }, [{ text: 'Hello' }], []]]);
  const items = rowsFromAgent({ items: [{ text: 'One' }, { text: 'Two', link: { text: 'Go', href: 'https://x/' } }], options: { limit: '2' } }, CARDS, null);
  assert.deepStrictEqual(items, [[[], [{ text: 'One' }], []], [[], [{ text: 'Two' }], { text: 'Go', href: 'https://x/' }], ['limit', '2']]);
});

test('what the agent sends that cannot be written is refused with the field named', () => {
  assert.throws(() => rowsFromAgent({ fields: { nope: 'x' } }, HERO, null), { code: 'unknown_field', field: 'nope' });
  assert.throws(() => rowsFromAgent({ fields: { image: { asset: 'missing.jpg' } } }, HERO, null, { assetOf: () => null }), { code: 'unknown_asset', field: 'image' });
  assert.throws(() => rowsFromAgent({ fields: { link: 42 } }, HERO, null), { code: 'invalid_value', field: 'link' });
  assert.throws(() => rowsFromAgent({ options: { colour: 'red' } }, CARDS, null), { code: 'unknown_field', field: 'colour' });
});

const NAV = { name: 'nav', form: 'keyed', fields: [{ name: 'root', kind: 'link' }, { name: 'items', kind: 'list' }, { name: 'order', kind: 'option' }] };

test('a list field (a menu\'s items) read and written as a list of links', () => {
  const nav = { id: 'n', type: 'nav', variants: [], rows: [[rich('<p>items</p>'), rich('<ul><li><a href="/en/a/">A</a></li><li>Plain</li></ul>')]] };
  assert.deepStrictEqual(componentForAgent(nav, NAV).fields, { items: [{ text: 'A', href: '/en/a/' }, 'Plain'] });
  const rows = rowsFromAgent({ fields: { items: [{ text: 'Features', href: '/en/features/' }, 'Plain'] } }, NAV, nav);
  assert.deepStrictEqual(rows, [['items', [{ text: 'Features', href: '/en/features/', bullet: true }, { text: 'Plain', bullet: true }]]]);
});
