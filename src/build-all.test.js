'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildSites } = require('./build-all');
const { createFakeDrive } = require('./drive-client');
const { driveSite } = require('./drive-site');
const items = require('../fixtures/site-items');
const b = require('../fixtures/docs-builder');
const { marker } = require('../fixtures/site-fake');

test('buildSites: sites built together see each other\'s items by name', async () => {
  const regional = driveSite({
    id: 'REG',
    conf: {
      site: { site: [['key', 'value'], ['name', 'Regional'], ['default_language', 'pt-BR'], ['item_sources', 'main']] },
      templates: { page: { template: [['key', 'value'], ['allowed_models', 'event']], structure: [['component_id', 'component_type', 'editable'], ['main', 'container', 'yes']] }, 'event-detail': items.TEMPLATES['event-detail'] },
    },
    content: { pages: { index: b.doc('i', 'index', [marker('main'), b.h1('Regional')]), agenda: b.doc('a', 'agenda', [marker('main'), b.h1('Agenda')]) } },
  });
  const channels = [['site', 'parent', 'canonical'], ['', 'eventos', 'yes'], ['regional', 'agenda', '']];
  const drive = createFakeDrive({
    files: { ...items.site.files, ...regional.files },
    docs: { ...items.site.docs, ...regional.docs },
    sheets: { ...items.site.sheets, ...regional.sheets, [items.ID.MODEL]: { ...items.MODEL, channels } },
    bytes: items.site.bytes,
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-all-'));
  const config = { sites: [{ name: 'Main', root: items.site.rootId, out: path.join(dir, 'main'), images: { enabled: false } }, { name: 'regional', root: regional.rootId, out: path.join(dir, 'regional'), images: { enabled: false } }] };
  const results = await buildSites(config, { drive, log: () => {} });
  assert.deepStrictEqual(results.map((r) => r.ok), [true, true]);
  const page = fs.readFileSync(path.join(dir, 'regional/agenda/jazz-festival/index.html'), 'utf8');
  assert.match(page, /canonical" href="https:\/\/www\.agrocatanho\.com\.br\/eventos\/jazz-festival\/"/);
});
