'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { prepareTree } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');
const { createTranslator } = require('../i18n');
const { CATALOGS } = require('../locales');

const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });
const page = { url: 'https://senda.example/magazine/surf/', title: 'Surf & Snow' };
const text = (s) => ({ kind: 'richtext', html: `<p>${s}</p>`, text: s });

test('share: default networks with the encoded page address and title', () => {
  const html = renderBlock({ type: 'share', variants: [], rows: [] }, { t, page });
  assert.match(html, /^<div class="share" role="group" aria-label="Share this page">/);
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(hrefs, [
    'mailto:?subject=Surf%20%26%20Snow&amp;body=https%3A%2F%2Fsenda.example%2Fmagazine%2Fsurf%2F',
    'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fsenda.example%2Fmagazine%2Fsurf%2F',
    'https://x.com/intent/post?url=https%3A%2F%2Fsenda.example%2Fmagazine%2Fsurf%2F&amp;text=Surf%20%26%20Snow',
    'https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fsenda.example%2Fmagazine%2Fsurf%2F',
  ]);
  assert.match(html, /<a class="share__link" href="[^"]+" data-network="facebook" aria-label="Share on Facebook">Facebook<\/a>/);
  assert.doesNotMatch(html, /<script/);
});

test('share: a networks row picks and orders networks; unknown names warn', () => {
  const block = { type: 'share', variants: [], rows: [[text('networks'), text('WhatsApp, email, myspace')]] };
  const tree = prepareTree({ regions: [{ name: 'main', blocks: [block] }], warnings: [] });
  assert.deepStrictEqual(tree.warnings, [{ code: 'unknown_share_network', network: 'myspace' }]);
  const html = renderBlock(tree.regions[0].blocks[0], { t, page });
  assert.deepStrictEqual([...html.matchAll(/data-network="(\w+)"/g)].map((m) => m[1]), ['whatsapp', 'email']);
  assert.match(html, /href="https:\/\/wa\.me\/\?text=Surf%20%26%20Snow%20https%3A%2F%2Fsenda\.example%2Fmagazine%2Fsurf%2F"/);
});

test('share: without a site domain it renders nothing', () => {
  assert.strictEqual(renderBlock({ type: 'share', variants: [], rows: [] }, { t, page: { url: null, title: 'x' } }), '');
});

test('share: one row per link, with its own label and icon; other networks by a share address with {url} and {title}', () => {
  const img = { kind: 'image', src: 'https://drive.google.com/file/d/F1/view', alt: '' };
  const link = { kind: 'link', text: 'Mastodon', href: 'https://share.example/?u={url}&t={title}' };
  const block = { type: 'share', variants: [], rows: [[text('Facebook')], [text('email'), text('Mail us'), img], [text('other'), text('Mastodon'), { kind: 'empty' }, link], [text('other'), text('Broken')], [text('myspace')]] };
  const tree = prepareTree({ regions: [{ name: 'main', blocks: [block] }], warnings: [] });
  assert.deepStrictEqual(tree.warnings, [{ code: 'unknown_share_network', network: 'other' }, { code: 'unknown_share_network', network: 'myspace' }]);
  const html = renderBlock(tree.regions[0].blocks[0], { t, page });
  assert.deepStrictEqual([...html.matchAll(/data-network="(\w+)"/g)].map((m) => m[1]), ['facebook', 'email', 'other']);
  assert.match(html, /class="share__link share__link--icon" href="mailto:[^"]+" data-network="email" aria-label="Share on Mail us"><img class="share__icon" src="https:\/\/drive\.google\.com\/file\/d\/F1\/view" alt=""><\/a>/);
  assert.match(html, /href="https:\/\/share\.example\/\?u=https%3A%2F%2Fsenda\.example%2Fmagazine%2Fsurf%2F&amp;t=Surf%20%26%20Snow" data-network="other" aria-label="Share on Mastodon">Mastodon<\/a>/);
});
