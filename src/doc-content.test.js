'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { refUrl, fileIdFromUrl } = require('./doc-content');

test('refUrl and fileIdFromUrl: a file of any store named by its id, read back as Drive links are', () => {
  assert.strictEqual(refUrl('content/pages/en/Ração Premium.json'), 'cms-ref:content%2Fpages%2Fen%2FRa%C3%A7%C3%A3o%20Premium.json');
  assert.strictEqual(fileIdFromUrl(refUrl('content/pages/en/Ração Premium.json')), 'content/pages/en/Ração Premium.json');
  assert.strictEqual(fileIdFromUrl('https://docs.google.com/document/d/1AbCdEfGhIjKl/edit'), '1AbCdEfGhIjKl');
  assert.strictEqual(fileIdFromUrl('cms-ref:%E0%A4%A'), null);
  assert.strictEqual(fileIdFromUrl('see cms-ref:x'), null);
  assert.strictEqual(fileIdFromUrl(null), null);
});

test('a link whose words are styled apart is one link', () => {
  const { parseDocBlocks } = require('./doc-blocks');
  const b = require('../fixtures/docs-builder');
  const doc = b.doc('D', 'd', [b.p([b.t('see '), b.t('our ', { link: 'https://x.example/' }), b.t('hours', { link: 'https://x.example/', italic: true }), b.t(' or ', {}), b.t('here', { link: 'https://y.example/' })])]);
  assert.strictEqual(parseDocBlocks(doc).blocks[0].html, '<p>see <a href="https://x.example/">our <em>hours</em></a> or <a href="https://y.example/">here</a></p>');
});
