'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { COMPONENTS } = require('./index');
const { renderBlock } = require('../render-blocks');
const { prepareTree } = require('../resolve-components');

const text = (t) => ({ kind: 'richtext', html: `<p>${t}</p>`, text: t });
const link = (href, t = 'Go') => ({ kind: 'link', href, text: t });
const img = { kind: 'image', src: '/a.webp', alt: 'a' };
const rows = [[img, text('Body'), link('/x/')], [text('Q'), text('A')]];

const FIXTURES = {
  text: { html: '<p>Hello</p>' },
  nav: { items: [{ text: 'A', href: '/a/', children: [{ text: 'B', href: '/b/', children: [] }] }] },
  'site-logo': { rows: [[img]], text: 'Site' },
  video: { rows: [[link('https://youtu.be/abcdefghijk'), text('Video')]] },
  embed: { rows: [[link('https://www.google.com/maps/embed?pb=1'), text('Map')]] },
  'list-pages': { rows: [[link('/a/', 'A'), text('Summary')]] },
  breadcrumb: { items: [{ text: 'Home', href: '/', current: false }, { text: 'Here', href: null, current: true }] },
  toc: { items: [{ text: 'A', id: 'a', level: 2 }, { text: 'B', id: 'b', level: 3 }] },
  code: { rows: [[text('npm start'), text('Bash')]] },
  share: { rows: [] },
  pager: { previous: { text: 'A', href: '/a/' }, next: { text: 'B', href: '/b/' } },
  profiles: { resolved: { blocks: [{ type: 'profile', variants: [], rows }] } },
  'language-switcher': { items: [{ tag: 'en', name: 'English', code: 'EN', href: '/', current: true }, { tag: 'pt-BR', name: 'Português', code: 'PT', href: '/pt-br/', current: false }] },
};

/** Components built from other components may carry those components' classes. */
const NESTED = { carousel: ['teaser'], 'list-pages': ['teaser'], profiles: ['profile'] };
const NESTED_VARIANTS = ['hero', 'bio'];

const ATOMS = /^(button|title|visually-hidden)(--[a-z0-9-]+)?$/;

test('namespace: every component emits only its own classes, atoms and its variants', () => {
  for (const name of Object.keys(COMPONENTS)) {
    const variants = ['dark'];
    const raw = { type: name, variants, rows, ...FIXTURES[name] };
    const block = prepareTree({ regions: [{ name: 'main', blocks: [raw] }] }).regions[0].blocks[0];
    const html = renderBlock(block, { page: { url: 'https://example.com/a/', title: 'A' } });
    assert.ok(html.trim(), `${name} renders`);
    const root = html.match(/^<[a-z]+[^>]*class="([^"]+)"/);
    assert.ok(root && root[1].split(' ').includes(name), `${name}: root carries "${name}"`);
    for (const [, attr] of html.matchAll(/class="([^"]+)"/g)) {
      for (const cls of attr.split(' ')) {
        const nested = NESTED[name] || [];
        const own = (n) => cls === n || cls.startsWith(`${n}__`) || cls.startsWith(`${n}--`);
        const ok = [name, ...nested].some(own) || variants.includes(cls) || NESTED_VARIANTS.includes(cls) || ATOMS.test(cls);
        assert.ok(ok, `${name}: unexpected class "${cls}"`);
      }
    }
  }
});

test('namespace: a component renders the same block the same on every page, unless it declares pageBound', () => {
  // a template's header or footer is rendered once per language and placed on every page (build pieces)
  const pageA = { path: '/a/', page: { url: 'https://example.com/a/', title: 'A' } };
  const pageB = { path: '/b/', page: { url: 'https://example.com/b/', title: 'B' } };
  const bound = [];
  for (const name of Object.keys(COMPONENTS)) {
    const raw = { type: name, variants: [], rows, ...FIXTURES[name] };
    const block = prepareTree({ regions: [{ name: 'main', blocks: [raw] }] }).regions[0].blocks[0];
    const same = renderBlock(block, pageA) === renderBlock(block, pageB);
    if (!same) bound.push(name);
    if (COMPONENTS[name].pageBound) continue;
    assert.ok(same, `${name} reads the page: declare pageBound`);
  }
  assert.deepStrictEqual(bound, ['share']);
  assert.deepStrictEqual(Object.keys(COMPONENTS).filter((name) => COMPONENTS[name].pageBound), ['share']);
});
