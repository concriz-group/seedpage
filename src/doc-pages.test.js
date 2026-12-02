'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { driveLinks } = require('./doc-pages');
const { refUrl } = require('./doc-content');

test('driveLinks: a reference of the store becomes a Drive link in a Doc; other values stay', () => {
  const ref = refUrl('1AbCdEfGhIjKlMnOp');
  assert.deepStrictEqual(driveLinks({ text: 'Logo', href: ref }), { text: 'Logo', href: 'https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp' });
  assert.deepStrictEqual(driveLinks([{ text: 'a', href: 'https://example.com/' }, { text: 'b' }]), [{ text: 'a', href: 'https://example.com/' }, { text: 'b' }]);
  assert.strictEqual(driveLinks('plain'), 'plain');
  assert.deepStrictEqual(driveLinks({ image: 'https://x/y.png' }), { image: 'https://x/y.png' });
});
