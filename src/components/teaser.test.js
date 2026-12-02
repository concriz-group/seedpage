'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { teaserFields } = require('./teaser');
const { prepareTree } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');

const text = (t, html = `<p>${t}</p>`) => ({ kind: 'richtext', html, text: t });
const link = (href, t, fileId = null) => ({ kind: 'link', href, text: t, fileId });
const img = { kind: 'image', src: '/a.webp', alt: 'Surfer' };
const teaser = (rows, variants = []) => ({ type: 'teaser', variants, rows });

test('teaserFields: keyed rows', () => {
  const f = teaserFields(teaser([
    [text('image'), img],
    [text('pretitle'), text('Magazine')],
    [text('title'), text('Cold <waves>')],
    [text('text'), text('Ten days.', '<p>Ten days.</p>')],
    [text('link'), link('/surf/', 'Read')],
  ]));
  assert.deepStrictEqual(f, {
    image: img,
    pretitle: 'Magazine',
    title: 'Cold <waves>',
    text: '<p>Ten days.</p>',
    actions: [link('/surf/', 'Read')],
  });
});

test('teaserFields: unkeyed cells classified by kind; first heading or bold line is the title', () => {
  const f = teaserFields(teaser([[img, text('Cold waves Ten days.', '<h2>Cold waves</h2><p>Ten days.</p>'), link('/surf/', 'Read'), link('/all/', 'All')]]));
  assert.strictEqual(f.title, 'Cold waves');
  assert.strictEqual(f.text, '<p>Ten days.</p>');
  assert.deepStrictEqual(f.actions.map((a) => a.href), ['/surf/', '/all/']);
  const bold = teaserFields(teaser([[text('Title Body', '<p><strong>Title</strong></p><p>Body</p>')]]));
  assert.deepStrictEqual([bold.title, bold.text], ['Title', '<p>Body</p>']);
});

test('teaser: renders media, body, linked title and actions', () => {
  const html = renderBlock(teaser([[img, text('Cold waves Ten days.', '<h2>Cold waves</h2><p>Ten days.</p>'), link('/surf/', 'Read more')]], ['featured']));
  assert.strictEqual(html, [
    '<div class="teaser teaser--featured featured">',
    '<div class="teaser__media"><img src="/a.webp" alt="Surfer" loading="lazy" decoding="async"></div>',
    '<div class="teaser__body">',
    '<h3 class="teaser__title"><a href="/surf/">Cold waves</a></h3>',
    '<div class="teaser__text"><p>Ten days.</p></div>',
    '<div class="teaser__actions"><a class="button" href="/surf/">Read more</a></div>',
    '</div>',
    '</div>',
  ].join('\n'));
});

test('teaser: hero uses an h2; pretitle is escaped; no link means an unlinked title', () => {
  const html = renderBlock(teaser([[text('pretitle'), text('<New>')], [text('title'), text('Trips')]], ['hero']));
  assert.match(html, /<p class="teaser__pretitle">&lt;New&gt;<\/p>/);
  assert.match(html, /<h2 class="teaser__title">Trips<\/h2>/);
  assert.doesNotMatch(html, /teaser__media|teaser__actions/);
});

test('teaser: a derived default labels a link that only shows its URL', () => {
  const html = renderBlock({ ...teaser([[link('/surf/', '/surf/')], [text('title'), text('T')]]), defaults: { action: 'Read more' } });
  assert.match(html, />Read more<\/a><\/div>/);
});

test('teaser: an empty teaser without a link warns and renders nothing', () => {
  const tree = prepareTree({ regions: [{ name: 'main', blocks: [teaser([])] }], warnings: [] });
  assert.deepStrictEqual(tree.warnings, [{ code: 'empty_teaser' }]);
  assert.strictEqual(renderBlock(tree.regions[0].blocks[0]), '');
});

test('teaser: an image-only teaser has no empty body', () => {
  const { renderTeaser } = require('./teaser');
  const html = renderTeaser({ image: { kind: 'image', src: '/a.webp', alt: 'A' }, pretitle: null, title: null, text: null, actions: [] });
  assert.doesNotMatch(html, /teaser__body/);
  assert.match(html, /^<div class="teaser">\n<div class="teaser__media"><img/);
});

