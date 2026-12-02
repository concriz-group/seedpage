'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { faviconOf, defaultFavicon, shareImageSource, shareImageUrl, logoCell } = require('./site-head');

const ASSETS = {
  favicon: { fileId: 'FAV', name: 'favicon.png', address: '/assets/favicon.png', md5Checksum: 'm1' },
  logo: { fileId: 'LOGO', name: 'logo.svg', address: '/assets/logo.svg' },
  og: { fileId: 'OG', name: 'og.jpg', address: '/assets/og.jpg' },
};
const props = (ogImage = '') => ({ ogImage });

test('faviconOf: content/assets/favicon.png or .ico becomes /favicon.<ext>; other types are refused', () => {
  assert.deepStrictEqual(faviconOf(ASSETS), { favicon: { href: '/favicon.png', type: 'image/png', fileId: 'FAV', stamp: 'm1' }, warnings: [] });
  assert.strictEqual(faviconOf({ favicon: { fileId: 'I', name: 'favicon.ico', address: '/assets/favicon.ico', modifiedTime: 't' } }).favicon.stamp, 't');
  assert.deepStrictEqual(faviconOf({ favicon: { fileId: 'S', name: 'favicon.svg', address: '/assets/favicon.svg' } }), { favicon: null, warnings: [{ code: 'invalid_favicon', favicon: 'favicon.svg' }] });
  assert.deepStrictEqual(faviconOf({}), { favicon: null, warnings: [] });
});

test('defaultFavicon: the site name\'s initial on the theme\'s primary color, inside the page', () => {
  const { href, type } = defaultFavicon('clear Accounts', { 'color-primary': '#2f6b55' });
  assert.strictEqual(type, 'image/svg+xml');
  const svg = decodeURIComponent(href.replace('data:image/svg+xml,', ''));
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32">/);
  assert.match(svg, /fill="#2f6b55"/);
  assert.match(svg, />C<\/text>/);
});

test('defaultFavicon: a name starting with a symbol is escaped, a color that is not hex is not used', () => {
  const svg = decodeURIComponent(defaultFavicon('<Shop>', { 'color-primary': 'url(x)' }).href.replace('data:image/svg+xml,', ''));
  assert.match(svg, />&lt;<\/text>/);
  assert.match(svg, /fill="#245b3a"/);
  assert.match(decodeURIComponent(defaultFavicon('', {}).href), /fill="#245b3a"[^]*><\/text>/);
});

test('shareImageSource: og_image, else the first image of the Doc, else the site default', () => {
  const first = { images: [{ src: 'https://lh3.example/a', alt: 'A' }] };
  assert.deepStrictEqual(shareImageSource(props('og.jpg'), first, ASSETS), { kind: 'image', src: 'cms-ref:OG', alt: '' });
  assert.deepStrictEqual(shareImageSource(props('https://cdn.example/x.jpg'), first, ASSETS).src, 'https://cdn.example/x.jpg');
  assert.deepStrictEqual(shareImageSource(props(), first, ASSETS), { kind: 'image', src: 'https://lh3.example/a', alt: 'A' });
  assert.deepStrictEqual(shareImageSource(props('nothing'), { images: [] }, ASSETS, 'og.jpg').src, 'cms-ref:OG');
  assert.strictEqual(shareImageSource(props(), { images: [] }, ASSETS, 'missing'), null);
  assert.strictEqual(shareImageSource(props(), {}, ASSETS), null);
});

test('logoCell: the site\'s logo setting, else content/assets/logo.*, else none', () => {
  assert.deepStrictEqual(logoCell('og.jpg', ASSETS, 'Senda'), { kind: 'image', src: 'cms-ref:OG', alt: 'Senda' });
  assert.deepStrictEqual(logoCell('', ASSETS, 'Senda'), { kind: 'image', src: 'cms-ref:LOGO', alt: 'Senda' });
  assert.deepStrictEqual(logoCell('https://cdn.example/l.png', {}, 'S').src, 'https://cdn.example/l.png');
  assert.strictEqual(logoCell('', {}, 'S'), null);
  assert.strictEqual(logoCell('nope', {}, 'S'), null);
});

test('shareImageUrl: published through the image pipeline under the site address; without it only public addresses', async () => {
  const pipeline = { processImage: async (cell) => (cell.src === 'bad' ? null : { src: '/assets/img/abc-1600.webp' }) };
  assert.strictEqual(await shareImageUrl({ src: 'x' }, { assetPipeline: pipeline, address: 'https://s.example/b' }), 'https://s.example/b/assets/img/abc-1600.webp');
  assert.strictEqual(await shareImageUrl({ src: 'bad' }, { assetPipeline: pipeline, address: 'https://s.example' }), null);
  assert.strictEqual(await shareImageUrl({ src: 'x' }, { assetPipeline: pipeline, address: '' }), null);
  assert.strictEqual(await shareImageUrl({ src: 'https://cdn.example/a.jpg' }, { assetPipeline: null, address: '' }), 'https://cdn.example/a.jpg');
  assert.strictEqual(await shareImageUrl({ src: 'https://drive.google.com/file/d/F1234567890/view' }, { assetPipeline: null, address: 'https://s.example' }), null);
  assert.strictEqual(await shareImageUrl(null, { assetPipeline: pipeline, address: 'https://s.example' }), null);
  const sized = { processImage: async (cell, { width }) => ({ src: `/assets/img/abc-${width}.webp` }) };
  assert.strictEqual(await shareImageUrl({ src: 'x' }, { assetPipeline: sized, address: 'https://s.example', width: 512 }), 'https://s.example/assets/img/abc-512.webp', 'a logo asked at a width');
  const shared = { processImage: async (cell, options) => ({ src: options.share ? '/assets/img/abc-share.jpg' : '/assets/img/abc-1600.webp' }) };
  assert.strictEqual(await shareImageUrl({ src: 'x' }, { assetPipeline: shared, address: 'https://s.example', share: true }), 'https://s.example/assets/img/abc-share.jpg', 'a share image');
});
