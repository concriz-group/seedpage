'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { exampleDoc, IMAGE_URI } = require('./example-doc');
const { parseDocBlocks } = require('./doc-blocks');

const parse = (blocks) => parseDocBlocks(exampleDoc({ documentId: 'D', title: 'Example', blocks })).blocks;

test('exampleDoc: the first row names the component and its variants', () => {
  const [block] = parse([{ name: 'teaser', variants: ['hero', 'wide'], rows: [['title', 'Climbing']] }]);
  assert.deepStrictEqual([block.type, block.variants], ['teaser', ['hero', 'wide']]);
  assert.deepStrictEqual(block.rows.map((r) => r.map((c) => c.text)), [['title', 'Climbing']]);
});

test('exampleDoc: images, links and lists are read back as the parser sees them in Docs', () => {
  const [block] = parse([
    {
      name: 'cards',
      rows: [[{ image: 'A mountain' }, { link: 'Read more', href: 'https://example.com/a' }, { list: ['One', 'Two'] }]],
    },
  ]);
  const [image, link, list] = block.rows[0];
  assert.deepStrictEqual([image.kind, image.alt, image.src], ['image', 'A mountain', IMAGE_URI]);
  assert.deepStrictEqual([link.kind, link.text, link.href], ['link', 'Read more', 'https://example.com/a']);
  assert.strictEqual(list.html, '<ul><li>One</li><li>Two</li></ul>');
});

test('exampleDoc: rows are padded like a real Docs table, and headings separate blocks', () => {
  const doc = exampleDoc({ documentId: 'D', title: 'T', blocks: [{ heading: 'Wide', name: 'title', rows: [['A', 'B']] }] });
  const table = doc.body.content.find((item) => item.table).table;
  assert.deepStrictEqual(table.tableRows.map((r) => r.tableCells.length), [2, 2]);
  assert.strictEqual(doc.body.content[1].paragraph.paragraphStyle.namedStyleType, 'HEADING_2');
  const [heading, block] = parse([{ heading: 'Wide', name: 'title', rows: [['A']] }]);
  assert.deepStrictEqual([heading.type, block.type], ['text', 'title']);
});

test('exampleDoc: two calls share no image state', () => {
  const blocks = [{ name: 'image', rows: [[{ image: 'x' }]] }];
  assert.deepStrictEqual(exampleDoc({ documentId: 'A', title: 'A', blocks }), exampleDoc({ documentId: 'A', title: 'A', blocks }));
});

test('exampleDoc: a titled cell has a bold first line, and list items may be links', () => {
  const [block] = parse([{ name: 'cards', rows: [[{ title: 'Alps', text: 'Snow and rock.' }, { list: [{ link: 'Home', href: 'https://example.com/' }, 'Plain'] }]] }]);
  const [titled, list] = block.rows[0];
  assert.strictEqual(titled.html, '<p><strong>Alps</strong></p><p>Snow and rock.</p>');
  assert.strictEqual(list.html, '<ul><li><a href="https://example.com/">Home</a></li><li>Plain</li></ul>');
});

test('exampleDoc: a cell title with a level becomes a heading the parser reads as one', () => {
  const doc = exampleDoc({ documentId: 'D', title: 'x', blocks: [{ name: 'hero', rows: [[{ title: 'Big', level: 1, text: 'Sub' }]] }] });
  const cell = doc.body.content.find((c) => c.table).table.tableRows[1].tableCells[0];
  assert.deepStrictEqual(cell.content.map((p) => p.paragraph.paragraphStyle.namedStyleType), ['HEADING_1', 'NORMAL_TEXT']);
});

test('exampleDoc: a component with an id is named as the author interface names it, so it keeps its id when read', () => {
  const doc = exampleDoc({ documentId: 'd', title: 't', blocks: [{ name: 'title', id: 'a1b2', rows: [['Hello']] }, { name: 'quote', rows: [['x']] }] });
  const blocks = parseDocBlocks(doc).blocks.filter((b) => b.type !== 'text');
  assert.deepStrictEqual(blocks.map((b) => b.id), ['a1b2', null]);
});

test('exampleDoc: a cell as the author interface writes it (paragraphs with a heading, a bullet, bold, a link; a link; an image by address) reads back the same', () => {
  const { cellValue } = require('./author-write');
  const rows = [[[{ text: 'Title', style: 'HEADING_2' }, { text: 'Bold', bold: true }, { text: 'Item', bullet: true }, { text: 'Go', href: 'https://example.com/' }], { text: 'Site', href: 'cms-ref:content%2Fpages%2Fabout.json' }, { image: 'cms-ref:content%2Fassets%2Fa.png' }]];
  const [block] = parse([{ name: 'teaser', rows }]);
  assert.deepStrictEqual(block.rows[0].map(cellValue), [[{ text: 'Title', style: 'HEADING_2' }, { text: 'Bold', bold: true }, { text: 'Item', bullet: true }, { text: 'Go', href: 'https://example.com/' }], { text: 'Site', href: 'cms-ref:content%2Fpages%2Fabout.json' }, { image: 'cms-ref:content%2Fassets%2Fa.png' }]);
});

test('exampleDoc: a run of text named by its first paragraph keeps that id; each block says where it is', () => {
  const doc = exampleDoc({ documentId: 'd', title: 't', blocks: [{ h2: 'About', id: 't1' }, { p: 'Hello' }, { name: 'quote', id: 'q1', rows: [['x']] }, { p: 'Bye' }] });
  const blocks = parseDocBlocks(doc).blocks;
  assert.deepStrictEqual(blocks.map((b) => [b.type, b.id]), [['text', 't1'], ['quote', 'q1'], ['text', null]]);
  assert.strictEqual(doc.places.length, 4);
  assert.ok(doc.places.every((p, i) => p.start < p.end && (i === 0 || p.start >= doc.places[i - 1].end)));
  assert.strictEqual(blocks[1].start, doc.places[2].start);
});

test('exampleDoc: a bulleted list in the running text, its items text or links', () => {
  const [block] = parse([{ p: 'Where:' }, { ul: ['On this computer', [{ link: 'On GitHub', href: 'https://github.com/' }, ', with a commit per change']] }]);
  assert.strictEqual(block.type, 'text');
  assert.match(block.html, /<p>Where:<\/p>\s*<ul>\s*<li>On this computer<\/li>\s*<li><a href="https:\/\/github\.com\/">On GitHub<\/a>, with a commit per change<\/li>\s*<\/ul>/);
});

test('exampleDoc: a paragraph\'s styled parts, as the author interface writes them, read back the same', () => {
  const { cellValue } = require('./author-write');
  const styled = [{ text: 'We open Monday, see hours', runs: [{ text: 'We open ' }, { text: 'Monday', bold: true, italic: true }, { text: ', see ' }, { text: 'hours', href: 'cms-ref:content%2Fpages%2Fabout.json' }] }, { text: 'Plain' }];
  const [block] = parse([{ name: 'teaser', rows: [[styled]] }]);
  assert.strictEqual(block.rows[0][0].html, '<p>We open <em><strong>Monday</strong></em>, see <a href="cms-ref:content%2Fpages%2Fabout.json">hours</a></p><p>Plain</p>');
  assert.deepStrictEqual(cellValue(block.rows[0][0]), styled);
  // running text: a paragraph of runs with italic
  const [text] = parse([{ p: [{ text: 'Very ', italic: true }, { text: 'good', bold: true }] }]);
  assert.strictEqual(text.html, '<p><em>Very </em><strong>good</strong></p>');
});