test('teaser: a template replaces one part; the derived name comes first and every other part stays', () => {
  const { createTemplates } = require('../component-templates');
  const { CORE_SOURCES } = require('../core-templates');
  const templates = createTemplates([
    ...CORE_SOURCES,
    { key: 'teaser/pretitle', source: '<p class="teaser__pretitle">core {{ pretitle }}</p>', origin: {} },
    { key: 'trip-teaser/pretitle', source: '<p class="trip">{{ pretitle | upcase }} · {{ component }} {{ variants | join: "," }}</p>', origin: {} },
    { key: 'teaser/title', source: '<h{{ level }} class="teaser__title"><a href="{{ href }}">{{ title }}</a> ✓</h{{ level }}>', origin: {} },
    { key: 'teaser/media', source: '<figure>{{ image.html }}<figcaption>{{ image.alt }}</figcaption></figure>', origin: {} },
    { key: 'teaser/text', source: '<div class="teaser__text">{{ text }}</div>', origin: {} },
    { key: 'teaser/actions', source: '{% for a in actions %}[{{ a.text }}|{{ a.href }}]{{ a.html }}{% endfor %}', origin: {} },
  ]);
  const rows = [[text('pretitle'), text('Trips')], [text('title'), text('Alps')], [text('image'), img], [text('text'), text('Ten <days>.', '<p>Ten &lt;days&gt;.</p>')], [text('link'), link('/alps/', 'Go')]];
  const derived = renderBlock({ ...teaser(rows, ['wide']), derived: 'trip-teaser' }, { templates });
  assert.match(derived, /<p class="trip">TRIPS · trip-teaser wide<\/p>/);
  assert.match(derived, /<h3 class="teaser__title"><a href="\/alps\/">Alps<\/a> ✓<\/h3>/);
  assert.match(derived, /<figure><img src="\/a.webp" alt="Surfer"[^>]*><figcaption>Surfer<\/figcaption><\/figure>/);
  assert.match(derived, /<div class="teaser__text"><p>Ten &lt;days&gt;.<\/p><\/div>/);
  assert.match(derived, /\[Go\|\/alps\/\]<a class="button" href="\/alps\/">Go<\/a>/);
  assert.match(renderBlock(teaser(rows), { templates }), /<p class="teaser__pretitle">core Trips<\/p>/);
});

test('teaser: carousel slides and page-list teasers use the teaser templates', () => {
  const { createTemplates } = require('../component-templates');
  const { CORE_SOURCES } = require('../core-templates');
  const templates = createTemplates([...CORE_SOURCES, { key: 'teaser/title', source: '<h2>T:{{ title }}</h2>', origin: {} }]);
  const carousel = renderBlock({ type: 'carousel', variants: [], rows: [[img, text('A', '<h2>A</h2>')], [img, text('B', '<h2>B</h2>')]] }, { templates });
  assert.match(carousel, /<h2>T:A<\/h2>[\s\S]*<h2>T:B<\/h2>/);
  const list = renderBlock({ type: 'list-pages', variants: ['teasers'], rows: [[link('/a/', 'A'), text('About A')]] }, { templates });
  assert.match(list, /<h2>T:A<\/h2>/);
});

test('teaser (image-right): offered to editors, its picture after the text on wide screens, before it on a phone', () => {
  const { editor, css } = require('./teaser');
  assert.ok(editor.variants.includes('image-right'));
  const html = renderBlock(teaser([[img, text('Cold waves', '<h2>Cold waves</h2>')]], ['image-right']));
  assert.match(html, /^<div class="teaser teaser--image-right image-right">\n<div class="teaser__media">/, 'the picture still comes first in the page');
  const wide = css.slice(css.indexOf('@container (min-width: 46rem)'));
  assert.ok(wide.includes('.teaser--image-right:has(.teaser__media) { grid-template-columns: 3fr 2fr;'), 'side by side only where there is room');
  assert.ok(wide.includes('.teaser--image-right .teaser__media { order: 2; }'));
});
