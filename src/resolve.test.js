'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { resolveLinks, assetRefs } = require('./resolve');

const DOC = (id) => `https://docs.google.com/document/d/${id}/edit`;
const BY_ID = {
  PAGE_xxxxxxxxxx: { kind: 'page', path: '/about/' },
  ASSET_xxxxxxxxx: { kind: 'asset', path: '/assets/a.png' },
  FRAG_xxxxxxxxxx: { kind: 'fragment', name: 'footer' },
};
const tree = (blocks) => ({ regions: [{ name: 'page', blocks }], warnings: [] });

test('resolveLinks: Drive links in text, link cells, rich cells, menus and nested blocks lead to site addresses', () => {
  const out = resolveLinks(
    tree([
      { type: 'text', html: `<p><a href="${DOC('PAGE_xxxxxxxxxx')}">About</a> <a href="https://x.example/">x</a></p>` },
      { type: 'teaser', rows: [[{ kind: 'link', href: DOC('PAGE_xxxxxxxxxx'), text: 'Go' }, { kind: 'richtext', html: `<a href="${DOC('ASSET_xxxxxxxxx')}">file</a>` }, { kind: 'image', src: 'x' }]] },
      { type: 'nav', items: [{ text: 'A', href: DOC('PAGE_xxxxxxxxxx'), children: [{ text: 'B', href: '/b/' }] }] },
      { type: 'container', resolved: { blocks: [{ type: 'text', html: `<a href="${DOC('PAGE_xxxxxxxxxx')}">in</a>` }] } },
      { type: 'separator' },
    ]),
    BY_ID
  );
  const [text, teaser, nav, container] = out.regions[0].blocks;
  assert.strictEqual(text.html, '<p><a href="/about/">About</a> <a href="https://x.example/">x</a></p>');
  assert.deepStrictEqual(teaser.rows[0][0], { kind: 'link', href: '/about/', text: 'Go', resolved: true });
  assert.strictEqual(teaser.rows[0][1].html, '<a href="/assets/a.png">file</a>');
  assert.deepStrictEqual(nav.items, [{ text: 'A', href: '/about/', children: [{ text: 'B', href: '/b/', children: [] }] }]);
  assert.strictEqual(container.resolved.blocks[0].html, '<a href="/about/">in</a>');
  assert.deepStrictEqual(out.warnings, []);
});

test('resolveLinks: links to files outside the site warn; links to fragments are left as written', () => {
  const out = resolveLinks(
    tree([
      { type: 'text', html: `<a href="${DOC('GONE_xxxxxxxxxx')}">x</a> <a href="${DOC('FRAG_xxxxxxxxxx')}">f</a>` },
      { type: 'teaser', rows: [[{ kind: 'link', href: DOC('GONE_xxxxxxxxxx'), text: 'Go' }, { kind: 'link', href: DOC('FRAG_xxxxxxxxxx'), text: 'F' }]] },
      { type: 'nav', items: [{ text: 'Gone', href: DOC('GONE_xxxxxxxxxx') }] },
    ]),
    BY_ID
  );
  assert.deepStrictEqual(out.warnings, [
    { code: 'broken_link', fileId: 'GONE_xxxxxxxxxx' },
    { code: 'broken_link', fileId: 'GONE_xxxxxxxxxx', text: 'Go' },
    { code: 'broken_link', fileId: 'GONE_xxxxxxxxxx', text: 'Gone' },
  ]);
  assert.match(out.regions[0].blocks[0].html, /FRAG_xxxxxxxxxx/);
});

test('assetRefs: the assets a page shows, wherever their link sits', () => {
  const t = tree([{ type: 'image', rows: [[{ kind: 'image', src: `https://drive.google.com/file/d/ASSET_xxxxxxxxx/view` }]] }, { type: 'text', html: `<a href="${DOC('PAGE_xxxxxxxxxx')}">p</a>` }]);
  assert.deepStrictEqual(assetRefs(t, BY_ID), ['ASSET_xxxxxxxxx']);
});
