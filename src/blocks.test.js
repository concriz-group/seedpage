'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { renderBlock } = require('./render-blocks');
const { resolveListPages } = require('./resolve-components');

const cellText = (text) => ({ kind: 'richtext', html: `<p>${text}</p>`, text });
const cellLink = (href, text = 'link') => ({ kind: 'link', href, text });
const cellImg = (src) => ({ kind: 'image', src, alt: 'foto' });
const block = (type, rows, variants = []) => ({ type, variants, rows });

test('video: YouTube becomes a nocookie embed', () => {
  const html = renderBlock(
    block('video', [[cellLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), cellText('Título')]])
  );
  assert.match(html, /src="https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ"/);
  assert.match(html, /title="Título"/);
});

test('video: short youtu.be works too', () => {
  const html = renderBlock(block('video', [[cellLink('https://youtu.be/abcdefghijk')]]));
  assert.match(html, /embed\/abcdefghijk/);
});

test('video: Vimeo becomes a player', () => {
  const html = renderBlock(block('video', [[cellLink('https://vimeo.com/123456789')]]));
  assert.match(html, /player\.vimeo\.com\/video\/123456789/);
});

test('video: unknown provider yields no iframe', () => {
  const html = renderBlock(block('video', [[cellLink('https://site-aleatorio.com/v/1')]]));
  assert.ok(!html.includes('<iframe'));
  assert.match(html, /unknown provider/);
});

test('embed: host outside the allowlist is blocked', () => {
  const html = renderBlock(block('embed', [[cellLink('https://evil.example.com/tracker')]]));
  assert.ok(!html.includes('<iframe'));
  assert.match(html, /embed blocked/);
});

test('embed: plain http is rejected even for an allowed host', () => {
  const html = renderBlock(block('embed', [[cellLink('http://www.google.com/maps')]]));
  assert.ok(!html.includes('<iframe'));
});

