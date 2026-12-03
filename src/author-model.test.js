'use strict';

const test = require('node:test');
const assert = require('node:assert');
const m = require('../author/model');

const BPS = [{ name: 'base', px: 0 }, { name: 'sm', px: 576 }, { name: 'md', px: 768 }, { name: 'lg', px: 992 }];

test('spanFor: the width dragged, rounded to the grid\'s columns, from 1 to 12', () => {
  assert.strictEqual(m.spanFor(600, 1200), 6);
  assert.strictEqual(m.spanFor(640, 1200), 6);
  assert.strictEqual(m.spanFor(10, 1200), 1);
  assert.strictEqual(m.spanFor(5000, 1200), 12);
});

test('breakpointFor and devices: the breakpoint of an emulated width; phone, tablet and desktop', () => {
  assert.strictEqual(m.breakpointFor(375, BPS).name, 'base');
  assert.strictEqual(m.breakpointFor(768, BPS).name, 'md');
  assert.strictEqual(m.breakpointFor(1400, BPS).name, 'lg');
  assert.deepStrictEqual(m.devices(BPS), [{ name: 'phone', width: 375 }, { name: 'tablet', width: 768 }, { name: 'desktop', width: null }], 'the desktop is the window\'s own width');
  assert.deepStrictEqual(m.devices([]).map((d) => d.width), [375, 768, null]);
});

test('spanAt, withSpan and toggledHidden: a component\'s layout read and changed at a breakpoint', () => {
  const layout = { spans: { md: 6 }, hidden: [] };
  assert.strictEqual(m.spanAt(layout, 'base', BPS), 12);
  assert.strictEqual(m.spanAt(layout, 'lg', BPS), 6);
  assert.strictEqual(m.spanAt(undefined, 'lg', BPS), 12);
  assert.deepStrictEqual(m.withSpan(layout, 'lg', 4), { spans: { md: 6, lg: 4 }, hidden: [] });
  assert.deepStrictEqual(m.withSpan(undefined, 'md', 8), { spans: { md: 8 }, hidden: [] });
  assert.deepStrictEqual(m.toggledHidden(layout, 'base'), { spans: { md: 6 }, hidden: ['base'] });
  assert.deepStrictEqual(m.toggledHidden({ spans: {}, hidden: ['base', 'md'] }, 'base'), { spans: {}, hidden: ['md'] });
  assert.deepStrictEqual(m.toggledHidden(undefined, 'sm'), { spans: {}, hidden: ['sm'] });
});

test('dropIndex: above the middle of a child goes before it', () => {
  const rects = [{ top: 0, height: 100 }, { top: 100, height: 100 }];
  assert.strictEqual(m.dropIndex(10, rects), 0);
  assert.strictEqual(m.dropIndex(140, rects), 1);
  assert.strictEqual(m.dropIndex(190, rects), 2);
  assert.strictEqual(m.dropIndex(5, []), 0);
});

test('cellToValue and valueToCell: cells edited line by line keep each line\'s style; links and images', () => {
  const text = m.cellToValue({ kind: 'richtext', html: '<h2>A &amp; B</h2><ul><li><a href="/x/">X</a></li></ul><p><strong>Bold</strong></p>' });
  assert.deepStrictEqual(text, { kind: 'text', paragraphs: [{ text: 'A & B', style: 'HEADING_2' }, { text: 'X', bullet: true, href: '/x/' }, { text: 'Bold', bold: true }] });
  assert.strictEqual(m.textOf(text), 'A & B\nX\nBold');
  assert.deepStrictEqual(m.valueToCell(text, ['A and B', 'X', 'Bold', 'New']), [{ text: 'A and B', style: 'HEADING_2' }, { text: 'X', bullet: true, href: '/x/' }, { text: 'Bold', bold: true }, { text: 'New' }]);
  assert.deepStrictEqual(m.valueToCell(text), text.paragraphs);
  assert.deepStrictEqual(m.cellToValue({ kind: 'link', text: 'Go', href: '/g/' }), { kind: 'link', text: 'Go', href: '/g/' });
  assert.deepStrictEqual(m.valueToCell({ kind: 'link', text: 'Go', href: '/g/' }), { text: 'Go', href: '/g/' });
  assert.deepStrictEqual(m.cellToValue({ kind: 'image', src: 's', alt: '' }), { kind: 'image', src: 's', alt: '' });
  assert.strictEqual(m.valueToCell({ kind: 'image' }), null);
  assert.deepStrictEqual(m.cellToValue({ kind: 'empty' }), { kind: 'text', paragraphs: [] });
  assert.deepStrictEqual(m.cellToValue(null), { kind: 'text', paragraphs: [] });
  assert.deepStrictEqual(m.cellToValue({ kind: 'link' }), { kind: 'link', text: '', href: '' });
  assert.deepStrictEqual(m.formOf({ rows: [[{ kind: 'empty' }]] }), [[{ kind: 'text', paragraphs: [] }]]);
  assert.deepStrictEqual(m.formOf({}), []);
});

const txt = (s) => ({ kind: 'richtext', html: `<p>${s}</p>`, text: s });
const img = { kind: 'image', src: 'S', alt: 'A' };
const lnk = { kind: 'link', text: 'Go', href: '/g/' };

test('contentOf and rowsOf: one row of fields (title) has no rows to add', () => {
  const entry = { form: 'row', fields: [{ name: 'title', kind: 'text' }] };
  const content = m.contentOf({ rows: [[txt('Recent articles')]] }, entry);
  assert.strictEqual(m.textOf(content.values.title), 'Recent articles');
  assert.deepStrictEqual(content.items, []);
  content.values.title = m.cellToValue(txt('Latest'));
  assert.deepStrictEqual(m.rowsOf(content, entry), [[[{ text: 'Latest' }]]]);
  assert.deepStrictEqual(m.rowsOf(m.contentOf({ rows: [] }, entry), entry), [[[]]], 'an empty title is one empty cell');
});

test('contentOf and rowsOf: a list\'s pages chosen by hand are its rows of one link, in their order, after its settings', () => {
  const entry = { form: 'row', picks: true, fields: [{ name: 'folder', kind: 'text' }, { name: 'sort', kind: 'option', choices: ['date'] }] };
  const a = { kind: 'link', text: 'Jazz', href: 'https://docs.google.com/document/d/JAZZ/edit' };
  const content = m.contentOf({ rows: [[a], [txt('sort'), txt('date')], [lnk]] }, entry);
  assert.deepStrictEqual(content.picked.map((p) => p.text), ['Jazz', 'Go']);
  assert.ok(m.isEmpty(content.values.folder), 'a link first is no folder');
  assert.strictEqual(content.options.sort, 'date');
  content.picked.reverse();
  const rows = m.rowsOf(content, entry);
  assert.deepStrictEqual(rows.slice(1), [['sort', 'date'], [m.valueToCell(m.cellToValue(lnk))], [m.valueToCell(m.cellToValue(a))]]);
});

test('contentOf and rowsOf: a field per row keeps every row where it was; new fields go last; options are their own', () => {
  const entry = { form: 'keyed', fields: [{ name: 'image', kind: 'image' }, { name: 'title', kind: 'text' }, { name: 'text', kind: 'richtext' }, { name: 'depth', kind: 'option' }] };
  const content = m.contentOf({ rows: [[txt('image'), img], [txt('title'), txt('Surf')], [txt('Notes'), txt('kept')]] }, entry);
  assert.deepStrictEqual(Object.keys(content.values), ['image', 'title']);
  content.values.title = m.cellToValue(txt('Surfing'));
  content.values.text = m.cellToValue(txt('Waves'));
  content.options.depth = '2';
  assert.deepStrictEqual(m.rowsOf(content, entry), [['image', null], ['title', [{ text: 'Surfing' }]], [[{ text: 'Notes' }], [{ text: 'kept' }]], ['text', [{ text: 'Waves' }]], ['depth', '2']], 'the image row stays first; an unknown row is kept');
});

