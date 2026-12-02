'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createCachedDrive } = require('./cached-drive');
const { createFakeDrive, MIME } = require('./drive-client');
const b = require('../fixtures/docs-builder');

function fake() {
  const drive = createFakeDrive({
    files: { R: [{ id: 'D', name: 'page', mimeType: MIME.DOC }, { id: 'S', name: 'settings', mimeType: MIME.SHEET }] },
    docs: { D: b.doc('D', 'page', [b.p('Hi')]) },
    sheets: { S: { properties: [['key', 'value']] } },
  });
  const reads = { doc: 0, sheet: 0 };
  const getDoc = drive.getDoc;
  const getSheet = drive.getSheet;
  drive.getDoc = (id) => ((reads.doc += 1), getDoc(id));
  drive.getSheet = (id) => ((reads.sheet += 1), getSheet(id));
  return { drive, reads };
}

test('cached drive: a Doc or Sheet read again comes from memory while its listing shows the same modifiedTime', async () => {
  const { drive, reads } = fake();
  const cached = createCachedDrive(drive);
  await cached.listFolder('R');
  await cached.getDoc('D');
  await cached.getDoc('D');
  await cached.getSheet('S');
  await cached.getSheet('S');
  assert.deepStrictEqual(reads, { doc: 1, sheet: 1 });
});

test('cached drive: a newer modifiedTime in a listing, or a change written through it, reads the file again', async () => {
  const { drive, reads } = fake();
  const cached = createCachedDrive(drive);
  await cached.listFolder('R');
  await cached.getDoc('D');
  await drive.updateDoc('D', [{ insertText: { location: { index: 1 }, text: 'Oh ' } }]);
  await cached.listFolder('R');
  await cached.getDoc('D');
  assert.strictEqual(reads.doc, 2, 'an edit made in Google Docs shows in the next listing');
  await cached.setSheetTabs('S', { properties: [['key', 'value'], ['description', 'x']] });
  assert.deepStrictEqual((await cached.getSheet('S')).properties.at(-1), ['description', 'x']);
  assert.strictEqual(reads.sheet, 1, 'a change written through it is read again');
});

test('cached drive: a file never listed is not kept; a failed read is not kept', async () => {
  const { drive, reads } = fake();
  const cached = createCachedDrive(drive);
  await cached.getDoc('D');
  await cached.getDoc('D');
  assert.strictEqual(reads.doc, 2);
  await cached.listFolder('R');
  const getDoc = drive.getDoc;
  drive.getDoc = async () => { throw new Error('quota'); };
  await assert.rejects(cached.getDoc('D'), /quota/);
  drive.getDoc = getDoc;
  assert.match(JSON.stringify(await cached.getDoc('D')), /Hi/);
});

test('cached drive: kept in a store, a new process reads nothing that did not change', async () => {
  const { drive, reads } = fake();
  const saved = new Map();
  const store = { get: (id) => saved.get(id) || null, set: (id, entry) => saved.set(id, structuredClone(entry)), delete: (id) => saved.delete(id) };
  const first = createCachedDrive(drive, { store });
  await first.listFolder('R');
  await first.getDoc('D');
  const second = createCachedDrive(drive, { store });
  await second.listFolder('R');
  assert.match(JSON.stringify(await second.getDoc('D')), /Hi/);
  assert.strictEqual(reads.doc, 1);
});

test('cached drive: a Doc with images is read again once its image addresses expire; one without stays', async () => {
  const drive = createFakeDrive({
    files: { R: [{ id: 'I', name: 'pics', mimeType: MIME.DOC }, { id: 'T', name: 'text', mimeType: MIME.DOC }] },
    docs: { I: { ...b.doc('I', 'pics', [b.p('x')]), inlineObjects: { o: { inlineObjectProperties: { embeddedObject: { imageProperties: { contentUri: 'https://lh7-rt.googleusercontent.com/x' } } } } } }, T: b.doc('T', 'text', [b.p('y')]) },
  });
  const reads = [];
  const getDoc = drive.getDoc;
  drive.getDoc = (id) => (reads.push(id), getDoc(id));
  let now = 0;
  const cached = createCachedDrive(drive, { clock: () => now });
  await cached.listFolder('R');
  await cached.getDoc('I');
  await cached.getDoc('T');
  now = 20 * 60 * 1000;
  await cached.getDoc('I');
  now = 26 * 60 * 1000;
  await cached.getDoc('I');
  await cached.getDoc('T');
  assert.deepStrictEqual(reads, ['I', 'T', 'I']);

  const old = { get: () => ({ kind: 'doc', modified: '2026-09-14T10:00:00.000Z', value: { inlineObjects: { o: { contentUri: 'x' } } } }), set: () => {}, delete: () => {} };
  const fromOldStore = createCachedDrive(drive, { store: old, clock: () => 0 });
  await fromOldStore.listFolder('R');
  await fromOldStore.getDoc('I');
  assert.strictEqual(reads.length, 4, 'a Doc kept without an expiry is read again');
});
