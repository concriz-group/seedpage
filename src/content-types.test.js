'use strict';

/** Builds of a site with a content model (specs/037-content-types): detail pages and what shows them. */

const test = require('node:test');
const assert = require('node:assert');
const items = require('../fixtures/site-items');
const b = require('../fixtures/docs-builder');
const { marker } = require('../fixtures/site-fake');

const { ID, buildItems, touched } = items;
const html = (out, path) => out.files.find((f) => f.path === path)?.content;
const built = (out) => out.report.pages.map((p) => p.path).sort();
const codes = (out, page) => out.report.warnings.filter((w) => w.page === page).map((w) => [w.code, w.field || null]);

test('content types: each complete item is a page under its channel\'s parent, laid out by the model\'s template', async () => {
  const out = await buildItems();
  const page = html(out, '/eventos/jazz-festival/index.html');
  assert.match(page, /<body class="template-event-detail">/);
  assert.match(page, /<title>Festival de Jazz/);
  assert.match(page, /<div class="hero__body"><h1>Festival de Jazz<\/h1><p>Três noites com bandas da região.<\/p><\/div>/);
  assert.match(page, /<img src="https:\/\/lh3.googleusercontent.com\/palco" alt="Palco"/);
  assert.match(page, /<dt class="facts__term">Início<\/dt><dd class="facts__value"><p>14 de março de 2027 às 20:00<\/p><\/dd>/);
  assert.match(page, /breadcrumb__link" href="\/eventos\/">Eventos<\/a>/);
  assert.match(page, /<meta name="description" content="Três noites com bandas da região.">/);
  assert.ok(html(out, '/eventos/blues-night/index.html'));
  assert.ok(html(out, '/eventos/old-gig/index.html'));
});

test('content types: an incomplete item gets no page and is said; a wrong value is left out and said', async () => {
  const out = await buildItems();
  assert.strictEqual(html(out, '/eventos/draft/index.html'), undefined);
  assert.deepStrictEqual(codes(out, '/eventos/draft/'), [['item_missing_required', 'title']]);
  assert.deepStrictEqual(codes(out, '/eventos/jazz-festival/'), [['invalid_item_value', 'price']]);
  assert.doesNotMatch(html(out, '/eventos/jazz-festival/index.html'), /Preço/);
  assert.match(html(out, '/eventos/blues-night/index.html'), /<dt class="facts__term">Preço<\/dt><dd class="facts__value"><p>25<\/p>/);
});

test('content types: detail pages are in the sitemap and search, never in menus', async () => {
  const out = await buildItems();
  const sitemap = html(out, '/sitemap.xml');
  assert.match(sitemap, /agrocatanho\.com\.br\/eventos\/jazz-festival\//);
  assert.doesNotMatch(sitemap, /eventos\/draft/);
  assert.match(html(out, '/search-index.json'), /Festival de Jazz/);
  assert.doesNotMatch(html(out, '/index.html'), /nav__link" href="\/eventos\/jazz-festival\//);
  assert.match(html(out, '/index.html'), /nav__link" href="\/eventos\/"/);
});

test('content types: a changed item rebuilds its page; a changed model rebuilds every page', async () => {
  const first = await buildItems();
  const again = await buildItems({ previousState: first.state });
  assert.deepStrictEqual(built(again), []);
  const edited = await buildItems({ files: touched(ID.BLUES), previousState: first.state });
  assert.deepStrictEqual(built(edited), ['/eventos/blues-night/']);
  const remodelled = await buildItems({ files: touched(ID.MODEL), previousState: first.state });
  assert.strictEqual(remodelled.report.full, true);
});

test('content types: an item left incomplete takes its published page off at the next incremental build', async () => {
  const first = await buildItems();
  assert.ok(html(first, '/eventos/blues-night/index.html'));
  const emptied = { [ID.BLUES]: items.item('event/2027/blues-night', [items.row('title', ''), items.row('start', '2027-01-20 21:00')]) };
  const next = await buildItems({ docs: emptied, files: touched(ID.BLUES), previousState: first.state });
  assert.strictEqual(html(next, '/eventos/blues-night/index.html'), undefined);
  assert.ok(next.report.removed.includes('/eventos/blues-night/'));
  assert.doesNotMatch(html(next, '/eventos/index.html') || '', /blues-night/);
  // complete again: back at the next build
  const back = await buildItems({ files: touched(ID.BLUES, '2026-11-25T10:00:00.000Z'), previousState: next.state });
  assert.ok(html(back, '/eventos/blues-night/index.html'));
  assert.ok(!back.report.removed.includes('/eventos/blues-night/'));
});

test('content types: a link to an item leads to its detail page', async () => {
  const link = `https://docs.google.com/document/d/${ID.JAZZ}/edit`;
  const docs = { [ID.EVENTS]: b.doc(ID.EVENTS, 'eventos', [marker('main'), b.h1('Eventos'), b.p([b.t('Festival', { link })])]) };
  const out = await buildItems({ docs });
  assert.match(html(out, '/eventos/index.html'), /<a href="\/eventos\/jazz-festival\/">Festival<\/a>/);
});

test('content types: a site without models builds as before', async () => {
  const { buildDemo } = require('../fixtures/build-helpers');
  const out = await buildDemo();
  assert.ok(!out.files.some((f) => f.path.startsWith('/data/') || /eventos/.test(f.path)));
  assert.deepStrictEqual(out.context.models, {});
});

const listDoc = (...tables) => ({ [ID.EVENTS]: b.doc(ID.EVENTS, 'eventos', [marker('main'), b.h1('Eventos'), ...tables]) });
const list = (rows, variants = '') => b.table([[b.cell(`list-pages${variants}`), b.cell('')], ...rows.map(([k, v]) => [typeof k === 'string' ? b.cell(k) : k, b.cell(v || '')])]);
const linkTo = (id, text) => b.cell(b.p([b.t(text, { link: `https://docs.google.com/document/d/${id}/edit` })]));
const listed = (page) => [...page.matchAll(/<li[^>]*><a href="([^"]+)"/g)].map((m) => m[1]);
const lists = (out) => html(out, '/eventos/index.html').split('<ul class="list-pages').slice(1).map((part) => listed(part.split('</ul>')[0]));

test('content types: lists of a model sorted and filtered by its fields', async () => {
  const out = await buildItems({
    docs: listDoc(
      list([['model', 'event'], ['sort', 'start'], ['filter', 'start >= today']]),
      list([['model', 'event'], ['sort', '-start']]),
      list([['model', 'event'], ['filter', 'category = jazz']]),
      list([['model', 'event'], ['sort', 'colour'], ['filter', 'mood = good']])
    ),
  });
  assert.deepStrictEqual(lists(out), [
    ['/eventos/blues-night/', '/eventos/jazz-festival/'],
    ['/eventos/jazz-festival/', '/eventos/blues-night/', '/eventos/old-gig/'],
    ['/eventos/jazz-festival/'],
    ['/eventos/blues-night/', '/eventos/jazz-festival/', '/eventos/old-gig/'],
  ]);
  assert.deepStrictEqual(codes(out, '/eventos/').filter(([c]) => c !== 'missing_description'), [['unknown_list_field', 'mood'], ['unknown_list_field', 'colour']]);
});

test('content types: items grouped by folder, by tag across the site, and by hand', async () => {
  const out = await buildItems({
    docs: listDoc(
      list([['2026'], ['model', 'event']]),
      list([['/'], ['tag', 'gratuito']]),
      list([[linkTo(ID.OLD, 'Antigo')], [linkTo(ID.JAZZ, 'Jazz')], [linkTo(ID.DRAFT, 'Rascunho')]])
    ),
  });
  assert.deepStrictEqual(lists(out), [['/eventos/old-gig/'], ['/eventos/jazz-festival/'], ['/eventos/old-gig/', '/eventos/jazz-festival/']]);
  assert.ok(codes(out, '/eventos/').some(([c]) => c === 'item_not_on_site'));
});

test('content types: chosen by hand in the console, a page or item is linked by its address', async () => {
  const at = (href, text) => b.cell(b.p([b.t(text, { link: href })]));
  const out = await buildItems({ docs: listDoc(list([[at('/eventos/blues-night/', 'Blues')], [at('/contato/', 'Contato')], [at('/nada/', 'Nada')]])) });
  assert.deepStrictEqual(lists(out), [['/eventos/blues-night/', '/contato/']]);
  assert.ok(codes(out, '/eventos/').some(([c]) => c === 'item_not_on_site'));
});

test('content types: "from today" follows the build\'s date', async () => {
  const out = await buildItems({ now: new Date('2027-02-01T00:00:00Z'), docs: listDoc(list([['model', 'event'], ['filter', 'start >= today']])) });
  assert.deepStrictEqual(lists(out), [['/eventos/jazz-festival/']]);
  const unknown = await buildItems({ docs: listDoc(list([['model', 'talk']]), list([['model', 'event'], ['filter', '???']])) });
  assert.deepStrictEqual(codes(unknown, '/eventos/').filter(([c]) => c === 'invalid_list_setting').length, 2);
});

test('content types: a list by date against today carries the items a later day may show, for the browser to keep it current', async () => {
  const out = await buildItems({ now: new Date('2027-02-01T00:00:00Z'), docs: listDoc(list([['model', 'event'], ['sort', '-start'], ['limit', '2'], ['filter', 'start < today']], ' (dates)')) });
  const page = html(out, '/eventos/index.html');
  const ul = page.split('<ul class="list-pages')[1].split('</ul>')[0];
  assert.match(ul, /list-pages--dated[^"]*" data-dated="&lt;" data-limit="2">/);
  const items = [...ul.matchAll(/<li class="list-pages__item" data-when="([^"]+)"( hidden)?><a href="([^"]+)"/g)].map((m) => [m[3], m[1], Boolean(m[2])]);
  assert.deepStrictEqual(items, [
    ['/eventos/jazz-festival/', '2027-03-14T20:00', true],
    ['/eventos/blues-night/', '2027-01-20T21:00', false],
    ['/eventos/old-gig/', '2026-02-01T19:00', false],
  ]);
  const script = out.files.find((f) => /list-pages--dated/.test(f.path) || /data-dated/.test(f.content || '') && /\.js$/.test(f.path));
  assert.ok(script, 'the browser script is published');
  assert.match(page, new RegExp(`<script[^>]+src="${script.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
  // a list by date against a fixed day, or chosen by hand, stays as built
  const fixed = await buildItems({ docs: listDoc(list([['model', 'event'], ['filter', 'start >= 2027-01-01']])) });
  assert.doesNotMatch(html(fixed, '/eventos/index.html'), /data-when|data-dated/);
});

test('content types: each model\'s complete items as /data/<model>.json', async () => {
  const out = await buildItems();
  const data = JSON.parse(html(out, '/data/event.json'));
  assert.deepStrictEqual(data.map((d) => [d.slug, d.url]), [['jazz-festival', '/eventos/jazz-festival/'], ['blues-night', '/eventos/blues-night/'], ['old-gig', '/eventos/old-gig/']]);
  assert.strictEqual(data[1].price, 25);
  assert.strictEqual(data[0].start, '2027-03-14T20:00');
  assert.deepStrictEqual(data[0].tags, ['música', 'gratuito']);
  // an incremental build of another page leaves it as it was
  const again = await buildItems({ previousState: out.state, files: touched(require('../fixtures/site-fake').ID.CONTATO) });
  assert.strictEqual(html(again, '/data/event.json'), undefined);
  const edited = await buildItems({ previousState: out.state, files: touched(ID.BLUES) });
  assert.ok(html(edited, '/data/event.json'));
  // an item's file gone: an ordinary build, the list without it
  const removed = await buildItems({ previousState: out.state, files: Object.fromEntries(Object.entries(items.site.files).map(([folder, list]) => [folder, list.filter((f) => f.id !== ID.BLUES)])) });
  assert.strictEqual(removed.report.full, false);
  assert.deepStrictEqual(JSON.parse(html(removed, '/data/event.json')).map((d) => d.slug), ['jazz-festival', 'old-gig']);
});

test('content types: a model without a channel here still publishes its items; a collection of its name gives way', async () => {
  const { MODEL, site } = items;
  const sheets = { [ID.MODEL]: { ...MODEL, channels: [['site', 'parent', 'canonical']] } };
  const out = await buildItems({ sheets });
  assert.ok(!out.files.some((f) => f.path === '/eventos/jazz-festival/index.html'));
  const data = JSON.parse(html(out, '/data/event.json'));
  assert.deepStrictEqual(data.map((d) => [d.slug, d.url]).sort(), [['blues-night', null], ['jazz-festival', null], ['old-gig', null]]);
  assert.ok(site);
});

/** Two sites built together: the demo ("main") and a regional site that shows its events under /agenda/. */
function twoSites({ mainChannels = [['site', 'parent', 'canonical'], ['', 'eventos', 'yes'], ['regional', 'agenda', '']], jazz = null } = {}) {
  const { createFakeDrive } = require('./drive-client');
  const { createDriveStore } = require('./drive-store');
  const { driveSite } = require('./drive-site');
  const mainDrive = createFakeDrive({ ...items.site, sheets: { ...items.site.sheets, [ID.MODEL]: { ...items.MODEL, channels: mainChannels } }, docs: { ...items.site.docs, ...(jazz ? { [ID.JAZZ]: jazz } : {}) } });
  const main = createDriveStore({ drive: mainDrive, rootFolderId: items.site.rootId });
  const regionalSite = driveSite({
    id: 'REG',
    conf: {
      site: { site: [['key', 'value'], ['name', 'Regional'], ['domain', 'https://regional.example'], ['default_language', 'pt-BR'], ['item_sources', 'main, nowhere']] },
      templates: { page: { template: [['key', 'value'], ['allowed_models', 'event']], structure: [['component_id', 'component_type', 'editable'], ['main', 'container', 'yes']] }, 'event-detail': items.TEMPLATES['event-detail'] },
    },
    content: { pages: { index: b.doc('i', 'index', [marker('main'), b.h1('Regional')]), agenda: b.doc('a', 'agenda', [marker('main'), b.h1('Agenda')]) } },
  });
  const regional = createDriveStore({ drive: createFakeDrive(regionalSite), rootFolderId: regionalSite.rootId });
  const { build } = require('./pipeline');
  const run = (store, self, others) => build({ store, images: { enabled: false }, sites: { self, stores: others } });
  return { buildMain: () => run(main, 'main', { regional }), buildRegional: () => run(regional, 'regional', { main }) };
}

test('content types: another site\'s items shown here point to their canonical address and stay out of this sitemap', async () => {
  const out = await twoSites().buildRegional();
  const page = html(out, '/agenda/jazz-festival/index.html');
  assert.match(page, /<h1>Festival de Jazz<\/h1>/);
  assert.match(page, /<link rel="canonical" href="https:\/\/www\.agrocatanho\.com\.br\/eventos\/jazz-festival\/">/);
  assert.doesNotMatch(html(out, '/sitemap.xml'), /jazz-festival/);
  assert.match(html(out, '/sitemap.xml'), /regional\.example\/agenda\//);
  assert.ok(out.report.warnings.some((w) => w.code === 'unknown_item_source' && w.site === 'nowhere'));
  const own = await twoSites().buildMain();
  assert.match(html(own, '/eventos/jazz-festival/index.html'), /<link rel="canonical" href="https:\/\/www\.agrocatanho\.com\.br\/eventos\/jazz-festival\/">/);
  assert.match(html(own, '/sitemap.xml'), /eventos\/jazz-festival/);
});

test('content types: an item may take another site\'s address as its canonical one; the regional channel may be it', async () => {
  const jazz = items.item('event/2027/jazz-festival', [items.row('title', 'Festival de Jazz'), items.row('start', '2027-03-14 20:00'), items.row('canonical', 'regional')]);
  const own = await twoSites({ jazz }).buildMain();
  assert.match(html(own, '/eventos/jazz-festival/index.html'), /<link rel="canonical" href="https:\/\/regional\.example\/agenda\/jazz-festival\/">/);
  assert.doesNotMatch(html(own, '/sitemap.xml'), /eventos\/jazz-festival/);
  const flipped = await twoSites({ mainChannels: [['site', 'parent', 'canonical'], ['', 'eventos', ''], ['regional', 'agenda', 'yes']] }).buildRegional();
  assert.match(html(flipped, '/agenda/blues-night/index.html'), /<link rel="canonical" href="https:\/\/regional\.example\/agenda\/blues-night\/">/);
  assert.match(html(flipped, '/sitemap.xml'), /agenda\/blues-night/);
});

test('content types: the regional site\'s detail template needs no editable area', async () => {
  const out = await twoSites().buildRegional();
  assert.ok(!out.report.warnings.some((w) => w.code === 'template_without_editable_container'));
});
