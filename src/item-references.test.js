'use strict';

const test = require('node:test');
const assert = require('node:assert');
const items = require('../fixtures/site-items');
const b = require('../fixtures/docs-builder');
const fake = require('../fixtures/site-fake');
const { createFakeDrive } = require('./drive-client');
const { createDriveStore } = require('./drive-store');
const { driveSite, fileIdFor } = require('./drive-site');
const { build } = require('./pipeline');

const structure = (rows) => [['component_id', 'component_type', 'parent', 'editable', 'policy', 'element', 'fragment', 'variants', 'fields'], ...rows];
const PLACE = {
  model: [['key', 'value'], ['label', 'Place'], ['template', 'place-detail']],
  fields: [['name', 'type', 'required'], ['title', 'text', 'yes'], ['address', 'text', '']],
  channels: [['site', 'parent'], ['', 'lugares']],
};
const row = (key, value) => [b.cell(key), b.cell(value)];
const place = (key, rows) => b.doc(key, key.split('/').pop(), [b.table([row('place', ''), ...rows], { id: `kix.${key.replace(/\W/g, '')}` })]);

/**
 * The events demo where an event's venue is a place item: `venue` an `item` field of model
 * `place` (options), places with pages under /lugares/ (channels: false, none)
 */
function site({ channels = true, venueOptions = 'place', blues = 'nowhere' } = {}) {
  const fields = items.MODEL.fields.map((r) => (r[0] === 'venue' ? ['venue', 'item', 'Venue', 'Local', '', '', venueOptions] : r));
  const listing = { ...items.TEMPLATES.listing, template: [['key', 'value'], ['label', 'Listing'], ['allowed_models', 'event, place']] };
  const spec = {
    ...items.SPEC,
    conf: {
      ...items.SPEC.conf,
      templates: { ...items.SPEC.conf.templates, listing, 'place-detail': { template: [['key', 'value'], ['label', 'Place']], structure: structure([['top', 'hero', '', '', '', '', '', '', 'text=title,address']]) } },
      models: { event: { ...items.MODEL, fields }, place: { ...PLACE, channels: channels ? PLACE.channels : [['site', 'parent']] } },
    },
    content: {
      ...items.SPEC.content,
      pages: { ...items.SPEC.content.pages, lugares: b.doc('lugares', 'lugares', [fake.marker('main'), b.h1('Lugares')]) },
      pageSettings: { ...items.SPEC.content.pageSettings, lugares: { properties: [['key', 'value'], ['template', 'listing']] } },
      items: {
        ...items.ITEMS,
        'event/2027/blues-night': items.item('event/2027/blues-night', [items.row('title', 'Noite do Blues'), items.row('start', '2027-01-20 21:00'), items.row('venue', blues)]),
        'place/parque-da-cidade': place('place/parque-da-cidade', [row('title', 'Parque da Cidade (Centro)'), row('address', 'Av. Central, 100')]),
        'place/sem-nome': place('place/sem-nome', [row('address', 'Rua B')]),
      },
    },
  };
  return driveSite(spec);
}

function buildOf(drive, rootId, options = {}) {
  return build({ store: createDriveStore({ drive, rootFolderId: rootId }), images: { enabled: false }, now: new Date('2026-11-23T12:00:00Z'), ...options });
}

const html = (out, path) => out.files.find((f) => f.path === path)?.content || '';
const PLACE_ID = fileIdFor(items.SPEC.id, 'items', 'place/parque-da-cidade');

test('item references: an event\'s venue is a link to the place\'s page, by the place\'s title', async () => {
  const s = site();
  const out = await buildOf(createFakeDrive({ files: s.files, docs: s.docs, sheets: s.sheets, bytes: s.bytes }), s.rootId);
  assert.match(html(out, '/eventos/jazz-festival/index.html'), /<a href="\/lugares\/parque-da-cidade\/">Parque da Cidade \(Centro\)<\/a>/);
  assert.match(html(out, '/lugares/parque-da-cidade/index.html'), /Av\. Central, 100/);
  // the data keeps the place's name
  assert.strictEqual(JSON.parse(html(out, '/data/event.json')).find((e) => e.slug === 'jazz-festival').venue, 'parque-da-cidade');
  const missing = out.report.warnings.filter((w) => w.code === 'item_reference_not_found');
  assert.deepStrictEqual(missing.map((w) => [w.page, w.field, w.target]), [['/eventos/blues-night/', 'venue', 'place/nowhere']]);
  // a place changed: the events naming it are built again
  const files = JSON.parse(JSON.stringify(s.files));
  for (const list of Object.values(files)) for (const f of list) if (f.id === PLACE_ID) f.modifiedTime = '2026-11-24T10:00:00.000Z';
  const again = await buildOf(createFakeDrive({ files, docs: s.docs, sheets: s.sheets, bytes: s.bytes }), s.rootId, { previousState: out.state });
  assert.ok(again.report.pages.some((p) => p.path === '/eventos/jazz-festival/'));
  assert.ok(!again.report.pages.some((p) => p.path === '/eventos/old-gig/'));
});

test('item references: a place without pages is its title; an incomplete one is not there', async () => {
  const s = site({ channels: false, blues: 'sem-nome' });
  const out = await buildOf(createFakeDrive({ files: s.files, docs: s.docs, sheets: s.sheets, bytes: s.bytes }), s.rootId);
  const jazz = html(out, '/eventos/jazz-festival/index.html');
  assert.match(jazz, /Parque da Cidade \(Centro\)/);
  assert.doesNotMatch(jazz, /href="\/lugares\/parque/);
  assert.ok(out.report.warnings.some((w) => w.code === 'item_reference_not_found' && w.target === 'place/sem-nome'));
});

test('item references: an item field names a model of the site', async () => {
  for (const [options, code] of [['', 'item_field_without_model'], ['stage', 'unknown_referenced_model']]) {
    const s = site({ venueOptions: options });
    const out = await buildOf(createFakeDrive({ files: s.files, docs: s.docs, sheets: s.sheets, bytes: s.bytes }), s.rootId);
    assert.ok(out.report.warnings.some((w) => w.code === code && w.field === 'venue'), code);
  }
});