test('embed: allowed host yields a sandboxed iframe', () => {
  const html = renderBlock(
    block('embed', [[cellLink('https://www.google.com/maps/embed?pb=abc'), cellText('Mapa')]])
  );
  assert.match(html, /<iframe/);
  assert.match(html, /sandbox="allow-scripts/);
  assert.match(html, /title="Mapa"/);
});

test('embed: invalid URL does not throw', () => {
  const html = renderBlock(block('embed', [[cellText('isso nao e uma url')]]));
  assert.ok(!html.includes('<iframe'));
});

test('table: first row becomes a header with scope', () => {
  const html = renderBlock(
    block(
      'table',
      [
        [cellText('Produto'), cellText('Preço')],
        [cellText('Ração'), cellText('R$ 189,00')],
      ],
      ['striped']
    )
  );
  assert.match(html, /<th scope="col">/);
  assert.match(html, /<div class="table table--striped striped">\s*<table class="table__grid">/);
  assert.match(html, /<tbody>/);
});

test('table: the component root scrolls; the grid is its part', () => {
  const html = renderBlock(block('table', [[cellText('a')], [cellText('b')]]));
  assert.match(html, /^<div class="table">\n<table class="table__grid">/);
});

test('gallery: ignores non-image cells', () => {
  const html = renderBlock(
    block('gallery', [[cellImg('/a.webp'), cellText('legenda'), cellImg('/b.webp')]])
  );
  assert.strictEqual((html.match(/<li>/g) || []).length, 2);
});

test('image: caption becomes figcaption; no caption leaves no empty tag', () => {
  const withCaption = renderBlock(block('image', [[cellImg('/a.webp'), cellText('Foto do produto')]]));
  assert.match(withCaption, /<figcaption>/);

  const withoutCaption = renderBlock(block('image', [[cellImg('/a.webp'), { kind: 'empty' }]]));
  assert.ok(!withoutCaption.includes('figcaption'));
});

test('accordion: uses details/summary, no JS', () => {
  const html = renderBlock(
    block('accordion', [
      [cellText('Pergunta 1'), cellText('Resposta 1')],
      [cellText('Pergunta 2'), cellText('Resposta 2')],
    ])
  );
  assert.strictEqual((html.match(/<details>/g) || []).length, 2);
  assert.match(html, /<summary>Pergunta 1<\/summary>/);
  assert.ok(!html.includes('<script'));
});

const siteMap = {
  pages: [
    { fileId: '1', path: '/', slug: 'index', title: 'Início' },
    { fileId: '2', path: '/blog/', slug: 'index', title: 'Blog' },
    { fileId: '3', path: '/blog/post-a/', slug: 'post-a', title: 'Primeiro post' },
    { fileId: '4', path: '/blog/post-b/', slug: 'post-b', title: 'Segundo post' },
    { fileId: '5', path: '/contato/', slug: 'contato', title: 'Contato' },
  ],
};

const treeListing = (arg) => ({
  regions: [
    {
      name: 'main',
      blocks: [{ type: 'list-pages', variants: [], rows: arg ? [[{ kind: 'richtext', text: arg }]] : [] }],
    },
  ],
  warnings: [],
});

test('list-pages: lists pages under the prefix, excluding the index', () => {
  const out = resolveListPages(treeListing('blog'), siteMap, '/blog/');
  const rows = out.regions[0].blocks[0].rows;
  assert.deepStrictEqual(rows.map((r) => r[0].text), ['Primeiro post', 'Segundo post']);
});

test('list-pages: without an argument uses the page folder', () => {
  const out = resolveListPages(treeListing(null), siteMap, '/blog/');
  assert.strictEqual(out.regions[0].blocks[0].rows.length, 2);
});

test('list-pages: empty folder warns instead of a silent empty list', () => {
  const out = resolveListPages(treeListing('missing'), siteMap, '/');
  assert.ok(out.warnings.some((w) => w.code === 'empty_list_pages'));
});

test('list-pages: renders links with the page title', () => {
  const out = resolveListPages(treeListing('blog'), siteMap, '/blog/');
  const html = renderBlock(out.regions[0].blocks[0]);
  assert.match(html, /<a href="\/blog\/post-a\/">Primeiro post<\/a>/);
});

test('list-pages: no results renders no empty list', () => {
  const html = renderBlock({ type: 'list-pages', variants: [], rows: [] });
  assert.ok(!html.includes('<ul'));
});

const { createTranslator } = require('./i18n');

const uiCatalogs = {
  en: {
    messages: {
      'site.search.label': 'Search label',
      'site.search.placeholder': 'Search placeholder',
      'site.search.submit': 'Go <now> & "fast"',
      'site.search.results': { one: '{count} hit', other: '{count} hits' },
      'site.search.noResults': 'Nothing for "{query}".',
      'site.search.loadError': 'Search failed.',
      'site.video.defaultTitle': 'A video',
      'site.embed.defaultTitle': 'Some embed',
    },
  },
};
const uiT = createTranslator({ catalogs: uiCatalogs, locale: 'en' });

test('search: label, placeholder and submit come from the translator, escaped', () => {
  const html = renderBlock(block('search', []), { t: uiT });
  assert.match(html, /<label class="visually-hidden" for="q">Search label<\/label>/);
  assert.match(html, /placeholder="Search placeholder"/);
  assert.match(html, /<button type="submit" class="button">Go &lt;now&gt; &amp; &quot;fast&quot;<\/button>/);
});

test('search: a placeholder given in the block still wins', () => {
  const html = renderBlock(block('search', [[cellText('Buscar ração')]]), { t: uiT });
  assert.match(html, /placeholder="Buscar ração"/);
  assert.match(html, /for="q">Buscar ração<\/label>/);
});

test('search: client messages travel as an escaped data attribute', () => {
  const html = renderBlock(block('search', []), { t: uiT });
  const attr = html.match(/data-messages="([^"]*)"/);
  assert.ok(attr, 'data-messages present');
  assert.ok(!attr[1].includes('"'));
  const decoded = JSON.parse(attr[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  assert.deepStrictEqual(decoded, {
    results: { one: '{count} hit', other: '{count} hits' },
    noResults: 'Nothing for "{query}".',
    loadError: 'Search failed.',
  });
});

test('video and embed: default titles come from the translator', () => {
  const video = renderBlock(block('video', [[cellLink('https://youtu.be/abcdefghijk')]]), { t: uiT });
  assert.match(video, /title="A video"/);
  const embed = renderBlock(block('embed', [[cellLink('https://www.google.com/maps/embed?pb=1')]]), { t: uiT });
  assert.match(embed, /title="Some embed"/);
});

test('blocks: text from a Doc link cannot inject markup', () => {
  const html = renderBlock(block('cta', [[cellText('Hi'), { kind: 'link', href: '/a/', text: '<img src=x onerror=alert(1)>' }]]));
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('blocks: accordion questions and listed page titles are escaped', () => {
  const acc = renderBlock(block('accordion', [[{ kind: 'richtext', html: '', text: '<b>Q</b>' }, cellText('A')]]));
  assert.match(acc, /<summary>&lt;b&gt;Q&lt;\/b&gt;<\/summary>/);
  const list = renderBlock(block('list-pages', [[
    { kind: 'link', href: '/a/', text: '<i>T</i>' },
    { kind: 'richtext', text: '<u>D</u>' },
  ]]));
  assert.match(list, />&lt;i&gt;T&lt;\/i&gt;<\/a>/);
  assert.match(list, /&lt;u&gt;D&lt;\/u&gt;/);
});
