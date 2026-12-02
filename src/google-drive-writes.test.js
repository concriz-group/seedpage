'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createGoogleDrive, MIME } = require('./drive-client');

// the googleapis calls the writes make, against a small Drive of folders and files
function googleFake() {
  const files = new Map([['ROOT', { id: 'ROOT', name: 'site', mimeType: MIME.FOLDER, parents: [] }], ['DOC', { id: 'DOC', name: 'page', mimeType: MIME.DOC, parents: ['ROOT'] }]]);
  const calls = [];
  let n = 0;
  const quoted = (q, key) => (q.match(new RegExp(`${key} = '((?:[^'\\\\]|\\\\.)*)'`)) || [])[1]?.replace(/\\'/g, "'");
  const drive = {
    files: {
      list: async ({ q }) => {
        const parent = q.match(/'([^']+)' in parents/)[1];
        const name = quoted(q, 'name');
        const folder = /mimeType = 'application\/vnd.google-apps.folder'/.test(q);
        return { data: { files: [...files.values()].filter((f) => f.parents.includes(parent) && !f.trashed && (!name || f.name === name) && (!folder || f.mimeType === MIME.FOLDER)) } };
      },
      create: async ({ requestBody, media }) => {
        const id = `NEW${(n += 1)}`;
        files.set(id, { id, ...requestBody, bytes: media ? await read(media.body) : null });
        calls.push(['create', requestBody.name, requestBody.mimeType || media?.mimeType, requestBody.parents[0]]);
        return { data: { id } };
      },
      copy: async ({ fileId, requestBody }) => {
        const id = `COPY${(n += 1)}`;
        files.set(id, { ...files.get(fileId), id, ...requestBody });
        calls.push(['copy', fileId, requestBody.name, requestBody.parents[0]]);
        return { data: { id } };
      },
      get: async ({ fileId }) => ({ data: { parents: files.get(fileId).parents } }),
      update: async ({ fileId, addParents, removeParents, requestBody = {}, media }) => {
        const f = files.get(fileId);
        if (addParents) f.parents = [addParents];
        Object.assign(f, requestBody);
        if (media) f.bytes = await read(media.body);
        calls.push(['update', fileId, addParents || null, removeParents || null, requestBody]);
        return { data: {} };
      },
    },
  };
  const docs = { documents: { batchUpdate: async ({ documentId, requestBody }) => (calls.push(['docs', documentId, requestBody.requests.length]), { data: {} }) } };
  const sheets = {
    spreadsheets: {
      get: async () => ({ data: { sheets: [{ properties: { title: 'Sheet1', sheetId: 0 } }] } }),
      batchUpdate: async ({ requestBody }) => (calls.push(['sheets', requestBody.requests]), { data: {} }),
      values: {
        batchClear: async ({ requestBody }) => (calls.push(['clear', requestBody.ranges]), { data: {} }),
        batchUpdate: async ({ requestBody }) => (calls.push(['values', requestBody.data]), { data: {} }),
        update: async ({ range, requestBody }) => (calls.push(['put', range, requestBody.values]), { data: {} }),
        get: async () => ({ data: { values: [['key', 'value'], ['name', 'S']] } }),
        append: async ({ range, requestBody }) => (calls.push(['append', range, requestBody.values]), { data: {} }),
      },
    },
  };
  return { files, calls, google: { drive, docs, sheets } };
}

async function read(body) {
  const chunks = [];
  for await (const c of body) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks);
}

test('google drive writes: new Docs and Sheets in folders made on the way, never over a file of that name', async () => {
  const { files, calls, google } = googleFake();
  const drive = createGoogleDrive(google);
  const { id } = await drive.createFile({ folder: 'ROOT', path: ['en', 'about'], name: 'team', kind: 'doc' });
  assert.deepStrictEqual(calls.map((c) => c.slice(0, 3)), [['create', 'en', MIME.FOLDER], ['create', 'about', MIME.FOLDER], ['create', 'team', MIME.DOC]]);
  assert.deepStrictEqual(files.get(id).parents, ['NEW2'], 'in the folder made last');
  await drive.createFile({ folder: 'ROOT', path: ['en'], name: 'cfg', kind: 'sheet' });
  assert.strictEqual(calls.at(-1)[2], MIME.SHEET);
  assert.strictEqual(calls.filter((c) => c[1] === 'en').length, 1, 'a folder there is used, not made twice');
  await assert.rejects(drive.createFile({ folder: 'ROOT', name: 'page', kind: 'doc' }), { code: 'exists' });
});

