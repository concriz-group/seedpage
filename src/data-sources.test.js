'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { collectionFromRows, collectionFromJson, sourcesOf, applySources } = require('./data-sources');

const PRODUCTS = collectionFromRows([
  ['Title', 'Text', 'Image', 'Link', 'Date'],
  ['Alps', 'Seven days <hut> to hut', 'alps.jpg', '/trips/alps/', '2026-05-01'],
  ['Coast', 'Cycling & camping', 'https://cdn.example/coast.jpg', 'https://example.com/coast', '2026-07-01'],
  ['Desert', 'Nights under the stars', '', '', '2026-03-01'],
  ['', '', '', '', ''],
]);
const ASSETS = { alps: { fileId: 'ALPS_FILE_ID_123', path: '/assets/alps.jpg' } };
const text = (t) => ({ kind: 'richtext', text: t, html: `<p>${t}</p>` });
const block = (type, rows) => ({ type, variants: [], rows });
const page = (...blocks) => ({ regions: [{ name: 'main', blocks }], warnings: [] });

test('collectionFromRows: the first row names the columns; empty rows go', () => {
  assert.deepStrictEqual(PRODUCTS.columns, ['title', 'text', 'image', 'link', 'date']);
  assert.strictEqual(PRODUCTS.items.length, 3);
  assert.deepStrictEqual(PRODUCTS.items[0].title, 'Alps');
});

test('collectionFromJson: an array or { items }, with the columns of every item; anything else is invalid', () => {
  assert.deepStrictEqual(collectionFromJson('[{"name":"Ana","role":"Guide"},{"name":"Ben","city":"Oslo"}]').columns, ['name', 'role', 'city']);
  assert.strictEqual(collectionFromJson('{"items":[{"a":1}]}').items[0].a, '1');
  assert.strictEqual(collectionFromJson('{"a":1}'), null);
  assert.strictEqual(collectionFromJson('not json'), null);
});

test('sourcesOf: the collections a page names, nested blocks included', () => {
  const tree = page(block('cards', [[text('source'), text('Products')]]), { type: 'fragment', resolved: { blocks: [block('table', [[text('source'), text('team')]])] } });
  assert.deepStrictEqual(sourcesOf(tree), ['products', 'team']);
});

test('applySources: cards get image, title and text, and link from each item', () => {
  const tree = page(block('cards', [[text('source'), text('products')], [text('limit'), text('2')]]));
  const out = applySources(tree, { collections: { products: PRODUCTS }, assets: ASSETS });
  const [first, second] = out.regions[0].blocks[0].rows;
  assert.deepStrictEqual(first[0], { kind: 'image', src: 'cms-ref:ALPS_FILE_ID_123', alt: 'Alps' });
  assert.deepStrictEqual(first[1], { kind: 'richtext', text: 'Alps Seven days <hut> to hut', html: '<p><strong>Alps</strong></p><p>Seven days &lt;hut&gt; to hut</p>' });
  assert.deepStrictEqual(first[2], { kind: 'link', href: '/trips/alps/', text: 'site.cards.more' }, 'the site wording, from the translator');
  assert.deepStrictEqual(second[0], { kind: 'image', src: 'https://cdn.example/coast.jpg', alt: 'Coast' });
  assert.strictEqual(out.regions[0].blocks[0].rows.length, 2, 'limit');
  assert.deepStrictEqual(out.warnings, []);
});

test('applySources: sort by a column, descending with a minus; a table shows every column', () => {
  const tree = page(block('table', [[text('source'), text('products')], [text('sort'), text('-date')]]));
  const rows = applySources(tree, { collections: { products: PRODUCTS }, assets: {} }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows[0].map((c) => c.text), ['Title', 'Text', 'Image', 'Link', 'Date'], 'the header as written');
  assert.deepStrictEqual(rows.slice(1).map((r) => r[0].text), ['Coast', 'Alps', 'Desert']);
  assert.strictEqual(rows[1][1].html, '<p>Cycling &amp; camping</p>');
});

test('applySources: an unknown or invalid source warns and leaves the block as written', () => {
  const tree = page(block('cards', [[text('source'), text('nope')], [text('Card'), text('x')]]), block('table', [[text('source'), text('broken')]]));
  const out = applySources(tree, { collections: { broken: null }, assets: {} });
  assert.deepStrictEqual(out.warnings, [{ code: 'unknown_data_source', source: 'nope' }, { code: 'invalid_data_source', source: 'broken' }]);
  assert.deepStrictEqual(out.regions[0].blocks[0].rows.map((r) => r[0].text), ['Card']);
});

