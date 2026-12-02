'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { resolveListPages } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');

const text = (t) => ({ kind: 'richtext', html: `<p>${t}</p>`, text: t });
const page = (path, title, date, extra = {}) => ({ fileId: `ID${path}`, path, slug: path.split('/').filter(Boolean).pop(), title, modifiedTime: `${date}T00:00:00Z`, ...extra });
const siteMap = {
  pages: [
    page('/blog/', 'Blog', '2026-01-01'),
    page('/blog/b/', 'Bravo', '2026-03-01'),
    page('/blog/a/', 'Alpha', '2026-05-01'),
    page('/blog/c/', 'Charlie', '2026-04-01'),
  ],
};
const summaries = new Map(siteMap.pages.map((p) => [p.fileId, {
  fileId: p.fileId, path: p.path, title: p.title, description: `About ${p.title}`,
  image: { kind: 'image', src: `/img${p.path}x.webp`, alt: p.title }, date: p.modifiedTime.slice(0, 10),
}]));
const listing = (rows, variants = []) => ({ regions: [{ name: 'main', blocks: [{ type: 'list-pages', variants, rows }] }], warnings: [] });
const titles = (out) => out.regions[0].blocks[0].rows.map((r) => r[0].text);

test('list-pages: default order is by path; summaries add descriptions and images', () => {
  const out = resolveListPages(listing([[text('blog')]]), siteMap, '/', summaries);
  assert.deepStrictEqual(titles(out), ['Alpha', 'Bravo', 'Charlie']);
  const [first] = out.regions[0].blocks[0].rows;
  assert.deepStrictEqual(first[1], { kind: 'richtext', html: '<p>About Alpha</p>', text: 'About Alpha' });
  assert.strictEqual(first[2].src, '/img/blog/a/x.webp');
});

test('list-pages: sort by date (newest first) or title, and limit', () => {
  const byDate = resolveListPages(listing([[text('blog')], [text('sort'), text('date')], [text('limit'), text('2')]]), siteMap, '/', summaries);
  assert.deepStrictEqual(titles(byDate), ['Alpha', 'Charlie']);
  const byTitle = resolveListPages(listing([[text('blog')], [text('sort'), text('title')]]), siteMap, '/', summaries);
  assert.deepStrictEqual(titles(byTitle), ['Alpha', 'Bravo', 'Charlie']);
});

test('list-pages: settings without a folder row list the current folder; bad settings warn', () => {
  const out = resolveListPages(listing([[text('sort'), text('newest')], [text('limit'), text('-1')]]), siteMap, '/blog/', summaries);
  assert.strictEqual(titles(out).length, 3);
  assert.deepStrictEqual(out.warnings, [
    { code: 'invalid_list_setting', setting: 'sort', value: 'newest' },
    { code: 'invalid_list_setting', setting: 'limit', value: '-1' },
  ]);
});

test('list-pages: works without summaries, as before', () => {
  const out = resolveListPages(listing([[text('blog')]]), siteMap, '/');
  assert.deepStrictEqual(out.regions[0].blocks[0].rows[0][1], { kind: 'empty' });
});

test('list-pages (cards): image, linked title and description per item', () => {
  const out = resolveListPages(listing([[text('blog')], [text('limit'), text('1')]], ['cards']), siteMap, '/', summaries);
  assert.strictEqual(renderBlock(out.regions[0].blocks[0]), [
    '<ul class="list-pages list-pages--cards cards">',
    '<li class="list-pages__item">',
    '<img class="list-pages__image" src="/img/blog/a/x.webp" alt="Alpha" loading="lazy" decoding="async">',
    '<p class="list-pages__meta"><time class="list-pages__date" datetime="2026-05-01">May 1, 2026</time></p>',
    '<h3 class="list-pages__title"><a href="/blog/a/">Alpha</a></h3>',
    '<p class="list-pages__summary">About Alpha</p>',
    '</li>',
    '</ul>',
  ].join('\n'));
});

test('list-pages (teasers): each page renders as a teaser', () => {
  const out = resolveListPages(listing([[text('blog')], [text('limit'), text('1')]], ['teasers']), siteMap, '/', summaries);
  const html = renderBlock(out.regions[0].blocks[0]);
  assert.match(html, /^<ul class="list-pages list-pages--teasers teasers">\n<li class="list-pages__item">\n<div class="teaser">/);
  assert.match(html, /<h3 class="teaser__title"><a href="\/blog\/a\/">Alpha<\/a><\/h3>/);
});

const tagged = (path, title, date, tags) => ({ fileId: `ID${path}`, path, title, date, description: null, image: null, tags: tags.map((label) => ({ key: label.toLowerCase().replace(/\s+/g, '-'), label })) });
const tagSite = {
  pages: ['/trips/', '/trips/a/', '/trips/b/', '/trips/c/', '/mag/d/'].map((path) => ({ fileId: `ID${path}`, path, slug: path })),
};
const tagSummaries = new Map([
  tagged('/trips/', 'Trips', '2026-01-01', []),
  tagged('/trips/a/', 'Alpha', '2026-05-01', ['Climbing', 'Rock Climbing']),
  tagged('/trips/b/', 'Bravo', '2026-06-01', ['Cycling']),
  tagged('/trips/c/', 'Charlie', '2026-04-01', ['rock climbing', 'Cycling']),
  tagged('/mag/d/', 'Delta', '2026-07-01', ['Climbing', 'Rock Climbing']),
].map((s) => [s.fileId, s]));