test('google drive writes: copies (asked again: the same one), moves and renames, the trash, folders and uploads', async () => {
  const { files, calls, google } = googleFake();
  const drive = createGoogleDrive(google);
  const copy = await drive.copyFile('DOC', 'ROOT', ['en'], 'page-copy');
  assert.deepStrictEqual(await drive.copyFile('DOC', 'ROOT', ['en'], 'page-copy'), copy, 'a copy asked again is the one already made');
  await drive.moveFile(copy.id, { folder: 'ROOT', path: [], name: 'moved' });
  assert.deepStrictEqual([files.get(copy.id).parents, files.get(copy.id).name], [['ROOT'], 'moved']);
  await drive.moveFile('DOC', { name: 'renamed' });
  assert.deepStrictEqual(calls.at(-1), ['update', 'DOC', null, null, { name: 'renamed' }]);
  await drive.trashFile('DOC');
  assert.strictEqual(files.get('DOC').trashed, true);
  const folder = await drive.createFolder({ folder: 'ROOT', path: ['assets'], name: 'photos' });
  assert.deepStrictEqual(await drive.createFolder({ folder: 'ROOT', path: ['assets'], name: 'photos' }), folder);
  const up = await drive.uploadFile({ folder: 'ROOT', path: ['assets', 'photos'], name: 'a.png', mimeType: 'image/png', bytes: Buffer.from('png') });
  assert.deepStrictEqual([files.get(up.id).parents, String(files.get(up.id).bytes)], [[folder.id], 'png']);
  await assert.rejects(drive.uploadFile({ folder: folder.id, name: 'a.png', mimeType: 'image/png', bytes: Buffer.from('x') }), { code: 'exists' });
  await drive.setText(up.id, '[]');
  assert.strictEqual(String(files.get(up.id).bytes), '[]');
});

test('google drive writes: Doc changes, Sheet tabs (a new Sheet\'s first tab replaced), values and a site setting', async () => {
  const { calls, google } = googleFake();
  const drive = createGoogleDrive(google);
  await drive.updateDoc('DOC', [{ insertText: { location: { index: 1 }, text: 'x' } }]);
  await drive.updateDoc('DOC', []);
  assert.deepStrictEqual(calls, [['docs', 'DOC', 1]], 'nothing is sent for no change');
  calls.length = 0;
  await drive.setSheetTabs('S', { properties: [['key', 'value']], layout: [['component_id']] }, { replaceFirst: true });
  assert.deepStrictEqual(calls, [
    ['sheets', [{ addSheet: { properties: { title: 'properties' } } }, { addSheet: { properties: { title: 'layout' } } }, { deleteSheet: { sheetId: 0 } }]],
    ['clear', ["'properties'", "'layout'"]],
    ['values', [{ range: "'properties'!A1", values: [['key', 'value']] }, { range: "'layout'!A1", values: [['component_id']] }]],
  ]);
  calls.length = 0;
  await drive.setSheetValues('S', [['a']]);
  await drive.setSiteValue('S', 'name', 'Senda');
  await drive.setSiteValue('S', 'domain', 'https://x');
  assert.deepStrictEqual(calls, [['put', "'Sheet1'!A1", [['a']]], ['put', "'site'!B2", [['Senda']]], ['append', "'site'!A1", [['domain', 'https://x']]]]);
});

test('google drive: a Doc\'s image fetched with the reader\'s own client; without a client there is none', async () => {
  const asked = [];
  const auth = { request: async (o) => (asked.push(o), { data: new Uint8Array([1, 2]).buffer }) };
  const drive = createGoogleDrive({ ...googleFake().google, auth });
  assert.deepStrictEqual([...(await drive.getImageBytes('https://lh7-rt.googleusercontent.com/docsz/x'))], [1, 2]);
  assert.deepStrictEqual(asked, [{ url: 'https://lh7-rt.googleusercontent.com/docsz/x', responseType: 'arraybuffer' }]);
  assert.strictEqual(createGoogleDrive(googleFake().google).getImageBytes, undefined);
});