test('contentOf and rowsOf: a keyed component\'s lone link or image without its key is that field, written back as it was', () => {
  const entry = { form: 'keyed', fields: [{ name: 'image', kind: 'image' }, { name: 'title', kind: 'text' }, { name: 'link', kind: 'link' }] };
  const content = m.contentOf({ rows: [[lnk]] }, entry);
  assert.deepStrictEqual(content.values.link, { kind: 'link', text: 'Go', href: '/g/' });
  assert.deepStrictEqual(m.rowsOf(content, entry), [[{ text: 'Go', href: '/g/' }]], 'unchanged: still a lone link');
  content.values.link = { kind: 'link', text: 'Read', href: '/r/' };
  content.values.title = m.cellToValue(txt('Surf'));
  assert.deepStrictEqual(m.rowsOf(content, entry), [[{ text: 'Read', href: '/r/' }], ['title', [{ text: 'Surf' }]]]);
  content.values.link = { kind: 'link', text: '', href: '' };
  assert.deepStrictEqual(m.rowsOf(content, entry), [['title', [{ text: 'Surf' }]]], 'emptied: the row goes');
  const both = m.contentOf({ rows: [[lnk], [txt('link'), { kind: 'link', text: 'K', href: '/k/' }], [img]] }, entry);
  assert.deepStrictEqual([both.values.link.href, both.order.length, both.values.image.kind], ['/k/', 3, 'image'], 'a keyed one wins; the lone one is kept as it is');
  assert.deepStrictEqual(m.contentOf({ rows: [[lnk, lnk]] }, entry).values, {}, 'a row of several cells is not one field');
  const wide = m.contentOf({ rows: [[img, { kind: 'empty' }], [lnk, null]] }, entry);
  assert.deepStrictEqual([wide.values.image.kind, wide.values.link.href], ['image', '/g/'], 'the empty cells after it in a wider table do not count');
  assert.deepStrictEqual(m.rowsOf(wide, entry).map((r) => r.length), [1, 1], 'written back alone, the table fills its other cells');
  assert.deepStrictEqual(m.contentOf({ rows: [[lnk]] }, { form: 'items', fields: [{ name: 'link', kind: 'link' }] }).items.length, 1, 'only for keyed components');
});

test('contentOf and rowsOf: repeated items with their options, reordered', () => {
  const entry = { form: 'items', fields: [{ name: 'question', kind: 'text' }, { name: 'answer', kind: 'richtext' }, { name: 'limit', kind: 'option' }] };
  const content = m.contentOf({ rows: [[txt('Q1'), txt('A1')], [txt('limit'), txt('3')], [txt('Q2'), txt('A2')]] }, entry);
  assert.strictEqual(content.items.length, 2);
  assert.strictEqual(content.options.limit, '3');
  content.items.reverse();
  content.items.push([m.cellToValue(null), m.cellToValue(null)]);
  assert.deepStrictEqual(m.rowsOf(content, entry), [[[{ text: 'Q2' }], [{ text: 'A2' }]], [[{ text: 'Q1' }], [{ text: 'A1' }]], [[], []], ['limit', '3']]);
});