test('list-pages: a tag row keeps pages with that tag, compared normalized', () => {
  const out = resolveListPages(listing([[text('trips')], [text('tag'), text('Rock Climbing')]]), tagSite, '/', tagSummaries);
  assert.deepStrictEqual(titles(out), ['Alpha', 'Charlie']);
  assert.deepStrictEqual(out.regions[0].blocks[0].meta.map((m) => m.tags.map((t) => t.key)), [['climbing', 'rock-climbing'], ['rock-climbing', 'cycling']]);
});

test('list-pages (related): pages sharing tags with this one, most shared first, then newest', () => {
  const out = resolveListPages(listing([], ['related']), tagSite, '/trips/a/', tagSummaries);
  assert.deepStrictEqual(titles(out), ['Delta', 'Charlie']);
  const limited = resolveListPages(listing([[text('limit'), text('1')]], ['related']), tagSite, '/trips/a/', tagSummaries);
  assert.deepStrictEqual(titles(limited), ['Delta']);
});

test('list-pages (dates): each item shows its date in the site language', () => {
  const { createTranslator } = require('../i18n');
  const { CATALOGS } = require('../locales');
  const out = resolveListPages(listing([[text('blog')], [text('limit'), text('1')]], ['dates']), siteMap, '/', summaries);
  const en = renderBlock(out.regions[0].blocks[0], { t: createTranslator({ catalogs: CATALOGS, locale: 'en' }) });
  assert.match(en, /<li class="list-pages__item"><a href="\/blog\/a\/">Alpha<\/a> <time class="list-pages__date" datetime="2026-05-01">May 1, 2026<\/time><\/li>/);
  const pt = renderBlock(out.regions[0].blocks[0], { t: createTranslator({ catalogs: CATALOGS, locale: 'pt-BR' }) });
  assert.match(pt, /datetime="2026-05-01">1 de mai\. de 2026<\/time>/);
});

test('list-pages (cards, filter): items carry their tags and the list carries labels and texts', () => {
  const { createTranslator } = require('../i18n');
  const { CATALOGS } = require('../locales');
  const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });
  const out = resolveListPages(listing([[text('trips')]], ['cards', 'filter']), tagSite, '/', tagSummaries);
  const html = renderBlock(out.regions[0].blocks[0], { t });
  assert.match(html, /^<ul class="list-pages list-pages--cards cards list-pages--filter filter" data-filter data-tag-labels="\{&quot;climbing&quot;:&quot;Climbing&quot;,&quot;rock-climbing&quot;:&quot;Rock Climbing&quot;,&quot;cycling&quot;:&quot;Cycling&quot;\}" data-messages="[^"]+">/);
  assert.match(html, /<li class="list-pages__item" data-tags="climbing rock-climbing">/);
  assert.match(html, /<p class="list-pages__meta"><span class="list-pages__kicker">Climbing<\/span>(<time[^>]*>[^<]*<\/time>)?<\/p>/, 'the first tag above the title');
});

test('list-pages (cards): the whole card is clickable through the title link', () => {
  const { css } = require('./list-pages');
  assert.match(css, /\.list-pages--cards \.list-pages__item \{ position: relative; \}/);
  assert.match(css, /\.list-pages--cards \.list-pages__title a::after \{ content: ""; position: absolute; inset: 0; \}/);
});

test('list-pages: in a language, folders are read in it and the related list stays in it', () => {
  const map = { pages: [...siteMap.pages, page('/pt-br/blog/', 'Blog PT', '2026-01-01'), page('/pt-br/blog/x/', 'Xis', '2026-02-01'), page('/pt-br/blog/y/', 'Ípsilon', '2026-02-02')] };
  const sums = new Map(map.pages.map((p) => [p.fileId, { fileId: p.fileId, path: p.path, title: p.title, tags: ['t'] }]));
  const pt = { prefix: '/pt-br/', has: (path) => path.startsWith('/pt-br/') };
  assert.deepStrictEqual(titles(resolveListPages(listing([[text('blog')]]), map, '/pt-br/', sums, pt)), ['Xis', 'Ípsilon']);
  const related = resolveListPages(listing([], ['related']), map, '/pt-br/blog/x/', sums, pt);
  assert.ok(titles(related).every((title) => ['Blog PT', 'Ípsilon'].includes(title)), 'no page of another language');
  const en = { prefix: '/', has: (path) => !path.startsWith('/pt-br/') };
  assert.ok(!titles(resolveListPages(listing([], ['related']), map, '/blog/a/', sums, en)).includes('Xis'));
});