test('applySources: name and description stand in for title and text; Drive links and plain names; an unusable limit shows all', () => {
  const team = collectionFromJson(JSON.stringify([
    { name: 'Ana', description: 'Guide', image: 'https://drive.google.com/file/d/PHOTO_ID_1234567/view', age: 31 },
    { name: 'Ben', image: 'not-an-asset-or-url' },
  ]));
  assert.strictEqual(team.items[0].age, '31');
  const tree = page(block('cards', [[text('source'), text('team')], [text('limit'), text('lots')], [text('sort'), text('name')]]));
  const rows = applySources(tree, { collections: { team }, assets: {} }).regions[0].blocks[0].rows;
  assert.strictEqual(rows.length, 2);
  assert.deepStrictEqual(rows[0][0], { kind: 'image', src: 'https://drive.google.com/file/d/PHOTO_ID_1234567/view', alt: 'Ana' });
  assert.strictEqual(rows[0][1].html, '<p><strong>Ana</strong></p><p>Guide</p>');
  assert.deepStrictEqual([rows[1][0], rows[1][2]], [{ kind: 'empty' }, { kind: 'empty' }]);
  const nested = collectionFromJson('[{"tags":["a","b"]}]');
  assert.strictEqual(nested.items[0].tags, '["a","b"]');
  assert.strictEqual(collectionFromJson('[1, 2]'), null);
});

test('applySources: an asset in a subfolder is found by its path or by its file name alone', () => {
  const assets = { 'magazine/ski-touring': { fileId: 'SKI_FILE_ID_1234', path: '/assets/magazine/ski-touring.jpg' } };
  const trips = collectionFromRows([['title', 'image'], ['A', 'magazine/ski-touring.jpg'], ['B', 'ski-touring.jpg'], ['C', 'Ski Touring']]);
  const rows = applySources(page(block('cards', [[text('source'), text('trips')]])), { collections: { trips }, assets }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows.map((r) => r[0].src), Array(3).fill('cms-ref:SKI_FILE_ID_1234'));
});

test('applySources: the card button says the item action, or the site wording', () => {
  const trips = collectionFromRows([['title', 'link', 'action'], ['Alps', '/alps/', 'See the trip'], ['Coast', '/coast/', '']]);
  const t = (key) => ({ 'site.cards.more': 'Learn more' })[key] || key;
  const rows = applySources(page(block('cards', [[text('source'), text('trips')]])), { collections: { trips }, assets: {}, t }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows.map((r) => r[2].text), ['See the trip', 'Learn more']);
});

