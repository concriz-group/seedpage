'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fake = require('../fixtures/site-fake');
const { createDriveStore } = require('./drive-store');

test('drive store: the site map, a page as components, a configuration as tabs, through the Drive contract', async () => {
  const store = createDriveStore({ drive: fake.makeDrive(), rootFolderId: fake.ID.ROOT });
  assert.strictEqual(store.kind, 'drive');
  const map = await store.map();
  assert.ok(map.pages.length > 0);
  const page = await store.page(map.pages[0].fileId);
  assert.ok(Array.isArray(page.blocks));
  assert.ok(page.blocks.every((b) => b.start === undefined || typeof b.start === 'number'));
  assert.ok(await store.tabs(map.settings.fileId));
  assert.strictEqual(typeof (await store.name()), 'string');
});

test('drive store: raw files open in Google Docs or Sheets; a drive that cannot write is read only', () => {
  const store = createDriveStore({ drive: { getFileMeta: async () => { throw new Error('gone'); } }, rootFolderId: 'R' });
  assert.strictEqual(store.openUrl('page', 'D1'), 'https://docs.google.com/document/d/D1/edit');
  assert.strictEqual(store.openUrl('sheet', 'S1'), 'https://docs.google.com/spreadsheets/d/S1/edit');
  assert.strictEqual(store.openUrl('page', null), null);
  assert.strictEqual(store.openUrl('other', 'X'), null);
  assert.strictEqual(store.writable, false);
  assert.strictEqual(store.imageBytes, null);
  return store.name().then((name) => assert.strictEqual(name, ''));
});

test('drive store: writes, image bytes and asset bytes go to the drive', async () => {
  const got = [];
  const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
  const drive = { updateDoc: async () => {}, getImageBytes: async (url) => (got.push(url), Buffer.from('i')), getFileBytes: async (id) => Buffer.from(id) };
  const store = createDriveStore({ drive, rootFolderId: 'R' });
  assert.strictEqual(store.writable, true);
  assert.strictEqual(typeof store.writes({ newId: () => 'x' }).insert, 'function');
  assert.strictEqual(String(await store.imageBytes('https://lh3.googleusercontent.com/a')), 'i');
  assert.strictEqual(String(await store.bytes('A1')), 'A1');
  assert.strictEqual(String(await store.fetchBytes({ byId: { [ID]: {} }, httpGet: async () => Buffer.from('web') })(`https://drive.google.com/file/d/${ID}/view`)), ID);
});

test('drive store: an asset opens in Drive', () => {
  assert.strictEqual(createDriveStore({ drive: {}, rootFolderId: 'R' }).openUrl('asset', 'A1'), 'https://drive.google.com/file/d/A1/view');
});

test('drive store: how many times Google asked to slow down, 0 for a drive that never waits', () => {
  assert.strictEqual(createDriveStore({ drive: { slowdowns: () => 3 }, rootFolderId: 'R' }).slowdowns(), 3);
  assert.strictEqual(createDriveStore({ drive: {}, rootFolderId: 'R' }).slowdowns(), 0);
});
