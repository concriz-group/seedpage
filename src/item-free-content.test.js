'use strict';

const test = require('node:test');
const assert = require('node:assert');
const items = require('../fixtures/site-items');
const b = require('../fixtures/docs-builder');
const { createFakeDrive } = require('./drive-client');
const { createDriveStore } = require('./drive-store');
const { driveSite } = require('./drive-site');
const { build } = require('./pipeline');
const { loadSite, pageInfo, checkPage } = require('./author-read');
const { itemInfo } = require('./author-items');
const { loadTheme } = require('./themes');

const structure = (rows) => [['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants', 'fields'], ...rows];
const row = (key, value) => [b.cell(key), b.cell(value)];

/** The events demo whose detail template has an editable container `more` under the facts; the jazz festival fills it. */
function site() {
  const detail = items.TEMPLATES['event-detail'];
  const [head, ...rows] = detail.structure;
  const at = rows.findIndex((r) => r[0] === 'info') + 1;
  const withMore = { ...detail, structure: structure([...rows.slice(0, at), ['more', 'container', '', 'yes', '', 'main', '', '', ''], ...rows.slice(at)]) };
  assert.ok(head);
  const jazz = b.doc('event/2027/jazz-festival', 'jazz-festival', [
    b.table([row('event', ''), row('title', 'Festival de Jazz'), row('start', '2027-03-14 20:00')], { id: 'kix.jazz' }),
    b.table([[b.cell('more')]], { id: 'kix.more' }),
    b.table([[b.cell('quote'), b.cell('')], [b.cell('text'), b.cell('Melhor festival do ano.')]], { id: 'kix.quote' }),
  ]);
  return driveSite({
    ...items.SPEC,
    conf: { ...items.SPEC.conf, templates: { ...items.SPEC.conf.templates, 'event-detail': withMore } },
    content: { ...items.SPEC.content, items: { ...items.ITEMS, 'event/2027/jazz-festival': jazz } },
  });
}

function setup() {
  const s = site();
  const drive = createFakeDrive({ files: s.files, docs: s.docs, sheets: s.sheets, bytes: s.bytes });
  const store = createDriveStore({ drive, rootFolderId: s.rootId });
  let n = 0;
  return { store, writes: store.writes({ newId: () => `id${(n += 1)}` }), load: () => loadSite({ store, loadTheme }), run: () => build({ store, images: { enabled: false }, now: new Date('2026-11-23T12:00:00Z') }) };
}

const jazzId = () => require('./drive-site').fileIdFor(items.SPEC.id, 'items', 'event/2027/jazz-festival');

test('item free content: an item\'s own components show in its template\'s editable container, after its fields', async () => {
  const { run } = setup();
  const out = await run();
  const page = out.files.find((f) => f.path === '/eventos/jazz-festival/index.html').content;
  assert.match(page, /Melhor festival do ano\./);
  assert.ok(page.indexOf('facts') < page.indexOf('Melhor festival'), 'in the container below the facts');
  const codes = out.report.warnings.filter((w) => w.page === '/eventos/jazz-festival/').map((w) => w.code);
  assert.ok(!codes.includes('item_extra_content') && !codes.includes('content_outside_container'), codes.join());
  // an item without its own components: the container is empty, no warning
  assert.ok(!out.report.warnings.some((w) => w.page === '/eventos/blues-night/' && w.code === 'missing_container_marker'));
});

test('item free content: the page editor reads an item\'s page without its fields, and puts a component in it', async () => {
  const { load, writes, run } = setup();
  const info = await pageInfo(await load(), '/eventos/jazz-festival/');
  assert.strictEqual(info.template.name, 'event-detail');
  assert.deepStrictEqual(info.containers.more.map((c) => c.type), ['quote']);
  assert.deepStrictEqual(info.warnings, []);
  assert.strictEqual(info.title, 'jazz-festival');
  assert.deepStrictEqual(await checkPage(await load(), '/eventos/jazz-festival/'), []);
  // an item without a marker gets one with its first component
  const blues = await pageInfo(await load(), '/eventos/blues-night/');
  assert.deepStrictEqual(blues.containers, {});
  const { id } = await writes.insert(await load(), '/eventos/blues-night/', { container: 'more', type: 'quote' });
  const after = await pageInfo(await load(), '/eventos/blues-night/');
  assert.deepStrictEqual(after.containers.more.map((c) => c.id), [id]);
  await writes.insert(await load(), '/eventos/blues-night/', { container: 'more', index: 1, type: 'quote' });
  assert.strictEqual((await pageInfo(await load(), '/eventos/blues-night/')).containers.more.length, 2, 'one marker');
  const s = await load();
  const blue = s.context.languages.pages.find((p) => p.address === '/eventos/blues-night/');
  assert.strictEqual((await itemInfo(s, blue.fileId)).values.title, 'Noite do Blues', 'its fields stay readable');
  const out = await run();
  assert.match(out.files.find((f) => f.path === '/eventos/blues-night/index.html').content, /class="quote/);
  assert.ok(jazzId());
});
