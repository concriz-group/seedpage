'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { robotsTxt, llmsTxt, llmsFullTxt, sitemapXml, mergeSitemaps } = require('./site-files');

test('robotsTxt: every crawler allowed, the sitemap at its absolute address', () => {
  assert.strictEqual(robotsTxt('https://senda.com'), 'User-agent: *\nAllow: /\n\nSitemap: https://senda.com/sitemap.xml\n');
});

test('llmsTxt: the site name, its summary and each page as a link with its description', () => {
  const txt = llmsTxt({
    name: 'Senda',
    summary: 'Walks in\nthe hills.',
    address: 'https://senda.example',
    sections: [{ title: null, pages: [{ path: '/', title: 'Home', description: 'Start here' }, { path: '/trails/', title: 'Trails [all]', description: '' }] }],
  });
  assert.strictEqual(txt, '# Senda\n\n> Walks in the hills.\n\n- [Home](https://senda.example/): Start here\n- [Trails (all)](https://senda.example/trails/)\n');
});

test('llmsTxt: a section per language, and no summary when there is none', () => {
  const txt = llmsTxt({
    name: 'Senda',
    summary: '',
    address: 'https://senda.example',
    sections: [{ title: 'English', pages: [{ path: '/en/', title: 'Home' }] }, { title: 'português', pages: [{ path: '/pt-br/', title: 'Início' }] }],
  });
  assert.strictEqual(txt, '# Senda\n\n## English\n\n- [Home](https://senda.example/en/)\n\n## português\n\n- [Início](https://senda.example/pt-br/)\n');
});

test('mergeSitemaps: the pages of a site served under another are added to its sitemap', () => {
  const gallery = sitemapXml([{ address: '/', modifiedTime: '2026-09-14' }], 'https://demo.example');
  const library = sitemapXml([{ address: '/', modifiedTime: '2026-09-14' }, { address: '/button/', modifiedTime: '2026-09-15' }], 'https://demo.example/library');
  const merged = mergeSitemaps(gallery, library);
  assert.deepStrictEqual(merged.match(/<loc>[^<]*<\/loc>/g), ['<loc>https://demo.example/</loc>', '<loc>https://demo.example/library/</loc>', '<loc>https://demo.example/library/button/</loc>']);
  assert.match(merged, /^<\?xml[^]*<\/urlset>$/);
  assert.strictEqual(merged.match(/<urlset/g).length, 1);
});

test('llmsFullTxt: each page with its address, description and text', () => {
  const txt = llmsFullTxt({
    name: 'Senda',
    summary: 'Walks in the hills.',
    address: 'https://senda.example/',
    sections: [{ title: null, pages: [{ path: '/', title: 'Home', description: 'Start\nhere', text: 'Welcome. Three trails.' }, { path: '/trails/', title: 'Trails', text: '' }] }],
  });
  assert.strictEqual(txt, [
    '# Senda', '', '> Walks in the hills.', '',
    '## Home', '', 'Source: https://senda.example/', '', 'Start here', '', 'Welcome. Three trails.', '',
    '## Trails', '', 'Source: https://senda.example/trails/', '',
  ].join('\n'));
});

test('llmsFullTxt: a section per language, its pages one level down', () => {
  const txt = llmsFullTxt({
    name: 'Senda',
    address: 'https://senda.example',
    sections: [{ title: 'English', pages: [{ path: '/en/', title: 'Home', text: 'Hello' }] }, { title: 'Português', pages: [{ path: '/pt-br/', title: 'Início', text: 'Olá' }] }],
  });
  assert.strictEqual(txt, [
    '# Senda', '',
    '## English', '', '### Home', '', 'Source: https://senda.example/en/', '', 'Hello', '',
    '## Português', '', '### Início', '', 'Source: https://senda.example/pt-br/', '', 'Olá', '',
  ].join('\n'));
});