test('applySources: a table shows the chosen columns, in order, with links and images as such', () => {
  const trips = collectionFromRows([['Title', 'Image', 'Link', 'Days'], ['Alps', 'https://cdn.example/a.jpg', '/alps/', '7']]);
  const tree = page(block('table', [[text('source'), text('trips')], [text('columns'), text('Title, link, image, missing')]]));
  const [head, row] = applySources(tree, { collections: { trips }, assets: {} }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(head.map((c) => c.text), ['Title', 'Link', 'Image']);
  assert.deepStrictEqual(row[0].text, 'Alps');
  assert.deepStrictEqual(row[1], { kind: 'richtext', text: 'Alps', html: '<p><a href="/alps/">Alps</a></p>' });
  assert.deepStrictEqual(row[2], { kind: 'image', src: 'https://cdn.example/a.jpg', alt: 'Alps' });
  const labelled = page(block('table', [[text('source'), text('trips')], [text('columns'), text('title, days')], [text('labels'), text('Viagem , Dias')]]));
  assert.deepStrictEqual(applySources(labelled, { collections: { trips }, assets: {} }).regions[0].blocks[0].rows[0].map((c) => c.text), ['Viagem', 'Dias'], 'labels name the headings');
  const short = page(block('table', [[text('source'), text('trips')], [text('columns'), text('title, days')], [text('labels'), text('Viagem')]]));
  assert.deepStrictEqual(applySources(short, { collections: { trips }, assets: {} }).regions[0].blocks[0].rows[0].map((c) => c.text), ['Viagem', 'Days'], 'missing labels keep the column name');
});

test('applySources: a filter row keeps the items whose column has that value, ignoring case and spaces', () => {
  const menu = collectionFromRows([['Dish', 'Category', 'Price'], ['Soup', 'Starters', '8'], ['Steak', 'Mains', '24'], ['Salad', ' starters ', '9']]);
  const tree = page(block('table', [[text('source'), text('menu')], [text('filter'), text('category = Starters')]]));
  const rows = applySources(tree, { collections: { menu }, assets: {} }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows.slice(1).map((r) => r[0].text), ['Soup', 'Salad']);
  const bad = applySources(page(block('table', [[text('source'), text('menu')], [text('filter'), text('no equals sign')]])), { collections: { menu }, assets: {} });
  assert.strictEqual(bad.regions[0].blocks[0].rows.length, 4, 'a filter without "=" keeps every item');
});

test('applySources (products): image, name, price, description, a buy link only to a web page, and a WhatsApp chat about the item', () => {
  const shop = collectionFromRows([
    ['Name', 'Price', 'Description', 'Image', 'Link'],
    ['Stoneware mug', '€ 24', 'Hand-thrown.', 'alps.jpg', 'https://pay.example/mug'],
    ['Bowl', '€ 30', '', '', 'javascript:alert(1)'],
  ]);
  const t = (key, params) => ({ 'site.products.buy': 'Buy', 'site.products.whatsapp': 'Order on WhatsApp', 'site.products.message': `I'd like: ${params?.name}` })[key] || key;
  const out = applySources(page(block('products', [[text('source'), text('shop')], [text('whatsapp'), text('+55 (11) 99999-0000')]])), { collections: { shop }, assets: ASSETS, t });
  const [mug, bowl] = out.regions[0].blocks[0].rows;
  assert.deepStrictEqual(mug.slice(1, 4).map((c) => c.text), ['Stoneware mug', '€ 24', 'Hand-thrown.']);
  assert.strictEqual(mug[0].kind, 'image');
  assert.deepStrictEqual(mug[4], { kind: 'link', href: 'https://pay.example/mug', text: 'Buy' });
  assert.deepStrictEqual(mug[5], { kind: 'link', href: `https://wa.me/5511999990000?text=${encodeURIComponent("I'd like: Stoneware mug")}`, text: 'Order on WhatsApp' });
  assert.deepStrictEqual([bowl[3].kind, bowl[4].kind], ['empty', 'empty'], 'no description; a script is never a link');
  const none = applySources(page(block('products', [[text('source'), text('shop')]])), { collections: { shop }, assets: ASSETS, t });
  assert.strictEqual(none.regions[0].blocks[0].rows[0][5].kind, 'empty', 'no number, no chat');
});

test('applySources (dishes): section, name, description, price and tags, filtered by menu', () => {
  const menu = collectionFromJson(JSON.stringify([
    { Menu: 'lunch', Section: 'Bowls', Name: 'Market bowl', Description: 'Grains.', Price: '12.50', Tags: 'vegan' },
    { Menu: 'drinks', Section: 'Juices', Name: 'Orange', Price: '4' },
  ]));
  const tree = page(block('dishes', [[text('source'), text('menu')], [text('filter'), text('menu = lunch')]]));
  const rows = applySources(tree, { collections: { menu }, assets: {} }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows.map((r) => r.map((c) => c.text || '')), [['Bowls', 'Market bowl', 'Grains.', '12.50', 'vegan', '']]);
  assert.deepStrictEqual(sourcesOf(tree), ['menu']);
});

test('applySources (schedule): day, time, name, detail, tag and a booking link only to a web page', () => {
  const classes = collectionFromJson(JSON.stringify([
    { Day: 'Monday', Time: '07:30', Name: 'Yoga', Detail: 'With Ana', Tag: 'All levels', Link: 'https://wa.me/1?text=x' },
    { Day: 'Tuesday', Time: '18:00', Name: 'Pilates', Link: 'javascript:alert(1)', Action: 'Reserve' },
  ]));
  const tree = page(block('schedule', [[text('source'), text('classes')]]));
  const rows = applySources(tree, { collections: { classes }, assets: {}, t: (k) => (k === 'site.schedule.book' ? 'Book' : k) }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows[0].map((c) => c.text || ''), ['Monday', '07:30', 'Yoga', 'With Ana', 'All levels', 'Book']);
  assert.strictEqual(rows[0][5].href, 'https://wa.me/1?text=x');
  assert.strictEqual(rows[1][5].kind, 'empty');
});

test('applySources (dishes): a booking link only to a web page, labelled by the item or the site wording', () => {
  const services = collectionFromJson(JSON.stringify([
    { Section: 'Hair', Name: 'Haircut', Price: '18', Link: 'https://wa.me/1?text=x' },
    { Section: 'Hair', Name: 'Kids cut', Price: '12', Link: 'https://wa.me/1?text=y', Action: 'Reserve' },
    { Section: 'Beard', Name: 'Trim', Price: '9', Link: 'javascript:alert(1)' },
  ]));
  const tree = page(block('dishes', [[text('source'), text('services')]]));
  const rows = applySources(tree, { collections: { services }, assets: {}, t: (k) => (k === 'site.dishes.book' ? 'Book' : k) }).regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows.map((r) => [r[5].kind, r[5].text || '']), [['link', 'Book'], ['link', 'Reserve'], ['empty', '']]);
});
