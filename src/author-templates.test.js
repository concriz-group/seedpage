'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createFakeDrive } = require('./drive-client');
const { createDriveStore } = require('./drive-store');
const { loadSite, siteInfo, templateInfo } = require('./author-read');
const { loadTheme } = require('./themes');
const items = require('../fixtures/site-items');

function writable() {
  const copy = (value) => structuredClone(value);
  const drive = createFakeDrive({ files: copy(items.site.files), docs: copy(items.site.docs), sheets: copy(items.site.sheets), bytes: items.site.bytes });
  const store = createDriveStore({ drive, rootFolderId: items.site.rootId });
  let n = 0;
  const writes = store.writes({ newId: () => `id${(n += 1)}` });
  return { writes, site: () => loadSite({ store, loadTheme }) };
}

test('author templates: a new template is a copy of another, with its own name and label, taking no content types', async () => {
  const { writes, site } = writable();
  const before = await site();
  assert.deepStrictEqual(await writes.createTemplate(before, { label: 'Offers page', from: 'listing' }), { name: 'offers-page' });
  const s = await site();
  const made = s.context.templates['offers-page'];
  const listing = s.context.templates.listing;
  assert.strictEqual(made.label, 'Offers page');
  assert.deepStrictEqual(made.structure, listing.structure, 'the same pieces');
  assert.deepStrictEqual(made.allowedModels, [], 'item pages stay where they are');
  assert.ok(listing.allowedModels.length, 'the original keeps its types');
  assert.ok((await siteInfo(s)).templates.some((t) => t.name === 'offers-page'));
  assert.ok(await templateInfo(s, 'offers-page'));
  // blank when none is named: one container the pages fill; a taken or empty name is refused
  assert.deepStrictEqual(await writes.createTemplate(s, { label: 'Landing' }), { name: 'landing' });
  const blank = (await site()).context.templates.landing;
  assert.deepStrictEqual(blank.structure.map((n) => [n.id, n.type, n.editable, n.element]), [['main', 'container', true, 'main']]);
  assert.strictEqual(blank.label, 'Landing');
  await assert.rejects(writes.createTemplate(await site(), { label: 'Landing' }), { code: 'exists' });
  await assert.rejects(writes.createTemplate(await site(), { label: '  ' }), { code: 'invalid_name' });
  await assert.rejects(writes.createTemplate(await site(), { label: 'X', from: 'nope' }), { code: 'not_found' });
});

test('author templates: a template goes to the trash only when nothing uses it', async () => {
  const { writes, site } = writable();
  await writes.createTemplate(await site(), { label: 'Spare' });
  await writes.deleteTemplate(await site(), { name: 'spare' });
  assert.strictEqual((await site()).context.templates.spare, undefined);
  await assert.rejects(writes.deleteTemplate(await site(), { name: 'page' }), { code: 'template_default' });
  await assert.rejects(writes.deleteTemplate(await site(), { name: 'listing' }), { code: 'template_in_use', count: 1 });
  await assert.rejects(writes.deleteTemplate(await site(), { name: 'event-detail' }), { code: 'template_of_model', model: 'event' });
  await assert.rejects(writes.deleteTemplate(await site(), { name: 'nope' }), { code: 'not_found' });
});
