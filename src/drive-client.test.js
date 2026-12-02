'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { MIME, createGoogleDrive, createFakeDrive } = require('./drive-client');

const FILES = {
  SHARED: [
    { id: 'GRID', name: 'company grid', mimeType: MIME.SHEET, modifiedTime: '2026-10-01T00:00:00.000Z' },
    { id: 'LOGO', name: 'logo.png', mimeType: 'image/png' },
  ],
};

test('fake getFileMeta: native Sheets have no md5Checksum, like the real API', async () => {
  const meta = await createFakeDrive({ files: FILES }).getFileMeta('GRID');
  assert.deepStrictEqual(meta, {
    id: 'GRID',
    name: 'company grid',
    mimeType: MIME.SHEET,
    modifiedTime: '2026-10-01T00:00:00.000Z',
  });
});

test('fake getFileMeta: binaries carry an md5Checksum and a default modifiedTime', async () => {
  const meta = await createFakeDrive({ files: FILES }).getFileMeta('LOGO');
  assert.strictEqual(meta.md5Checksum, 'md5-LOGO');
  assert.strictEqual(meta.modifiedTime, '2026-09-14T10:00:00.000Z');
});

test('fake getFileMeta: unknown ids throw', async () => {
  await assert.rejects(createFakeDrive({ files: FILES }).getFileMeta('NOPE'), /not found: NOPE/);
});

test('google getFileMeta: asks only for the fields the cache needs, across shared drives', async () => {
  let params;
  const drive = { files: { get: async (p) => ((params = p), { data: { id: 'GRID', modifiedTime: 't' } }) } };
  const meta = await createGoogleDrive({ drive }).getFileMeta('GRID');
  assert.deepStrictEqual(params, {
    fileId: 'GRID',
    fields: 'id, name, mimeType, modifiedTime, md5Checksum',
    supportsAllDrives: true,
  });
  assert.deepStrictEqual(meta, { id: 'GRID', modifiedTime: 't' });
});

const rateLimited = (status, reason) => Object.assign(new Error('slow down'), { response: { status, data: { error: { errors: [{ reason }] } } } });

test('google drive: rate-limit answers are retried with growing waits, other errors are not', async () => {
  const waits = [];
  let calls = 0;
  const docs = {
    documents: {
      get: async () => {
        calls += 1;
        if (calls === 1) throw rateLimited(429);
        if (calls === 2) throw rateLimited(403, 'userRateLimitExceeded');
        return { data: { documentId: 'D' } };
      },
    },
  };
  const drive = createGoogleDrive({ docs, sleep: async (ms) => waits.push(ms) });
  assert.deepStrictEqual(await drive.getDoc('D'), { documentId: 'D' });
  assert.deepStrictEqual(waits, [500, 1000]);

  const denied = createGoogleDrive({ docs: { documents: { get: async () => { throw rateLimited(403, 'forbidden'); } } }, sleep: async () => {} });
  await assert.rejects(denied.getDoc('D'), /slow down/);
});

test('google drive: waits out a per-minute quota, then gives up', async () => {
  const waits = [];
  const docs = { documents: { get: async () => { throw rateLimited(403, 'rateLimitExceeded'); } } };
  await assert.rejects(createGoogleDrive({ docs, sleep: async (ms) => waits.push(ms) }).getDoc('D'), /slow down/);
  assert.deepStrictEqual(waits, [500, 1000, 2000, 4000, 10000, 20000, 30000, 60000]);
});

test('google drive: each wait for Google is told, and counted', async () => {
  const told = [];
  let calls = 0;
  const docs = { documents: { get: async () => { calls += 1; if (calls < 3) throw rateLimited(429); return { data: { documentId: 'D' } }; } } };
  const drive = createGoogleDrive({ docs, sleep: async () => {}, onWait: (wait) => told.push(wait) });
  assert.strictEqual(drive.slowdowns(), 0);
  await drive.getDoc('D');
  assert.deepStrictEqual(told, [{ ms: 500 }, { ms: 1000 }]);
  assert.strictEqual(drive.slowdowns(), 2);
});

