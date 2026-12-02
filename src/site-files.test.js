'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { robotsTxt, llmsTxt } = require('./site-files');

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