test('rowsOf: an image left in its cell stays as it is; one that ends up in another cell is written there from its address', () => {
  const entry = { form: 'items', fields: [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext' }] };
  const content = m.contentOf({ rows: [[img, txt('A')], [{ kind: 'image', src: 'T', alt: '' }, txt('B')]] }, entry);
  assert.deepStrictEqual(m.rowsOf(content, entry), [[null, [{ text: 'A' }]], [null, [{ text: 'B' }]]]);
  content.items.reverse();
  assert.deepStrictEqual(m.rowsOf(content, entry), [[{ image: 'T' }, [{ text: 'B' }]], [{ image: 'S' }, [{ text: 'A' }]]]);
  content.items.pop();
  assert.deepStrictEqual(m.rowsOf(content, entry), [[{ image: 'T' }, [{ text: 'B' }]]], 'an item taken out moves the ones after it');
});

test('contentOf and rowsOf: repeated cells of one row (buttons); a template component\'s fields and items', () => {
  const buttons = { form: 'cells', fields: [{ name: 'link', kind: 'link' }] };
  const content = m.contentOf({ rows: [[lnk, lnk]] }, buttons);
  assert.strictEqual(content.items.length, 2);
  content.items.pop();
  assert.deepStrictEqual(m.rowsOf(content, buttons), [[{ text: 'Go', href: '/g/' }]]);
  const departures = { form: 'keyed', fields: [{ name: 'title', kind: 'text' }], items: [{ name: 'date', kind: 'text' }, { name: 'trip', kind: 'text' }] };
  const both = m.contentOf({ rows: [[txt('title'), txt('Next')], [txt('May'), txt('Alps')]] }, departures);
  assert.deepStrictEqual([Object.keys(both.values), both.items.length], [['title'], 1]);
  assert.deepStrictEqual(m.rowsOf(both, departures), [['title', [{ text: 'Next' }]], [[{ text: 'May' }], [{ text: 'Alps' }]]]);
});

const S = () => [
  { id: 'header', type: 'fragment', parent: null, fragment: 'header' },
  { id: 'body', type: 'container', parent: null, editable: false },
  { id: 'main', type: 'container', parent: 'body', editable: true },
  { id: 'aside', type: 'container', parent: 'body', editable: true },
  { id: 'footer', type: 'fragment', parent: null, fragment: 'footer' },
];
const order = (nodes, parent) => nodes.filter((n) => n.parent === parent).map((n) => n.id);

test('template structure: a piece dropped into a container or the page lands at its place, named by SeedPage', () => {
  const id = m.newNodeId(S(), 'container');
  assert.strictEqual(id, 'container-1');
  assert.strictEqual(m.newNodeId([...S(), { id: 'breadcrumb-1', type: 'breadcrumb' }], 'breadcrumb'), 'breadcrumb-2');
  const added = m.insertNode(S(), { id, type: 'container', editable: true }, 'body', 1);
  assert.deepStrictEqual(order(added, 'body'), ['main', 'container-1', 'aside']);
  assert.deepStrictEqual(added.find((n) => n.id === id).parent, 'body');
  assert.deepStrictEqual(order(m.insertNode(S(), { id: 'x', type: 'breadcrumb' }, null, 1), null), ['header', 'x', 'body', 'footer']);
  assert.deepStrictEqual(order(m.insertNode(S(), { id: 'x', type: 'breadcrumb' }, null, 9), null), ['header', 'body', 'footer', 'x']);
});

test('template structure: moved with what it holds, never into itself; removed with what it holds', () => {
  const moved = m.moveNode(S(), 'body', null, 0);
  assert.deepStrictEqual(order(moved, null), ['body', 'header', 'footer']);
  assert.deepStrictEqual(order(moved, 'body'), ['main', 'aside'], 'its containers go with it');
  assert.deepStrictEqual(order(m.moveNode(S(), 'aside', 'body', 0), 'body'), ['aside', 'main']);
  assert.deepStrictEqual(m.moveNode(S(), 'body', 'main', 0), S(), 'not into its own container');
  assert.deepStrictEqual(m.removeNode(S(), 'body').map((n) => n.id), ['header', 'footer']);
});

test('assetValue and assetIdOf: an asset in an image field is a reference to its file in the site\'s store; Drive links still read', () => {
  const value = m.assetValue({ fileId: 'content/assets/ski touring.jpg', name: 'ski.jpg' });
  assert.deepStrictEqual(value, { kind: 'link', text: 'ski.jpg', href: 'cms-ref:content%2Fassets%2Fski%20touring.jpg' });
  assert.strictEqual(m.assetIdOf(value), 'content/assets/ski touring.jpg');
  assert.strictEqual(m.assetIdOf({ kind: 'link', text: 'x', href: 'https://drive.google.com/open?id=ASSET_1xxxxxxxxxxxxxxxxxxxxxxxxx' }), 'ASSET_1xxxxxxxxxxxxxxxxxxxxxxxxx');
  assert.strictEqual(m.assetIdOf({ kind: 'link', text: 'x', href: 'https://drive.google.com/file/d/ASSET_2xxxxxxxxxxxxxxxxxxxxxxxxx/view' }), 'ASSET_2xxxxxxxxxxxxxxxxxxxxxxxxx');
  assert.strictEqual(m.assetIdOf({ kind: 'link', text: 'x', href: 'https://example.com/' }), null);
  assert.strictEqual(m.assetIdOf({ kind: 'link', text: 'x', href: 'cms-ref:%E0%A4%A' }), null);
  assert.strictEqual(m.assetIdOf({ kind: 'text', paragraphs: [] }), null);
  assert.deepStrictEqual(m.valueToCell(value), { text: 'ski.jpg', href: 'cms-ref:content%2Fassets%2Fski%20touring.jpg' });
});

test('fileIdOf and openUrl: a file a link names, in any store; where a person opens it, when its store has such a place', () => {
  assert.strictEqual(m.fileIdOf('https://docs.google.com/document/d/DOC_1xxxxxxxxx/edit'), 'DOC_1xxxxxxxxx');
  assert.strictEqual(m.fileIdOf(m.refUrl('content/pages/en/index.json')), 'content/pages/en/index.json');
  assert.strictEqual(m.fileIdOf('/en/about/'), null);
  const drive = { openUrls: { page: 'https://docs.google.com/document/d/{id}/edit', asset: null } };
  assert.strictEqual(m.openUrl(drive, 'page', 'D1'), 'https://docs.google.com/document/d/D1/edit');
  assert.strictEqual(m.openUrl(drive, 'asset', 'A1'), null);
  assert.strictEqual(m.openUrl({}, 'page', 'D1'), null);
  assert.strictEqual(m.openUrl(drive, 'page', null), null);
});

test('groupsOf: components in their groups, in the side panel\'s order; one without a group is the site\'s', () => {
  const list = [{ name: 'nav', group: 'navigation' }, { name: 'title', group: 'text' }, { name: 'trip', group: 'site' }, { name: 'x' }, { name: 'image', group: 'media' }];
  assert.deepStrictEqual(m.groupsOf(list).map((g) => [g.group, g.items.map((c) => c.name)]), [['text', ['title']], ['media', ['image']], ['navigation', ['nav']], ['site', ['trip', 'x']]]);
});

test('assetsIn and trailOf: a folder\'s own folders and files, the filter across all; the trail down to a folder', () => {
  const folders = [{ path: 'trips', name: 'Trips' }, { path: 'trips/ski', name: 'Ski' }, { path: 'logos', name: 'Logos' }];
  const assets = [{ path: 'hero.jpg', name: 'hero.jpg' }, { path: 'trips/alps.jpg', name: 'alps.jpg' }, { path: 'trips/ski/powder.jpg', name: 'powder.jpg' }];
  assert.deepStrictEqual(m.assetsIn(assets, folders, '', ''), { folders: [folders[0], folders[2]], files: [assets[0]] });
  assert.deepStrictEqual(m.assetsIn(assets, folders, 'trips', ''), { folders: [folders[1]], files: [assets[1]] });
  assert.deepStrictEqual(m.assetsIn(assets, folders, 'trips', ' POWDER '), { folders: [], files: [assets[2]] });
  assert.deepStrictEqual(m.trailOf('trips/ski', folders), [{ path: 'trips', name: 'Trips' }, { path: 'trips/ski', name: 'Ski' }]);
  assert.deepStrictEqual(m.trailOf('', folders), []);
  assert.deepStrictEqual(m.trailOf('gone', []), [{ path: 'gone', name: 'gone' }]);
});

test('imageSource: an asset, an external address, a Doc\'s own image, or nothing', () => {
  assert.deepStrictEqual(m.imageSource({ kind: 'link', text: 'a.jpg', href: 'https://drive.google.com/open?id=F1' }), { kind: 'asset', id: 'F1', name: 'a.jpg' });
  assert.deepStrictEqual(m.imageSource({ kind: 'link', text: '', href: 'https://x.example/b.png' }), { kind: 'external', href: 'https://x.example/b.png', name: '' });
  assert.deepStrictEqual(m.imageSource({ kind: 'image', src: 'S' }), { kind: 'doc', src: 'S' });
  assert.deepStrictEqual(m.imageSource({ kind: 'link', href: 'mailto:a@b.c' }), { kind: 'none' });
  assert.deepStrictEqual(m.imageSource(null), { kind: 'none' });
});

test('imageAlt: the description an image field shows, and whether the editor can change it', () => {
  assert.deepStrictEqual(m.imageAlt({ kind: 'link', text: 'A plate of risotto', href: 'cms-ref:assets%2Frisotto.jpg' }), { text: 'A plate of risotto', editable: true });
  assert.deepStrictEqual(m.imageAlt({ kind: 'link', text: '', href: 'https://x.example/b.png' }), { text: '', editable: true });
  assert.deepStrictEqual(m.imageAlt({ kind: 'image', src: 'cms-ref:assets%2Fa.jpg', alt: 'Bread' }), { text: 'Bread', editable: true }, 'a folder site\'s image');
  assert.deepStrictEqual(m.imageAlt({ kind: 'image', src: 'https://lh3.googleusercontent.com/x', alt: 'Docs' }), { text: 'Docs', editable: false }, 'changed only in Google Docs');
  assert.deepStrictEqual(m.imageAlt(m.emptyValue()), { text: '', editable: false });
});

test('withImageAlt: the description becomes the text of the link to the image; empty, the file name', () => {
  const asset = { kind: 'link', text: 'risotto.jpg', href: 'cms-ref:assets%2Frisotto.jpg' };
  assert.deepStrictEqual(m.withImageAlt(asset, '  A plate of risotto '), { kind: 'link', text: 'A plate of risotto', href: 'cms-ref:assets%2Frisotto.jpg' });
  assert.deepStrictEqual(m.withImageAlt(asset, ''), { kind: 'link', text: 'risotto.jpg', href: 'cms-ref:assets%2Frisotto.jpg' });
  assert.deepStrictEqual(m.withImageAlt({ kind: 'image', src: 'cms-ref:assets%2Fa.jpg', alt: 'Old' }, 'Bread'), { kind: 'link', text: 'Bread', href: 'cms-ref:assets%2Fa.jpg' });
  assert.deepStrictEqual(m.withImageAlt({ kind: 'image', src: 'cms-ref:assets%2Fa.jpg', alt: 'Same' }, 'Same'), { kind: 'image', src: 'cms-ref:assets%2Fa.jpg', alt: 'Same' }, 'unchanged stays as it was written');
  assert.deepStrictEqual(m.withImageAlt({ kind: 'link', text: 'x', href: 'https://x.example/b.png' }, ''), { kind: 'link', text: 'b.png', href: 'https://x.example/b.png' });
  const docs = { kind: 'image', src: 'https://lh3.googleusercontent.com/x', alt: 'Docs' };
  assert.strictEqual(m.withImageAlt(docs, 'New'), docs);
});

test('offsetAt and withOffset: the empty columns before a component per breakpoint, kept beside its span', () => {
  const layout = { spans: { lg: 10 }, offsets: { md: 2 }, hidden: [] };
  assert.strictEqual(m.offsetAt(layout, 'base', BPS), 0);
  assert.strictEqual(m.offsetAt(layout, 'lg', BPS), 2);
  assert.strictEqual(m.offsetAt(undefined, 'lg', BPS), 0);
  assert.deepStrictEqual(m.withOffset(layout, 'lg', 1, BPS), { spans: { lg: 10 }, offsets: { md: 2, lg: 1 }, hidden: [] });
  assert.deepStrictEqual(m.withOffset(layout, 'lg', 5, BPS).offsets.lg, 2, 'a 10-column component moves at most 2');
  assert.deepStrictEqual(m.withOffset(undefined, 'md', 3, BPS), { spans: {}, offsets: { md: 0 }, hidden: [] }, 'a full-width component has no room to move');
  assert.deepStrictEqual(m.withOffset({ spans: { md: 6 } }, 'md', 3, BPS), { spans: { md: 6 }, offsets: { md: 3 }, hidden: [] });
});

test('editorUrl and editorTarget: a page or template named in the editor\'s address as a path; the older query still read', () => {
  assert.strictEqual(m.editorUrl('page', '/pt-br/about-us/'), '/editor.html/pt-br/about-us/');
  assert.strictEqual(m.editorUrl('page', '/'), '/editor.html/');
  assert.strictEqual(m.editorUrl('page', '/são paulo/'), '/editor.html/s%C3%A3o%20paulo/');
  assert.strictEqual(m.editorUrl('template', 'article'), '/template.html/article');
  assert.strictEqual(m.editorTarget('page', '/editor.html/pt-br/about-us/', ''), '/pt-br/about-us/');
  assert.strictEqual(m.editorTarget('page', '/editor.html/', ''), '/');
  assert.strictEqual(m.editorTarget('page', '/editor.html/s%C3%A3o%20paulo/', ''), '/são paulo/');
  assert.strictEqual(m.editorTarget('template', '/template.html/article', ''), 'article');
  assert.strictEqual(m.editorTarget('page', '/editor.html', '?page=%2Fen%2F'), '/en/');
  assert.strictEqual(m.editorTarget('template', '/template.html', '?name=page'), 'page');
  assert.strictEqual(m.editorTarget('template', '/template.html/', ''), null);
});

test('settingsChanges: only the keys whose value changed, trimmed; one emptied goes back to its default', () => {
  assert.deepStrictEqual(m.settingsChanges({ name: 'Senda', domain: 'https://a', theme: 'senda' }, { name: ' Senda ', domain: '', theme: 'base', logo: '' }), { domain: '', theme: 'base' });
});

test('languagesLeaving: the languages taken out of the site that still have pages, with how many', () => {
  const pages = [{ language: 'en' }, { language: 'es' }, { language: 'es' }, { language: 'pt-BR' }];
  assert.deepStrictEqual(m.languagesLeaving({ default_language: 'en', other_languages: 'pt-BR, es, fr' }, { default_language: 'en', other_languages: 'pt-BR' }, pages), [{ tag: 'es', pages: 2 }]);
  assert.deepStrictEqual(m.languagesLeaving({ other_languages: 'es' }, { default_language: 'es' }, pages), []);
  assert.deepStrictEqual(m.languageList(' pt-BR, es ,, fr'), ['pt-BR', 'es', 'fr']);
});

test('folderChoices and tagChoices: a language\'s pages with pages under them, and the tags its pages use', () => {
  const pages = [
    { address: '/en/', title: 'Home' },
    { address: '/en/magazine/', title: 'Magazine', tags: ['Hiking'] },
    { address: '/en/magazine/desert/', title: 'Desert', tags: ['hiking', 'Desert'] },
    { address: '/en/magazine/trips/', title: 'Trips' },
    { address: '/en/magazine/trips/alps/', title: 'Alps', tags: [' '] },
    { address: '/en/about/', title: 'About' },
    { address: '/pt-br/revista/', title: 'Revista', tags: ['Trilha'] },
    { address: '/pt-br/revista/x/', title: 'X' },
  ];
  assert.deepStrictEqual(m.folderChoices(pages, '/en/'), [
    { value: 'magazine', label: 'Magazine — /magazine/', depth: 0 },
    { value: 'magazine/trips', label: 'Trips — /magazine/trips/', depth: 1 },
  ]);
  assert.deepStrictEqual(m.folderChoices(pages, '/pt-br/').map((c) => c.value), ['revista']);
  assert.deepStrictEqual(m.tagChoices(pages, '/en/'), [{ value: 'Desert', label: 'Desert (1)' }, { value: 'Hiking', label: 'Hiking (2)' }]);
  assert.deepStrictEqual(m.folderChoices([{ address: '/', title: 'Home' }, { address: '/a/' }, { address: '/a/b/' }], '/'), [{ value: 'a', label: 'a — /a/', depth: 0 }], 'without languages; no title: its name');
});

test('linkedPage, linkedValues and linkMode: a teaser\'s link to a page of the site, what it shows from it, and whether it writes its own', () => {
  const pages = [
    { address: '/en/trip/', local: '/trip/', fileId: 'doc-en', title: 'Trip', description: 'Go.', image: 'https://lh3.googleusercontent.com/x' },
    { address: '/pt-br/trip/', local: '/trip/', fileId: 'doc-pt', title: 'Viagem', description: null, image: null },
  ];
  const link = (href) => ({ kind: 'link', text: 'Read', href });
  assert.strictEqual(m.linkedPage(pages, link('https://docs.google.com/document/d/doc-en/edit'), '/en/').title, 'Trip');
  assert.strictEqual(m.linkedPage(pages, link('https://docs.google.com/document/d/doc-en/edit'), '/pt-br/').title, 'Viagem', 'the page in the language of the page the teaser is on');
  assert.strictEqual(m.linkedPage(pages, link('/pt-br/trip'), '/pt-br/').fileId, 'doc-pt', 'by address too');
  assert.strictEqual(m.linkedPage(pages, link('https://example.com/'), '/en/'), null);
  assert.strictEqual(m.linkedPage(pages, m.emptyValue(), '/en/'), null);
  assert.strictEqual(m.linkedPage(pages, link('https://docs.google.com/document/d/elsewhere/edit'), '/en/'), null);

  const entry = { form: 'keyed', fields: [{ name: 'image', kind: 'image' }, { name: 'title', kind: 'text' }, { name: 'text', kind: 'richtext' }, { name: 'link', kind: 'link' }], linked: { by: 'link', fields: { image: 'image', title: 'title', text: 'description' } } };
  assert.deepStrictEqual(m.linkedValues(entry, pages[0]), {
    image: { kind: 'image', src: 'https://lh3.googleusercontent.com/x', alt: '' },
    title: { kind: 'text', paragraphs: [{ text: 'Trip' }] },
    text: { kind: 'text', paragraphs: [{ text: 'Go.' }] },
  });
  assert.deepStrictEqual(m.linkedValues(entry, pages[1]), { title: { kind: 'text', paragraphs: [{ text: 'Viagem' }] } }, 'what the page lacks stays empty');
  assert.deepStrictEqual(m.linkedValues({ fields: [] }, pages[0]), {});

  assert.strictEqual(m.linkMode(entry, {}, pages[0]), 'linked', 'nothing of its own and a page linked');
  assert.strictEqual(m.linkMode(entry, { title: { kind: 'text', paragraphs: [{ text: 'Mine' }] } }, pages[0]), 'own');
  assert.strictEqual(m.linkMode(entry, {}, null), 'own', 'a link outside the site gives nothing');
  assert.strictEqual(m.linkMode({ fields: [] }, {}, pages[0]), null, 'a component that takes nothing from a link');
});

test('fragments: a fragment\'s editor address, and its key back from it and from a component', () => {
  assert.strictEqual(m.editorUrl('fragment', 'en/header'), '/fragment.html/en/header');
  assert.strictEqual(m.editorTarget('fragment', '/fragment.html/en/header', ''), 'en/header');
  const files = { 'en/header': 'H1', 'pt-br/header': 'H2', 'en/footer': 'F1' };
  assert.strictEqual(m.fragmentKeyOf({ ref: 'H2' }, files, '/en/'), 'pt-br/header', 'by its Doc');
  assert.strictEqual(m.fragmentKeyOf({ name: 'footer' }, files, '/en/'), 'en/footer', 'by name, in the page\'s language');
  assert.strictEqual(m.fragmentKeyOf({ name: 'header' }, { header: 'H' }, '/'), 'header', 'a site without languages');
  assert.strictEqual(m.fragmentKeyOf({ name: 'nope' }, files, '/en/'), null);
});

test('tags: the site\'s tags as a tree in the page\'s language, with how many pages have each; a tag written by a title is that tag', () => {
  const tags = [{ key: 'activity', title: 'Activity', titles: { 'pt-BR': 'Atividade' } }, { key: 'activity/cycling', title: 'Cycling', titles: { 'pt-BR': 'Ciclismo' } }];
  const pages = [
    { address: '/pt-br/a/', tags: ['Ciclismo'] },
    { address: '/pt-br/b/', tags: ['activity/cycling', 'Praia'] },
    { address: '/en/c/', tags: ['activity'] },
  ];
  assert.deepStrictEqual(m.tagChoices(pages, '/pt-br/', tags, 'pt-BR'), [
    { value: 'activity', label: 'Atividade', depth: 0 },
    { value: 'activity/cycling', label: 'Ciclismo (2)', depth: 1 },
    { value: 'Praia', label: 'Praia (1)' },
  ]);
  assert.strictEqual(m.tagOf(tags, 'Activity / Cycling').key, 'activity/cycling');
  assert.strictEqual(m.tagOf(tags, 'nope'), null);
  assert.strictEqual(m.tagSlug(' Ração / Cães '), 'racao/caes');
  assert.strictEqual(m.tagTitle(tags[1], 'en'), 'Cycling');
});

test('fragmentLevel: a folder of fragments, its folders first (a language\'s by its name, empty ones too), then its fragments', () => {
  const languages = [{ tag: 'en', prefix: '/en/', name: 'English' }, { tag: 'pt-BR', prefix: '/pt-br/', name: 'Português' }];
  const keys = ['en/header', 'en/promos/summer', 'en/promos/winter', 'pt-br/header', 'loose'];
  const folders = [{ path: 'en', name: 'en' }, { path: 'en/promos', name: 'promos' }, { path: 'en/empty', name: 'empty' }, { path: 'pt-br', name: 'pt-br' }];
  assert.deepStrictEqual(m.fragmentLevel(keys, folders, '', languages), [
    { kind: 'folder', path: 'en', name: 'English', count: 3 },
    { kind: 'folder', path: 'pt-br', name: 'Português', count: 1 },
    { kind: 'fragment', key: 'loose', name: 'loose' },
  ]);
  assert.deepStrictEqual(m.fragmentLevel(keys, folders, 'en', languages), [
    { kind: 'folder', path: 'en/empty', name: 'empty', count: 0 },
    { kind: 'folder', path: 'en/promos', name: 'promos', count: 2 },
    { kind: 'fragment', key: 'en/header', name: 'header' },
  ]);
  assert.deepStrictEqual(m.fragmentLevel(['a/b'], [], '', []).map((x) => x.kind + ':' + (x.path || x.key)), ['folder:a'], 'a folder known only by its fragments');
});

test('pageLevel and matches: the pages under one, a level at a time, and a filter across them by title or address', () => {
  const pages = [
    { address: '/en/', title: 'Home' },
    { address: '/en/magazine/', title: 'Magazine' },
    { address: '/en/magazine/trips/', title: 'Trips' },
    { address: '/en/about/', title: 'About' },
    { address: '/pt-br/', title: 'Início' },
  ];
  assert.deepStrictEqual(m.pageLevel(pages, '').map((p) => [p.page.address, p.count]), [['/en/', 3], ['/pt-br/', 0]], 'the top: pages with none above them');
  assert.deepStrictEqual(m.pageLevel(pages, '/en/').map((p) => [p.page.title, p.count]), [['About', 0], ['Magazine', 1]], 'by title');
  assert.deepStrictEqual(m.pageLevel([{ address: '/', title: 'Home' }, { address: '/a/', title: 'A' }], '').map((p) => p.page.address), ['/'], 'one language: the home');
  assert.deepStrictEqual(m.pageLevel([{ address: '/en/x/y/', title: 'Y' }], '').map((p) => p.page.address), ['/en/x/y/'], 'a page whose parent is missing is at the top');
  assert.ok(m.matches('Inicio', ['Início', '/pt-br/']), 'without accents or case');
  assert.ok(m.matches(' trips ', ['Trips']));
  assert.ok(!m.matches('xyz', ['Trips', null]));
  assert.ok(m.matches('', ['x']), 'nothing typed: all');
});

test('translations: the page\'s place in each other language, there or not, and the page above it missing', () => {
  const languages = [{ tag: 'en', prefix: '/en/' }, { tag: 'es', prefix: '/es/' }, { tag: 'pt-BR', prefix: '/pt-br/' }];
  const pages = [{ address: '/en/' }, { address: '/en/a/' }, { address: '/en/a/b/' }, { address: '/es/' }, { address: '/es/a/' }];
  const shown = (page) => m.translations(pages, languages, page).map((x) => [x.language.tag, x.address, x.exists, x.above]);
  assert.deepStrictEqual(shown({ language: 'en', local: '/a/b/' }), [['es', '/es/a/b/', false, null], ['pt-BR', '/pt-br/a/b/', false, '/pt-br/a/']]);
  assert.deepStrictEqual(shown({ language: 'en', local: '/' }), [['es', '/es/', true, null], ['pt-BR', '/pt-br/', false, null]]);
  assert.deepStrictEqual(shown({ language: 'es', local: '/a/' }), [['en', '/en/a/', true, null], ['pt-BR', '/pt-br/a/', false, '/pt-br/']]);
});

test('agentSetups: what to paste in each agent, the bridge command for all and the address with its key for HTTP', () => {
  const state = { on: true, key: 'K1', url: 'http://127.0.0.1:8787/seedpage/mcp', bridge: { command: '/usr/local/bin/node', args: ['/Users/ana/cms/src/mcp-bridge.js'], env: { SEEDPAGE_HOME: '/Users/ana/cms home' } } };
  const setups = m.agentSetups(state);
  assert.deepStrictEqual(setups.map((s) => s.id), ['claude-code', 'claude-desktop', 'codex', 'gemini', 'antigravity', 'http']);
  const byId = Object.fromEntries(setups.map((s) => [s.id, s.text]));
  assert.strictEqual(byId['claude-code'], 'claude mcp add --scope user seedpage -e "SEEDPAGE_HOME=/Users/ana/cms home" -- "/usr/local/bin/node" "/Users/ana/cms/src/mcp-bridge.js"');
  const server = { command: '/usr/local/bin/node', args: ['/Users/ana/cms/src/mcp-bridge.js'], env: { SEEDPAGE_HOME: '/Users/ana/cms home' } };
  assert.deepStrictEqual(JSON.parse(byId['claude-desktop']), { mcpServers: { 'seedpage': server } });
  assert.deepStrictEqual(JSON.parse(byId.gemini), { mcpServers: { 'seedpage': server } });
  assert.deepStrictEqual(JSON.parse(byId.antigravity), { mcpServers: { 'seedpage': server } });
  assert.strictEqual(byId.codex, '[mcp_servers.seedpage]\ncommand = "/usr/local/bin/node"\nargs = ["/Users/ana/cms/src/mcp-bridge.js"]\nenv = { SEEDPAGE_HOME = "/Users/ana/cms home" }');
  assert.strictEqual(byId.http, 'URL: http://127.0.0.1:8787/seedpage/mcp\nHeader: Authorization: Bearer K1');
  const windows = m.agentSetups({ ...state, bridge: { command: 'C:\\Program Files\\nodejs\\node.exe', args: ['C:\\cms\\src\\mcp-bridge.js'], env: { SEEDPAGE_HOME: 'C:\\Users\\ana\\.cms' } } });
  assert.match(windows.find((s) => s.id === 'codex').text, /command = "C:\\\\Program Files\\\\nodejs\\\\node.exe"/, 'TOML strings escaped');
});

test('consoleView: the view an address opens; Pages for an unknown one or one the advanced options hide', () => {
  assert.strictEqual(m.consoleView('#assets', false), 'assets');
  assert.strictEqual(m.consoleView('', false), 'pages');
  assert.strictEqual(m.consoleView('#nothing', true), 'pages');
  assert.strictEqual(m.consoleView('#templates', false), 'pages');
  assert.strictEqual(m.consoleView('#templates', true), 'templates');
  assert.deepStrictEqual(m.CONSOLE_VIEWS.filter((v) => m.ADVANCED_VIEWS.indexOf(v) < 0), ['pages', 'fragments', 'tags', 'assets', 'content', 'data', 'settings', 'agents']);
});

test('model: what the sync button says for a Git site\'s state', () => {
  const view = (state) => m.syncView(state) && [m.syncView(state).key, m.syncView(state).tone];
  assert.strictEqual(m.syncView(null), null);
  assert.deepStrictEqual(view({ ahead: 0, conflicts: 0 }), ['author.sync.synced', 'ok']);
  assert.deepStrictEqual(m.syncView({ ahead: 3, conflicts: 0 }), { key: 'author.sync.ahead', params: { count: 3 }, tone: 'busy' });
  assert.deepStrictEqual(view({ ahead: 3, busy: true }), ['author.sync.sending', 'busy']);
  assert.deepStrictEqual(view({ ahead: 3, error: 'ECONNREFUSED' }), ['author.sync.retrying', 'warn']);
  assert.deepStrictEqual(view({ ahead: 3, error: 'auth' }), ['author.sync.signIn', 'error']);
  assert.deepStrictEqual(view({ ahead: 0, error: 'merge_failed' }), ['author.sync.mergeFailed', 'error']);
  assert.deepStrictEqual(m.syncView({ ahead: 1, conflicts: 2, error: 'auth' }), { key: 'author.sync.conflicts', params: { count: 2 }, tone: 'warn' });
});

test('model: a conflict as the fields that differ, side by side', () => {
  const ours = { name: 'hero', id: 'a', variants: ['dark'], rows: [[[{ text: 'Hi', style: 'HEADING_2' }, { text: 'there' }], { image: 'cms-ref:content%2Fassets%2Fsun.jpg' }], [{ text: 'Go', href: 'cms-ref:x' }]] };
  const theirs = { name: 'hero', id: 'a', variants: [], rows: [[[{ text: 'Hello' }], { image: 'cms-ref:content%2Fassets%2Fsun.jpg' }], ['Go']] };
  assert.deepStrictEqual(m.conflictFields({ ours, theirs }), [
    { key: 'author.sync.field.variants', params: {}, ours: 'dark', theirs: '' },
    { key: 'author.sync.field.cell', params: { row: 1, column: 1 }, ours: 'Hi\nthere', theirs: 'Hello' },
    { key: 'author.sync.field.cell', params: { row: 2, column: 1 }, ours: 'Go (cms-ref:x)', theirs: 'Go' },
  ]);
  assert.deepStrictEqual(m.conflictFields({ ours: { ...ours, name: 'cta' }, theirs: { ...ours, rows: [...ours.rows, [{ href: 'https://x' }, { other: 1 }]] } }), [
    { key: 'author.sync.field.name', params: {}, ours: 'cta', theirs: 'hero' },
    { key: 'author.sync.field.cell', params: { row: 3, column: 1 }, ours: '', theirs: 'https://x' },
    { key: 'author.sync.field.cell', params: { row: 3, column: 2 }, ours: '', theirs: '{"other":1}' },
  ]);
  assert.deepStrictEqual(m.conflictFields({ ours: null, theirs: { name: 'cta', rows: [['A', null]] } }), [{ key: 'author.sync.field.value', params: {}, ours: null, theirs: 'cta\nA | ' }]);
  assert.deepStrictEqual(m.conflictFields({ ours: 'Ours', theirs: { text: 'T' } }), [{ key: 'author.sync.field.value', params: {}, ours: 'Ours', theirs: 'T' }]);
  assert.strictEqual(m.conflictFields({ ours: { image: 'sun.jpg' }, theirs: 'x' })[0].ours, 'sun.jpg');
});

test('model: a collection named by its key, its image columns, rows moved', () => {
  assert.deepStrictEqual(m.collectionName('en/menu'), { name: 'menu', folder: 'en' });
  assert.deepStrictEqual(m.collectionName('menu'), { name: 'menu', folder: '' });
  assert.ok(m.isImageColumn('Image', []));
  assert.ok(m.isImageColumn('Foto do prato', ['']));
  assert.ok(m.isImageColumn('Picture', ['soup.jpg', '']));
  assert.ok(m.isImageColumn('Cover', ['a.webp', 'b.PNG']));
  assert.ok(!m.isImageColumn('Name', ['Soup', 'tart.jpg']));
  assert.ok(!m.isImageColumn('Name', ['']));
  const rows = [['a'], ['b'], ['c']];
  assert.deepStrictEqual(m.moveRow(rows, 0, 1), [['b'], ['a'], ['c']]);
  assert.deepStrictEqual(m.moveRow(rows, 2, -1), [['a'], ['c'], ['b']]);
  assert.deepStrictEqual(m.moveRow(rows, 0, -1), rows);
  assert.deepStrictEqual(m.moveRow(rows, 2, 1), rows);
});

test('model: a collection item in conflict, field by field by its names', () => {
  assert.deepStrictEqual(m.conflictFields({ ours: { Name: 'Soup', Price: '7.5', Vegan: 'yes' }, theirs: { Name: 'Soup', Price: '9', Spicy: 'no' } }), [
    { key: 'author.sync.field.named', params: { name: 'Price' }, ours: '7.5', theirs: '9' },
    { key: 'author.sync.field.named', params: { name: 'Vegan' }, ours: 'yes', theirs: '' },
    { key: 'author.sync.field.named', params: { name: 'Spicy' }, ours: '', theirs: 'no' },
  ]);
});

test('model: a site image read from a folder site is one of its images; a page link shown by its address', () => {
  assert.deepStrictEqual(m.imageSource({ kind: 'image', src: 'cms-ref:content%2Fassets%2Fburrata.jpg' }), { kind: 'asset', id: 'content/assets/burrata.jpg', name: 'burrata.jpg' });
  assert.deepStrictEqual(m.imageSource({ kind: 'image', src: 'https://lh3.example/x' }), { kind: 'doc', src: 'https://lh3.example/x' });
  const pages = [{ address: '/en/contact/', fileId: 'content/pages/en/contact.json' }];
  assert.strictEqual(m.linkShown('cms-ref:content%2Fpages%2Fen%2Fcontact.json', pages), '/en/contact/');
  assert.strictEqual(m.linkShown('cms-ref:content%2Ffragments%2Ffooter.json', pages, { footer: 'content/fragments/footer.json' }), '/fragments/footer');
  assert.strictEqual(m.linkShown('cms-ref:content%2Fpages%2Fgone.json', pages), 'cms-ref:content%2Fpages%2Fgone.json');
  assert.strictEqual(m.linkShown('https://example.com/', pages), 'https://example.com/');
  assert.strictEqual(m.linkShown(undefined, pages), '');
});

test('model: the collection a component shows, in the page\'s language; a view opened with what it shows', () => {
  const collections = [{ key: 'en/menu' }, { key: 'pt-br/menu' }, { key: 'products' }];
  assert.strictEqual(m.collectionKey(collections, 'menu', '/en/'), 'en/menu');
  assert.strictEqual(m.collectionKey(collections, 'menu', '/pt-br/'), 'pt-br/menu');
  assert.strictEqual(m.collectionKey(collections, 'products', '/'), 'products');
  assert.strictEqual(m.collectionKey(collections, 'nope', '/en/'), null);
  assert.strictEqual(m.collectionKey(collections, '', '/en/'), null);
  assert.strictEqual(m.consoleView('#data/en/menu', false), 'data');
});

test('model: a text\'s title line apart from its text, and back with its look', () => {
  const value = { kind: 'text', paragraphs: [{ text: 'Bistro', style: 'HEADING_1' }, { text: 'Fresh bread' }, { text: 'Wine', bold: true }] };
  const parts = m.titleParts(value);
  assert.deepStrictEqual(parts.title, { text: 'Bistro', style: 'HEADING_1' });
  assert.deepStrictEqual(parts.body.paragraphs.map((p) => p.text), ['Fresh bread', 'Wine']);
  assert.deepStrictEqual(m.withTitle(parts, 'Bistrô', ['Pão fresco', 'Vinho'], 1), [{ text: 'Bistrô', style: 'HEADING_1' }, { text: 'Pão fresco' }, { text: 'Vinho', bold: true }]);
  assert.deepStrictEqual(m.withTitle(parts, ' ', ['Only text'], 1), [{ text: 'Only text' }], 'a title emptied is gone');
  const plain = m.titleParts({ kind: 'text', paragraphs: [{ text: 'No title' }] });
  assert.strictEqual(plain.title, null);
  assert.deepStrictEqual(m.withTitle(plain, 'New', ['No title'], 2), [{ text: 'New', style: 'HEADING_2' }, { text: 'No title' }]);
  assert.deepStrictEqual(m.withTitle(m.titleParts({ kind: 'text', paragraphs: [{ text: 'Card', bold: true }] }), 'Card 2', [], null), [{ text: 'Card 2', bold: true }]);
  assert.deepStrictEqual(m.withTitle(plain, 'Bold', [], null)[0], { text: 'Bold', bold: true });
  assert.deepStrictEqual(m.titleParts(null).body.paragraphs, []);
});

test('parseItemValue: an item value typed by its field, or the type it fails', () => {
  const f = (type, extra = {}) => ({ name: 'x', type, options: [], ...extra });
  assert.deepStrictEqual(m.parseItemValue(f('text'), '  Jazz '), { value: 'Jazz' });
  assert.deepStrictEqual(m.parseItemValue(f('text'), ''), { value: null });
  assert.deepStrictEqual(m.parseItemValue(f('text'), undefined), { value: null });
  assert.deepStrictEqual(m.parseItemValue(f('date'), '2027-03-14'), { value: '2027-03-14' });
  assert.deepStrictEqual(m.parseItemValue(f('date'), '2027-02-30'), { error: 'date' });
  assert.deepStrictEqual(m.parseItemValue(f('date'), 'tomorrow'), { error: 'date' });
  assert.deepStrictEqual(m.parseItemValue(f('datetime'), '2027-03-14 20:00'), { value: '2027-03-14T20:00' });
  assert.deepStrictEqual(m.parseItemValue(f('datetime'), '2027-03-14T09:05'), { value: '2027-03-14T09:05' });
  assert.deepStrictEqual(m.parseItemValue(f('datetime'), '2027-03-14'), { value: '2027-03-14T00:00' });
  assert.deepStrictEqual(m.parseItemValue(f('datetime'), '2027-03-14 25:00'), { error: 'datetime' });
  assert.deepStrictEqual(m.parseItemValue(f('number'), '1 250,5'), { value: 1250.5 });
  assert.deepStrictEqual(m.parseItemValue(f('number'), '-3'), { value: -3 });
  assert.deepStrictEqual(m.parseItemValue(f('number'), 'cheap'), { error: 'number' });
  assert.deepStrictEqual(m.parseItemValue(f('boolean'), 'Yes'), { value: true });
  assert.deepStrictEqual(m.parseItemValue(f('boolean'), 'no'), { value: false });
  assert.deepStrictEqual(m.parseItemValue(f('boolean'), ''), { value: null });
  assert.deepStrictEqual(m.parseItemValue(f('boolean'), 'maybe'), { error: 'boolean' });
  assert.deepStrictEqual(m.parseItemValue(f('option', { options: ['Jazz', 'Rock'] }), 'jazz'), { value: 'Jazz' });
  assert.deepStrictEqual(m.parseItemValue(f('option', { options: ['Jazz'] }), 'pop'), { error: 'option' });
  assert.deepStrictEqual(m.parseItemValue(f('tags'), 'music, , free'), { value: ['music', 'free'] });
});

test('itemValueError: required fields and wrong types', () => {
  assert.strictEqual(m.itemValueError({ type: 'text', required: true }, ' '), 'required');
  assert.strictEqual(m.itemValueError({ type: 'tags', required: true }, ','), 'required');
  assert.strictEqual(m.itemValueError({ type: 'number', required: false }, 'x'), 'number');
  assert.strictEqual(m.itemValueError({ type: 'boolean', required: true }, 'no'), null);
  assert.strictEqual(m.itemValueError({ type: 'text', required: false }, ''), null);
});

test('modelForm: a model as the console edits it; a new one starts with a title', () => {
  const info = { name: 'event', label: 'Evento', base: 'Event', labels: { 'pt-br': 'Evento' }, template: 'event-detail', roles: { title: 'title', image: 'cover' }, fields: [{ name: 'title', type: 'text', label: 'Título', base: 'Title', labels: { 'pt-br': 'Título' }, required: true, translated: true, options: [] }], channels: [{ site: null, parent: 'eventos', canonical: true }] };
  const form = m.modelForm(info);
  assert.deepStrictEqual(form, { name: 'event', created: false, label: 'Event', labels: { 'pt-br': 'Evento' }, template: 'event-detail', roles: { title: 'title', image: 'cover' }, fields: [{ name: 'title', from: 'title', type: 'text', label: 'Title', labels: { 'pt-br': 'Título' }, required: true, translated: true, options: [] }], channels: [{ site: '', parent: 'eventos', canonical: true }] });
  form.fields[0].labels['pt-br'] = 'X';
  assert.strictEqual(info.fields[0].labels['pt-br'], 'Título');
  const fresh = m.modelForm(null, 'listing');
  assert.strictEqual(fresh.created, true);
  assert.strictEqual(fresh.template, 'listing');
  assert.deepStrictEqual(fresh.fields.map((f) => [f.name, f.type, f.required, f.from]), [['title', 'text', true, null]]);
  assert.deepStrictEqual(fresh.roles, { title: 'title' });
});

test('itemPages: content items with a page, as pages to pick', () => {
  const site = { items: [{ address: '/eventos/jazz/', title: 'Jazz', slug: 'jazz', language: 'pt-BR' }, { address: null, slug: 'draft' }, { address: '/eventos/old/', title: '', slug: 'old' }] };
  assert.deepStrictEqual(m.itemPages(site), [{ address: '/eventos/jazz/', title: 'Jazz', language: 'pt-BR', item: true }, { address: '/eventos/old/', title: 'old', language: undefined, item: true }]);
  assert.deepStrictEqual(m.itemPages(null), []);
});

test('bindings: what a locked component shows of an item, read, offered and written back', () => {
  assert.deepStrictEqual(m.bindingOf('image=cover; text=title, description'), { image: ['cover'], text: ['title', 'description'] });
  assert.deepStrictEqual(m.bindingOf(''), {});
  assert.strictEqual(m.bindingText({ image: ['cover'], text: ['title', 'description'], items: [] }), 'image=cover; text=title,description');
  assert.strictEqual(m.bindingText({}), '');
  const hero = { name: 'hero', form: 'row', fields: [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext' }, { name: 'size', kind: 'option' }] };
  assert.deepStrictEqual(m.bindingTargets(hero, 'hero'), [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext' }]);
  assert.deepStrictEqual(m.bindingTargets({ form: 'items', fields: [{ name: 'term', kind: 'text' }] }, 'facts').map((x) => x.name), ['term', 'items']);
  assert.deepStrictEqual(m.bindingTargets(null, 'text'), [{ name: 'text', kind: 'richtext' }]);
  const fields = [{ name: 'cover', type: 'image' }, { name: 'title', type: 'text' }, { name: 'site', type: 'link' }];
  assert.deepStrictEqual(m.bindable({ kind: 'image' }, fields).map((f) => f.name), ['cover']);
  assert.deepStrictEqual(m.bindable({ kind: 'link' }, fields).map((f) => f.name), ['site']);
  assert.deepStrictEqual(m.bindable({ kind: 'richtext' }, fields).map((f) => f.name), ['title', 'site']);
});

test('fieldName: a field\'s name from its label', () => {
  assert.strictEqual(m.fieldName('Data de início'), 'data_de_inicio');
  assert.strictEqual(m.fieldName('  2 Preço! '), 'preco');
  assert.strictEqual(m.fieldName(''), '');
});

test('modelChanges: what saving a model does to its items, as lines to confirm', () => {
  const impact = { items: 4, fields: [{ field: 'tags', change: 'removed', count: 1 }, { field: 'price', change: 'type', count: 2 }] };
  assert.deepStrictEqual(m.modelChanges(impact), [['removed', 'tags', 1], ['type', 'price', 2]]);
  assert.deepStrictEqual(m.modelChanges({ items: 0, fields: [] }), []);
});

test('needsGoogle: the list asks for the Google sign-in only when a site there is kept in Google Drive', () => {
  assert.strictEqual(m.needsGoogle([]), false);
  assert.strictEqual(m.needsGoogle([{ storage: 'git' }, { storage: 'folder' }]), false);
  assert.strictEqual(m.needsGoogle([{ storage: 'git' }, { storage: 'drive' }]), true);
});

test('translationShown: the rows by part of SeedPage, by text in any column, only the missing or only the wrong ones', () => {
  const rows = [
    { id: 'site.nav.menu', key: 'site.nav.menu', source: { en: 'Menu' }, value: '' },
    { id: 'wizard.hello', key: 'wizard.hello', source: { en: 'Hello {name}' }, value: 'Bonjour {nom}' },
    { id: 'keywords.yes', key: 'yes', keyword: true, optional: true, source: { en: '' }, value: '' },
  ];
  const ids = (filter) => m.translationShown(rows, filter, ['wizard.hello']).map((r) => r.id);
  assert.deepStrictEqual(ids({}), ['site.nav.menu', 'wizard.hello', 'keywords.yes']);
  assert.deepStrictEqual(ids({ area: 'site' }), ['site.nav.menu']);
  assert.deepStrictEqual(ids({ area: 'keywords' }), ['keywords.yes']);
  assert.deepStrictEqual(ids({ text: 'BONJOUR' }), ['wizard.hello']);
  assert.deepStrictEqual(ids({ missing: true }), ['site.nav.menu'], 'an optional row is never missing');
  assert.deepStrictEqual(ids({ problems: true }), ['wizard.hello']);
  assert.deepStrictEqual(m.translationAreas(rows), ['site', 'wizard', 'keywords']);
});

test('publishingLine: where the site is published, or that it is not online yet, and what the button offers', () => {
  assert.deepStrictEqual(m.publishingLine({ url: null, host: null }), { key: 'author.settings.publishing.never', params: {}, action: 'author.settings.publishing.choose' });
  assert.deepStrictEqual(m.publishingLine({ url: 'https://a.pages.dev/', host: 'cloudflare-pages' }), { key: 'author.settings.publishing.live', params: { host: 'cloudflare-pages', url: 'https://a.pages.dev/' }, action: 'author.settings.publishing.change' });
  assert.deepStrictEqual(m.publishingLine({ url: 'https://o.github.io/a/' }).params.host, 'github-pages', 'an address with no host recorded is on GitHub Pages');
});

test('storageKey: a text that names Drive has a variant for a site kept in files (a folder or Git)', () => {
  assert.strictEqual(m.storageKey('author.console.deleted', 'drive'), 'author.console.deleted');
  assert.strictEqual(m.storageKey('author.console.deleted', 'files'), 'author.console.deleted.files');
  assert.strictEqual(m.storageKey('author.console.deleted', undefined), 'author.console.deleted.files');
});

test('fragmentTranslations: a fragment in a language folder, and whether the others have it', () => {
  const languages = [{ tag: 'en', prefix: '/en/', name: 'English' }, { tag: 'pt-BR', prefix: '/pt-br/', name: 'Português' }, { tag: 'es', prefix: '/es/', name: 'Español' }];
  assert.deepStrictEqual(m.fragmentTranslations('en/header', ['en/header', 'pt-br/header'], languages).map((x) => [x.language.tag, x.key, x.exists]), [['pt-BR', 'pt-br/header', true], ['es', 'es/header', false]]);
  assert.deepStrictEqual(m.fragmentTranslations('shared', ['shared'], languages), [], 'a fragment outside the language folders is the same in all');
  assert.deepStrictEqual(m.fragmentTranslations('en/header', ['en/header'], languages.slice(0, 1)), [], 'one language');
});

test('markedText and markedParagraphs: a text in the editor with its headings, bullets, bold and links written, and back', () => {
  const value = { kind: 'text', paragraphs: [
    { text: 'Create a site', style: 'HEADING_2' },
    { text: 'Press Create site.' },
    { text: 'Fast', bold: true },
    { text: 'Features', href: 'cms-ref:F1', bullet: true },
    { text: 'Plain item', bullet: true },
  ] };
  const shown = (href) => (href === 'cms-ref:F1' ? '/en/features/' : href);
  const text = m.markedText(value, shown);
  assert.strictEqual(text, '## Create a site\nPress Create site.\n**Fast**\n- [Features](/en/features/)\n- Plain item');
  const pages = [{ address: '/en/guide/', fileId: 'G1' }];
  const hrefOf = (typed) => m.hrefFor(typed, value, shown, pages);
  assert.deepStrictEqual(m.markedParagraphs(text, hrefOf), value.paragraphs, 'unchanged: the same paragraphs, the page link kept');
  assert.deepStrictEqual(m.markedParagraphs('- [Get started](/en/guide/)\n- [Docs](https://x.dev/)\n### Small', hrefOf), [
    { text: 'Get started', href: m.refUrl('G1'), bullet: true },
    { text: 'Docs', href: 'https://x.dev/', bullet: true },
    { text: 'Small', style: 'HEADING_3' },
  ], 'a page of the site by its address becomes its link');
  assert.deepStrictEqual(m.markedParagraphs('Features\n[Open source](/en/open-source/)', hrefOf, { list: true }), [
    { text: 'Features', bullet: true },
    { text: 'Open source', href: '/en/open-source/', bullet: true },
  ], 'a list: every line an item');
});

test('variantLabel: the component\'s own label, else the shared one, else the name made readable', () => {
  const texts = { 'component.hero.variant.cover': 'Photo behind the text', 'component.variant.dark': 'Dark' };
  const t = (key) => texts[key] || key;
  assert.strictEqual(m.variantLabel(t, 'hero', 'cover'), 'Photo behind the text');
  assert.strictEqual(m.variantLabel(t, 'cards', 'dark'), 'Dark');
  assert.strictEqual(m.variantLabel(t, 'cards', 'band-dark'), 'Band dark');
  assert.strictEqual(m.variantLabel(t, null, 'last-button'), 'Last button');
});

test('cellToValue: styled parts inside a paragraph are kept as runs; a paragraph of one plain run keeps the old shape', () => {
  const v = m.cellToValue({ kind: 'richtext', html: '<p>We open <strong>Monday</strong> to <em><strong>Friday</strong></em>, see <a href="cms-ref:P1">our <em>hours</em></a>.</p><p><a href="/x/">All a link</a></p><p><strong>All bold</strong></p><p>Plain &amp; <u>underlined</u></p>' });
  assert.deepStrictEqual(v.paragraphs, [
    {
      text: 'We open Monday to Friday, see our hours.',
      runs: [
        { text: 'We open ' },
        { text: 'Monday', bold: true },
        { text: ' to ' },
        { text: 'Friday', bold: true, italic: true },
        { text: ', see ' },
        { text: 'our ', href: 'cms-ref:P1' },
        { text: 'hours', italic: true, href: 'cms-ref:P1' },
        { text: '.' },
      ],
    },
    { text: 'All a link', href: '/x/' },
    { text: 'All bold', bold: true },
    { text: 'Plain & underlined' },
  ]);
  // one italic run stays a run: the old shape has no italic
  assert.deepStrictEqual(m.cellToValue({ kind: 'richtext', html: '<h3><em>Soon</em></h3>' }).paragraphs, [{ text: 'Soon', style: 'HEADING_3', runs: [{ text: 'Soon', italic: true }] }]);
});

test('compactParagraph: neighbouring runs with the same styles join, empty ones go, one plain run is the old shape', () => {
  assert.deepStrictEqual(m.compactParagraph({ bullet: true, runs: [{ text: 'a', bold: true }, { text: 'b', bold: true }, { text: '' }] }), { text: 'ab', bold: true, bullet: true });
  assert.deepStrictEqual(m.compactParagraph({ runs: [] }), { text: '' });
  assert.deepStrictEqual(m.compactParagraph({ text: 'old', href: '/a/', bullet: true }), { text: 'old', href: '/a/', bullet: true });
  // a line edited as plain text keeps its paragraph's look but not the styles of its parts
  const styled = { kind: 'text', paragraphs: [{ text: 'ab', style: 'HEADING_2', runs: [{ text: 'a' }, { text: 'b', bold: true }] }] };
  assert.deepStrictEqual(m.valueToCell(styled, ['ab']), styled.paragraphs);
  assert.deepStrictEqual(m.valueToCell(styled, ['abc']), [{ text: 'abc', style: 'HEADING_2' }]);
  assert.deepStrictEqual(m.compactParagraph({ style: 'HEADING_2', runs: [{ text: 'x' }, { text: 'y', italic: true }] }), { text: 'xy', style: 'HEADING_2', runs: [{ text: 'x' }, { text: 'y', italic: true }] });
});

test('paragraphsToDoc and docToParagraphs: the editor\'s document and back; neighbouring bullets are one list', () => {
  const paragraphs = [
    { text: 'Hours', style: 'HEADING_2' },
    { text: 'We open Monday, see hours', runs: [{ text: 'We open ' }, { text: 'Monday', bold: true, italic: true }, { text: ', see ' }, { text: 'hours', href: 'cms-ref:P1' }] },
    { text: 'Lunch', bullet: true },
    { text: 'Dinner', bullet: true, bold: true },
    { text: 'Book', href: 'https://book.example/' },
  ];
  const doc = m.paragraphsToDoc(paragraphs);
  assert.deepStrictEqual(doc, {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Hours' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'We open ' }, { type: 'text', text: 'Monday', marks: [{ type: 'bold' }, { type: 'italic' }] }, { type: 'text', text: ', see ' }, { type: 'text', text: 'hours', marks: [{ type: 'link', attrs: { href: 'cms-ref:P1' } }] }] },
      { type: 'bulletList', content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Lunch' }] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Dinner', marks: [{ type: 'bold' }] }] }] },
      ] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Book', marks: [{ type: 'link', attrs: { href: 'https://book.example/' } }] }] },
    ],
  });
  assert.deepStrictEqual(m.docToParagraphs(doc), paragraphs);
  // what the editor adds is ignored: empty paragraphs, a link's other attributes, a list inside a list item
  const edited = { type: 'doc', content: [
    { type: 'paragraph' },
    { type: 'paragraph', content: [{ type: 'text', text: 'Go', marks: [{ type: 'link', attrs: { href: '/a/', target: '_blank', rel: null } }] }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One' }] }, { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Two' }] }] }] }] }] },
  ] };
  assert.deepStrictEqual(m.docToParagraphs(edited), [{ text: 'Go', href: '/a/' }, { text: 'One', bullet: true }, { text: 'Two', bullet: true }]);
  assert.deepStrictEqual(m.paragraphsToDoc([]), { type: 'doc', content: [] });
});