test('fake changes: a cursor into a change log that tests append to', async () => {
  const changes = [];
  const drive = createFakeDrive({ changes });
  const start = await drive.startChangeToken();
  assert.deepStrictEqual(await drive.listChanges(start), { changes: [], next: start });
  changes.push({ fileId: 'D1', parents: ['F1'] }, { fileId: 'D2', parents: [] });
  const first = await drive.listChanges(start);
  assert.deepStrictEqual(first.changes.map((c) => c.fileId), ['D1', 'D2']);
  assert.deepStrictEqual((await drive.listChanges(first.next)).changes, []);
});

test('google changes: start token, then every page of changes with their parents', async () => {
  const lists = [];
  const pages = {
    T1: { data: { changes: [{ fileId: 'D1', file: { parents: ['F1'] } }], nextPageToken: 'T2' } },
    T2: { data: { changes: [{ fileId: 'D2', removed: true }], newStartPageToken: 'T3' } },
  };
  const drive = {
    changes: {
      getStartPageToken: async (p) => ((lists.start = p), { data: { startPageToken: 'T1' } }),
      list: async (p) => (lists.push(p), pages[p.pageToken]),
    },
  };
  const google = createGoogleDrive({ drive });
  assert.strictEqual(await google.startChangeToken(), 'T1');
  assert.deepStrictEqual(await google.listChanges('T1'), {
    changes: [{ fileId: 'D1', parents: ['F1'] }, { fileId: 'D2', parents: [] }],
    next: 'T3',
  });
  assert.deepStrictEqual(lists.start, { supportsAllDrives: true });
  assert.deepStrictEqual(lists[0], {
    pageToken: 'T1',
    fields: 'nextPageToken, newStartPageToken, changes(fileId, file(parents))',
    pageSize: 1000,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
});

test('google getDoc: asks for every tab of the Doc', async () => {
  let params;
  const docs = { documents: { get: async (p) => ((params = p), { data: { documentId: 'D', tabs: [] } }) } };
  await createGoogleDrive({ docs }).getDoc('D');
  assert.deepStrictEqual(params, { documentId: 'D', includeTabsContent: true });
});

test('FakeDrive writes: Docs changes, Sheet tabs, new files in new folders, moves and the trash, each reported as a change', async () => {
  const { createFakeDrive: fake, MIME: M } = require('./drive-client');
  const b = require('../fixtures/docs-builder');
  const drive = fake({ files: { ROOT: [{ id: 'P', name: 'page', mimeType: M.DOC }, { id: 'S', name: 'settings', mimeType: M.SHEET }] }, docs: { P: b.doc('P', 'page', [b.p('Hi')]) }, sheets: { S: { Sheet1: [] } } });
  const token = await drive.startChangeToken();
  await drive.updateDoc('P', [{ insertText: { location: { index: 1 }, text: 'Oh ' } }]);
  assert.strictEqual(require('./doc-blocks').parseDocBlocks(await drive.getDoc('P')).blocks[0].html, '<p>Oh Hi</p>');
  await drive.setSheetTabs('S', { properties: [['key', 'value']] }, { replaceFirst: true });
  assert.deepStrictEqual(await drive.getSheet('S'), { properties: [['key', 'value']] });
  await drive.setSheetTabs('S', { layout: [['component_id']] });
  assert.deepStrictEqual(Object.keys(await drive.getSheet('S')), ['properties', 'layout']);
  const { id } = await drive.createFile({ folder: 'ROOT', path: ['en', 'about'], name: 'team', kind: 'doc' });
  const en = (await drive.listFolder('ROOT')).find((f) => f.name === 'en');
  const about = (await drive.listFolder(en.id)).find((f) => f.name === 'about');
  assert.deepStrictEqual((await drive.listFolder(about.id)).map((f) => [f.id, f.name, f.mimeType]), [[id, 'team', M.DOC]]);
  const made = await drive.getDoc(id);
  assert.ok(made.tabs[0].documentTab.body.content.length > 0 && !made.body, 'Docs come in tabs, as documents.get with includeTabsContent answers');
  const sheet = await drive.createFile({ folder: 'ROOT', path: ['en'], name: 'cfg', kind: 'sheet' });
  assert.deepStrictEqual(await drive.getSheet(sheet.id), { Sheet1: [] });
  await assert.rejects(drive.createFile({ folder: 'ROOT', name: 'page', kind: 'doc' }), { code: 'exists' });
  await drive.moveFile('P', { folder: 'ROOT', path: ['en'], name: 'home' });
  assert.ok((await drive.listFolder(en.id)).some((f) => f.id === 'P' && f.name === 'home'));
  await drive.moveFile('P', { name: 'start' });
  assert.ok((await drive.listFolder(en.id)).some((f) => f.name === 'start'));
  await drive.trashFile('P');
  assert.ok(!(await drive.listFolder(en.id)).some((f) => f.id === 'P'));
  await assert.rejects(drive.moveFile('P', { name: 'x' }), /file not found/);
  await assert.rejects(drive.updateDoc('NOPE', []), /doc not found/);
  await assert.rejects(drive.setSheetTabs('NOPE', {}), /sheet not found/);
  const { changes } = await drive.listChanges(token);
  assert.ok(changes.length >= 8);
});

test('FakeDrive: a Doc given as the Docs API answers it (in tabs) is read and changed like any other', async () => {
  const { createFakeDrive: fake, MIME: M } = require('./drive-client');
  const b = require('../fixtures/docs-builder');
  const { body } = b.doc('P', 'page', [b.p('Hi')]);
  const drive = fake({ files: { ROOT: [{ id: 'P', name: 'page', mimeType: M.DOC }] }, docs: { P: { documentId: 'P', tabs: [{ documentTab: { body } }] } } });
  await drive.updateDoc('P', [{ insertText: { location: { index: 1 }, text: 'Oh ' } }]);
  assert.strictEqual(require('./doc-blocks').parseDocBlocks(await drive.getDoc('P')).blocks[0].html, '<p>Oh Hi</p>');
});

test('FakeDrive copyFile: a copy of a Doc, a Sheet or a file in a folder of the site', async () => {
  const { createFakeDrive: fake, MIME: M } = require('./drive-client');
  const drive = fake({ files: { ROOT: [{ id: 'D', name: 'd', mimeType: M.DOC }, { id: 'S', name: 's', mimeType: M.SHEET }, { id: 'B', name: 'b.png', mimeType: 'image/png' }] }, docs: { D: { documentId: 'D', body: { content: [] } } }, sheets: { S: { t: [] } }, bytes: { B: Buffer.from('x') } });
  const doc = await drive.copyFile('D', 'ROOT', ['en']);
  assert.strictEqual((await drive.getDoc(doc.id)).documentId, doc.id);
  assert.deepStrictEqual(await drive.getSheet((await drive.copyFile('S', 'ROOT')).id), { t: [] });
  assert.strictEqual(String(await drive.getFileBytes((await drive.copyFile('B', 'ROOT')).id)), 'x');
  await assert.rejects(drive.copyFile('NOPE', 'ROOT'), /file not found/);
  const named = await drive.copyFile('D', 'ROOT', ['en'], 'other');
  assert.deepStrictEqual((await drive.listFolder((await drive.listFolder('ROOT')).find((f) => f.name === 'en').id)).map((f) => f.name), ['d', 'other']);
  assert.deepStrictEqual(await drive.copyFile('D', 'ROOT', ['en'], 'other'), named, 'a copy asked again is the one already made, as Drive writes do');
});

test('FakeDrive: folders made once and found after; files uploaded into them, never over another', async () => {
  const { createFakeDrive: fake, MIME: M } = require('./drive-client');
  const drive = fake({ files: { ROOT: [] } });
  const { id } = await drive.createFolder({ folder: 'ROOT', path: ['magazine'], name: 'winter' });
  assert.deepStrictEqual(await drive.createFolder({ folder: 'ROOT', path: ['magazine'], name: 'winter' }), { id });
  const up = await drive.uploadFile({ folder: 'ROOT', path: ['magazine', 'winter'], name: 'ski.jpg', mimeType: 'image/jpeg', bytes: Buffer.from('jpg') });
  assert.deepStrictEqual((await drive.listFolder(id)).map((f) => [f.name, f.mimeType]), [['ski.jpg', 'image/jpeg']]);
  assert.strictEqual(String(await drive.getFileBytes(up.id)), 'jpg');
  await assert.rejects(drive.uploadFile({ folder: id, name: 'ski.jpg', mimeType: 'image/jpeg', bytes: Buffer.from('x') }), { code: 'exists' });
  assert.ok((await drive.listFolder('ROOT')).some((f) => f.name === 'magazine' && f.mimeType === M.FOLDER));
});
