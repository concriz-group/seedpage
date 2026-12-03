'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { navSettings, navMenu, pagerLinks, cellLinks } = require('./nav-menu');
const { resolveNav } = require('./resolve-components');

const DOC = (id) => `https://docs.google.com/document/d/${id}xxxxxxxxxx/edit`;
const text = (t) => ({ kind: 'richtext', html: `<p>${t}</p>`, text: t });
const link = (id) => ({ kind: 'link', href: DOC(id), fileId: `${id}xxxxxxxxxx`, text: id });
const list = (...ids) => ({ kind: 'richtext', html: `<ul>${ids.map((id) => `<li><a href="${DOC(id)}">${id}</a></li>`).join('')}</ul>`, text: ids.join(' ') });

const PAGES = [
  { address: '/', title: 'Home' },
  { address: '/about/', title: 'About' },
  { address: '/about/team/', title: 'Team' },
  { address: '/about/team/ana/', title: 'Ana' },
  { address: '/about/history/', title: 'History' },
  { address: '/blog/', title: 'Blog' },
  { address: '/privacy/', title: 'Privacy', hidden: true },
];
const ADDRESS = { HOME: '/', ABOUT: '/about/', BLOG: '/blog/', PRIV: '/privacy/', GONE: '/gone/' };
const addressOf = (l) => ADDRESS[l.fileId.replace(/x+$/, '')] || l.href;
const shape = (items) => items.map((i) => (i.children.length ? [i.text, shape(i.children)] : i.text));

test('navSettings: root, depth, order and items from the table; bad values warn', () => {
  const s = navSettings({ rows: [[text('root'), link('ABOUT')], [text('Depth'), text('2')], [text('order'), text('Manual')], [text('items'), list('BLOG', 'ABOUT')]] });
  assert.deepStrictEqual(s.root, { href: DOC('ABOUT'), fileId: 'ABOUTxxxxxxxxxx', text: 'ABOUT' });
  assert.strictEqual(s.depth, 2);
  assert.strictEqual(s.order, 'manual');
  assert.deepStrictEqual(s.items.map((i) => [i.fileId, i.text]), [['BLOGxxxxxxxxxx', 'BLOG'], ['ABOUTxxxxxxxxxx', 'ABOUT']]);
  assert.deepStrictEqual(navSettings({ rows: [[text('depth'), text('9')], [text('order'), text('date')]] }).warnings, [
    { code: 'invalid_nav_setting', setting: 'depth', value: '9' },
    { code: 'invalid_nav_setting', setting: 'order', value: 'date' },
  ]);
  assert.deepStrictEqual(navSettings({}), { root: null, depth: 1, order: 'title', open: 'all', items: [], warnings: [] });
  assert.strictEqual(navSettings({ rows: [[text('open'), text('Current')]] }).open, 'current');
  assert.deepStrictEqual(navSettings({ rows: [[text('open'), text('some')]] }).warnings, [{ code: 'invalid_nav_setting', setting: 'open', value: 'some' }]);
});

test('navMenu by title: the pages under the root, A to Z, submenus to the depth, hidden pages left out', () => {
  const settings = { root: null, depth: 1, order: 'title', items: [] };
  assert.deepStrictEqual(shape(navMenu({ settings, pages: PAGES, home: '/', addressOf }).items), [['About', ['History', 'Team']], 'Blog']);
  assert.deepStrictEqual(shape(navMenu({ settings: { ...settings, depth: 0 }, pages: PAGES, home: '/', addressOf }).items), ['About', 'Blog']);
  assert.deepStrictEqual(shape(navMenu({ settings: { ...settings, depth: 2 }, pages: PAGES, home: '/', addressOf }).items), [['About', ['History', ['Team', ['Ana']]]], 'Blog']);
  const rooted = navMenu({ settings: { ...settings, root: link('ABOUT') }, pages: PAGES, home: '/', addressOf });
  assert.deepStrictEqual(shape(rooted.items), ['History', ['Team', ['Ana']]]);
  assert.strictEqual(rooted.items[0].href, '/about/history/');
  const missing = navMenu({ settings: { ...settings, root: link('GONE') }, pages: PAGES, home: '/', addressOf });
  assert.deepStrictEqual(missing, { items: [], warnings: [{ code: 'nav_root_not_page', href: DOC('GONE') }] });
});

test('navMenu manual: the listed pages in order with their children, by the label written for them; hidden and unknown ones warn', () => {
  const labelled = (id, label) => ({ ...link(id), text: label });
  const settings = { root: null, depth: 1, order: 'manual', items: [labelled('HOME', ''), labelled('BLOG', ' '), labelled('ABOUT', 'Our story'), link('PRIV'), link('GONE')] };
  const { items, warnings } = navMenu({ settings, pages: PAGES, home: '/', addressOf });
  assert.deepStrictEqual(shape(items), ['Home', 'Blog', ['Our story', ['History', 'Team']]], 'the home never opens the whole site; no label, the page title');
  assert.deepStrictEqual(warnings, [
    { code: 'nav_item_hidden', path: '/privacy/' },
    { code: 'nav_item_not_page', href: DOC('GONE') },
  ]);
});

