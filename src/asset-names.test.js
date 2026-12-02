'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { imageCell, assetImageFields } = require('./asset-names');

const assets = { 'magazine/ski-touring': { fileId: 'ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx' } };

test('imageCell: an asset by name, a Drive link or an https address; anything else is empty', () => {
  assert.deepStrictEqual(imageCell('ski-touring.jpg', 'Ski', assets), { kind: 'image', src: 'cms-ref:ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', alt: 'Ski' });
  assert.deepStrictEqual(imageCell('https://x.example/a.png', '', assets), { kind: 'image', src: 'https://x.example/a.png', alt: '' });
  assert.deepStrictEqual(imageCell('nothing', '', assets), { kind: 'empty' });
  assert.deepStrictEqual(imageCell('', '', assets), { kind: 'empty' });
});

test('assetImageFields: an image field holding a link to an asset, or an asset\'s name, shows that asset; an external https link shows that image; other cells stay', () => {
  const fields = [{ name: 'image', kind: 'image' }, { name: 'caption', kind: 'text' }];
  const link = { kind: 'link', href: 'https://drive.google.com/open?id=ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', fileId: 'ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', text: 'Skis' };
  const rows = assetImageFields([[link, { kind: 'text', text: 'ski-touring' }], [{ kind: 'text', text: 'ski-touring' }], [{ kind: 'link', href: 'https://x.example/a.jpg', text: 'x' }], [{ kind: 'link', href: 'mailto:a@b.c', text: 'm' }], [{ kind: 'image', src: 'S' }]], fields, assets);
  assert.deepStrictEqual(rows, [
    [{ kind: 'image', src: 'cms-ref:ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', alt: 'Skis' }, { kind: 'text', text: 'ski-touring' }],
    [{ kind: 'image', src: 'cms-ref:ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', alt: '' }],
    [{ kind: 'image', src: 'https://x.example/a.jpg', alt: 'x' }],
    [{ kind: 'link', href: 'mailto:a@b.c', text: 'm' }],
    [{ kind: 'image', src: 'S' }],
  ]);
  assert.strictEqual(assetImageFields(rows, [], assets), rows);
});

test('assetImageFields: a link to a Drive file that is no asset, such as a page\'s Doc, stays a link (a teaser of that page)', () => {
  const page = { kind: 'link', href: 'https://docs.google.com/document/d/PAGE_DOC_xxxxxxxxxxxxxxxxxxxxxx/edit', fileId: 'PAGE_DOC_xxxxxxxxxxxxxxxxxxxxxx', text: 'Full article' };
  assert.deepStrictEqual(assetImageFields([[page]], [{ name: 'image', kind: 'image' }], assets), [[page]]);
});

test('assetImageFields: a keyed component (key | value) reads its image field by key; a loose outside link stays a link', () => {
  const fields = [{ name: 'photo', kind: 'image' }, { name: 'name', kind: 'text' }, { name: 'link', kind: 'link' }];
  const asset = { kind: 'link', href: 'https://drive.google.com/open?id=ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', fileId: 'ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', text: 'Skis' };
  const social = { kind: 'link', href: 'https://www.instagram.com/', text: 'Instagram' };
  const rows = [
    [{ kind: 'text', text: 'Photo' }, { kind: 'text', text: 'ski-touring' }],
    [{ kind: 'text', text: 'name' }, { kind: 'text', text: 'photo' }],
    [social],
    [asset],
  ];
  assert.deepStrictEqual(assetImageFields(rows, fields, assets, 'keyed'), [
    [{ kind: 'text', text: 'Photo' }, { kind: 'image', src: 'cms-ref:ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', alt: '' }],
    [{ kind: 'text', text: 'name' }, { kind: 'text', text: 'photo' }],
    [social],
    [{ kind: 'image', src: 'cms-ref:ASSET_SKI_xxxxxxxxxxxxxxxxxxxxxx', alt: 'Skis' }],
  ]);
});
