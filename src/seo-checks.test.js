'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { pageSeoWarnings, duplicateTitles } = require('./seo-checks');

test('pageSeoWarnings: a missing description, a title over 60 and a description over 160 characters', () => {
  assert.deepStrictEqual(pageSeoWarnings({ title: 'A', description: 'B' }), []);
  assert.deepStrictEqual(pageSeoWarnings({ title: 'x'.repeat(61), description: 'y'.repeat(161) }), [
    { code: 'long_title', length: 61, max: 60 },
    { code: 'long_description', length: 161, max: 160 },
  ]);
  assert.deepStrictEqual(pageSeoWarnings({ title: 'A' }), [{ code: 'missing_description' }]);
});

test('duplicateTitles: titles shared by several pages, ignoring case and spaces, with their paths', () => {
  const pages = [
    { path: '/a/', title: 'Trips' },
    { path: '/b/', title: ' trips ' },
    { path: '/c/', title: 'Other' },
    { path: '/d/', title: '' },
    { path: '/e/', title: '' },
  ];
  assert.deepStrictEqual(duplicateTitles(pages), [{ code: 'duplicate_title', title: 'Trips', paths: ['/a/', '/b/'] }]);
});

test('duplicateTitles: the same title in two languages is no duplicate', () => {
  const { duplicateTitles } = require('./seo-checks');
  assert.deepStrictEqual(duplicateTitles([{ path: '/menu/', title: 'Menu', language: 'en' }, { path: '/pt-br/menu/', title: 'Menu', language: 'pt-BR' }]), []);
  assert.strictEqual(duplicateTitles([{ path: '/a/', title: 'Menu', language: 'en' }, { path: '/b/', title: 'menu', language: 'en' }]).length, 1);
});

test('missingAlt: an image without a description, or described only by its file name', () => {
  const { missingAlt } = require('./seo-checks');
  assert.deepStrictEqual(missingAlt([{ src: 'https://x/a', alt: '' }, { src: 'https://x/b', alt: 'hero.JPG' }, { src: 'https://x/c', alt: 'A surfer at dawn' }, { src: 'https://x/d', alt: '  ' }, { src: 'https://x/e', alt: 'A dialog naming the file team.jpg' }]), [
    { code: 'missing_alt', image: 'https://x/a' },
    { code: 'missing_alt', image: 'hero.JPG' },
    { code: 'missing_alt', image: 'https://x/d' },
  ]);
});

test('brokenInternalLinks: a site address no page or published file has; anchors, queries, files and full addresses pass', () => {
  const { brokenInternalLinks } = require('./seo-checks');
  const pages = new Set(['/', '/en/', '/en/guide/']);
  const links = ['/en/guide/', '/en/guide/#install', '/en/guide?x=1', '/en/nowhere/', '/en/guide', '/assets/img/a.webp', '/data/menu.json', '/sitemap.xml', '#top', 'https://other.org/', 'https://senda.com/en/', 'https://senda.com/en/gone/', 'mailto:a@b.c', '/en/nowhere/'];
  // a full address, even on the site's own domain, may be served by something else there
  assert.deepStrictEqual(brokenInternalLinks(links, pages), [{ code: 'broken_internal_link', href: '/en/nowhere/' }]);
});