test('navMenu manual: a page listed after the page of its section goes in its submenu, in the order written', () => {
  const ADDR = { ...ADDRESS, TEAM: '/about/team/', ANA: '/about/team/ana/', HIST: '/about/history/' };
  const by = (l) => ADDR[l.fileId.replace(/x+$/, '')] || l.href;
  const settings = { root: null, depth: 0, order: 'manual', items: ['HOME', 'ABOUT', 'TEAM', 'ANA', 'HIST', 'BLOG'].map(link) };
  const { items } = navMenu({ settings, pages: PAGES, home: '/', addressOf: by });
  assert.deepStrictEqual(shape(items), ['HOME', ['ABOUT', [['TEAM', ['ANA']], 'HIST']], 'BLOG'], 'the home is never a section; written order, not titles');
  assert.deepStrictEqual(pagerLinks({ settings, pages: PAGES, home: '/', addressOf: by, current: '/about/history/' }).previous, { text: 'ANA', href: '/about/team/ana/' });
});

test('navMenu open current: only the submenus on the way to the current page stay open', () => {
  const settings = { root: null, depth: 2, order: 'title', open: 'current', items: [] };
  const at = (current) => shape(navMenu({ settings, pages: PAGES, home: '/', addressOf, current }).items);
  assert.deepStrictEqual(at('/blog/'), ['About', 'Blog']);
  assert.deepStrictEqual(at('/about/'), [['About', ['History', 'Team']], 'Blog']);
  assert.deepStrictEqual(at('/about/team/ana/'), [['About', ['History', ['Team', ['Ana']]]], 'Blog']);
  assert.deepStrictEqual(at(null), ['About', 'Blog']);
});

test('cellLinks: a link cell, links in rich text, nothing', () => {
  assert.deepStrictEqual(cellLinks(null), []);
  assert.deepStrictEqual(cellLinks({ kind: 'richtext', html: '<a href="https://x.example/?a=1&amp;b=2">x</a>' }), [{ href: 'https://x.example/?a=1&b=2', fileId: null, text: 'x' }]);
  assert.deepStrictEqual(cellLinks({ kind: 'empty' }), []);
});

test('navMenu: a menu of more than MAX_LINKS links warns, counting its submenus', () => {
  const { MAX_LINKS } = require('./nav-menu');
  const posts = Array.from({ length: MAX_LINKS }, (_, i) => ({ address: `/blog/p${i}/`, title: `P${i}` }));
  const pages = [{ address: '/', title: 'Home' }, { address: '/blog/', title: 'Blog' }, ...posts];
  const settings = { root: null, depth: 1, order: 'title', items: [] };
  assert.deepStrictEqual(navMenu({ settings, pages, home: '/', addressOf }).warnings, [{ code: 'nav_too_many_links', count: MAX_LINKS + 1, max: MAX_LINKS }]);
  assert.deepStrictEqual(navMenu({ settings: { ...settings, depth: 0 }, pages, home: '/', addressOf }).warnings, []);
});

test('pagerLinks: the pages around the current one, the menu read in order with its submenus', () => {
  const around = (current, rows = [[text('root'), link('ABOUT')]]) => pagerLinks({ settings: navSettings({ rows }), pages: PAGES, home: '/', addressOf, current });
  // under About, by title: History, Team, Ana (Team's child)
  assert.deepStrictEqual(around('/about/history/'), { previous: null, next: { text: 'Team', href: '/about/team/' }, warnings: [] });
  assert.deepStrictEqual(around('/about/team/ana/'), { previous: { text: 'Team', href: '/about/team/' }, next: null, warnings: [] });
  assert.deepStrictEqual(around('/blog/'), { previous: null, next: null, warnings: [] }, 'a page outside the menu has neither');
  assert.deepStrictEqual(around('/about/', [[text('root'), link('GONE')]]).warnings.map((w) => w.code), ['nav_root_not_page']);
  // a manual menu listing a section page and its children: each page once, in the menu's order
  const manual = [[text('order'), text('manual')], [text('items'), list('ABOUT', 'BLOG')]];
  assert.deepStrictEqual(around('/blog/', manual).previous, { text: 'Team', href: '/about/team/' });
  assert.deepStrictEqual(around('/about/', [...manual, [text('depth'), text('0')]]).next, { text: 'BLOG', href: '/blog/' }, 'the label written in the menu');
});

test('resolveNav: pager blocks get their links, nav blocks their menu', () => {
  const tree = { regions: [{ blocks: [{ type: 'pager', variants: [], rows: [[text('root'), link('ABOUT')]] }, { type: 'nav', variants: [], rows: [] }] }], warnings: [] };
  const out = resolveNav(tree, { pages: PAGES, home: '/', addressOf, current: '/about/team/' });
  const [pager, nav] = out.regions[0].blocks;
  assert.deepStrictEqual([pager.previous.href, pager.next.href], ['/about/history/', '/about/team/ana/']);
  assert.ok(nav.items.length > 0);
});

test('navSettings: every choice the nav and pager dialogs offer is a setting it accepts', () => {
  for (const name of ['nav', 'pager']) {
    const mod = require(`./components/${name}`);
    const { fields } = (mod.component || mod).editor;
    // a setting with fixed values is picked from a list, not typed
    for (const f of fields.filter((x) => x.kind === 'option')) assert.ok(f.choices?.length, `${name} ${f.name}: choices`);
    for (const f of fields.filter((x) => x.choices)) {
      for (const c of f.choices) assert.deepStrictEqual(navSettings({ rows: [[text(f.name), text(c)]] }).warnings, [], `${name} ${f.name} ${c}`);
    }
  }
});
