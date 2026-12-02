'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { MIME, createFakeDrive } = require('./drive-client');
const { folderIdOf, siteToAdd, addExisting } = require('./site-add');

const ID = '1ITsRRqlBMedgNUb0y9j7vehQ-NALOvNM';

test('folderIdOf: a Drive folder\'s link or its id; anything else is none', () => {
  assert.strictEqual(folderIdOf(`https://drive.google.com/drive/folders/${ID}?usp=sharing`), ID);
  assert.strictEqual(folderIdOf(`https://drive.google.com/drive/u/0/folders/${ID}`), ID);
  assert.strictEqual(folderIdOf(`https://drive.google.com/open?id=${ID}`), ID);
  assert.strictEqual(folderIdOf(`  ${ID} `), ID);
  assert.strictEqual(folderIdOf(`https://evil.example/folders/${ID}`), null);
  assert.strictEqual(folderIdOf('https://drive.google.com/drive/my-drive'), null);
  assert.strictEqual(folderIdOf('senda'), null);
  assert.strictEqual(folderIdOf(''), null);
});

const site = ({ settings = true, pages = true, name = 'Senda' } = {}) =>
  createFakeDrive({
    files: {
      ROOTFOLDER1: [{ id: 'CONF', name: 'conf', mimeType: MIME.FOLDER }, { id: 'CONTENT', name: 'content', mimeType: MIME.FOLDER }],
      CONF: settings ? [{ id: 'SITE', name: 'site', mimeType: MIME.SHEET }] : [],
      CONTENT: pages ? [{ id: 'PAGES', name: 'pages', mimeType: MIME.FOLDER }] : [],
      PARENT: [{ id: 'ROOTFOLDER1', name: 'senda-folder', mimeType: MIME.FOLDER }, { id: 'OTHER', name: 'other', mimeType: MIME.FOLDER }, { id: 'ADOC', name: 'a doc', mimeType: MIME.DOC }],
      OTHER: [{ id: 'X', name: 'notes', mimeType: MIME.DOC }],
    },
    sheets: { SITE: { site: [['key', 'value'], ...(name ? [['name', name]] : [])] } },
  });

test('siteToAdd: a site folder with the name of its settings, else the folder\'s; another folder is not a site', async () => {
  assert.deepStrictEqual(await siteToAdd({ drive: site(), root: 'ROOTFOLDER1' }), { name: 'Senda', root: 'ROOTFOLDER1', folderUrl: 'https://drive.google.com/drive/folders/ROOTFOLDER1' });
  assert.strictEqual((await siteToAdd({ drive: site({ name: null }), root: 'ROOTFOLDER1' })).name, 'senda-folder');
  for (const drive of [site({ settings: false }), site({ pages: false })]) {
    await assert.rejects(siteToAdd({ drive, root: 'ROOTFOLDER1' }), { code: 'not_a_site' });
  }
  await assert.rejects(siteToAdd({ drive: site(), root: 'OTHER' }), { code: 'not_a_site' });
  await assert.rejects(siteToAdd({ drive: site(), root: 'ADOC' }), { code: 'not_a_site' }, 'a file, not a folder');
});

test('addExisting: a site\'s folder put in the list once, by its link; a bad link, one not shown to the person, or one not a site is said', async () => {
  const kept = [];
  const registry = { list: () => kept, add: (s) => kept.push(s) };
  const add = (text, drive = site()) => addExisting({ text, makeDrive: async ({ root }) => (root === 'ROOTFOLDER1' || root === 'OTHERFOLDER' ? drive : Promise.reject(Object.assign(new Error('File not found'), { code: 404 }))), registry });
  assert.deepStrictEqual(await add('https://drive.google.com/drive/folders/ROOTFOLDER1'), { name: 'Senda' });
  assert.deepStrictEqual(kept, [{ name: 'Senda', root: 'ROOTFOLDER1', folderUrl: 'https://drive.google.com/drive/folders/ROOTFOLDER1' }]);
  assert.deepStrictEqual(await add('ROOTFOLDER1'), { name: 'Senda' }, 'already there: kept as it is');
  assert.strictEqual(kept.length, 1);
  await assert.rejects(add('nope'), { code: 'invalid_folder' });
  await assert.rejects(add('MISSINGFOLDER'), { code: 'no_access' });
  await assert.rejects(addExisting({ text: 'OTHERFOLDER', makeDrive: async () => ({ getFileMeta: async () => { throw new Error('invalid_grant'); } }), registry }), /invalid_grant/);
  await assert.rejects(addExisting({ text: 'OTHERFOLDER', makeDrive: async () => ({ getFileMeta: async () => { throw new Error('socket hang up'); } }), registry }), /socket hang up/);
  const empty = { list: () => [], add: () => assert.fail('not added') };
  await assert.rejects(addExisting({ text: 'ROOTFOLDER1', makeDrive: async () => site({ pages: false }), registry: empty }), { code: 'not_a_site' });
});

test('addExisting: a site folder of this computer, by its full path, put in the list as a folder site; another folder is not a site', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-add-'));
  fs.mkdirSync(path.join(dir, 'conf'));
  fs.mkdirSync(path.join(dir, 'content', 'pages'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'conf', 'site.json'), JSON.stringify({ site: [['key', 'value'], ['name', 'Folha']] }));
  const kept = [];
  const registry = { list: () => kept, add: (s) => kept.push(s) };
  const makeDrive = () => assert.fail('no Drive for a folder');
  assert.deepStrictEqual(await addExisting({ text: ` ${dir} `, makeDrive, registry }), { name: 'Folha' });
  assert.deepStrictEqual(kept, [{ name: 'Folha', root: dir, folder: dir }]);
  assert.deepStrictEqual(await addExisting({ text: dir, makeDrive, registry }), { name: 'Folha' });
  assert.strictEqual(kept.length, 1);
  await assert.rejects(addExisting({ text: os.tmpdir(), makeDrive, registry }), { code: 'not_a_site' });
  const { serviceSites } = require('./local-sites');
  assert.strictEqual(serviceSites(kept)[0].folder, dir);
});