test('allowedHref: a link in a text goes to a page of the site, the web, an e-mail or a phone, nowhere else', () => {
  for (const ok of ['cms-ref:content%2Fpages%2Fa.json', '/en/about/', '#hours', 'https://example.com/', 'http://example.com', 'mailto:hello@example.com', 'tel:+351210000000']) assert.ok(m.allowedHref(ok), ok);
  for (const no of ['javascript:alert(1)', 'data:text/html,x', 'example.com', '', '  ', 'JAVASCRIPT:x', '//evil.example/']) assert.ok(!m.allowedHref(no), no);
});

test('missingRequired: the required fields left empty, in order (a space alone is empty)', () => {
  const fields = [{ name: 'question', required: true }, { name: 'note' }, { name: 'answer', required: true }, { name: 'image', required: true }, { name: 'link', required: true }];
  const text = (t) => ({ kind: 'text', paragraphs: t === null ? [] : [{ text: t }] });
  assert.deepStrictEqual(m.missingRequired(fields, { question: text('Why?'), note: text(null), answer: text('  '), image: { kind: 'image', src: 'x' }, link: { kind: 'link', text: '', href: '' } }), ['answer', 'link']);
  assert.deepStrictEqual(m.missingRequired(fields, {}), ['question', 'answer', 'image', 'link']);
  assert.deepStrictEqual(m.missingRequired(fields, { question: text('Q'), answer: text('A'), image: { kind: 'image', src: 'x' }, link: { kind: 'link', text: 'Go', href: '/x/' } }), []);
});

test('warningTexts: each warning of a page in words, with its details; a code without words is shown as it is', () => {
  const t = (key, params) => (key === 'editor.warning.unclosed_container' ? `close ${params.container}` : key);
  assert.deepStrictEqual(m.warningTexts([{ code: 'unclosed_container', container: 'band' }, { code: 'brand_new' }], t), ['close band', 'brand_new']);
  assert.deepStrictEqual(m.warningTexts(undefined, t), []);
});
