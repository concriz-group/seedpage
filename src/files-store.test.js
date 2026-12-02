'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFilesStore, kindOf } = require('./files-store');
const { starterFolder, writeFolder } = require('./files-site');
const { loadStarter } = require('./starter-files');
const { starterSite } = require('./starter-site');
const { createFakeDrive, MIME } = require('./drive-client');
const { createDriveStore } = require('./drive-store');
const { build } = require('./pipeline');
const { refUrl } = require('./doc-content');

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cms-files-'));
// the same page in either store: references and component ids differ, nothing else
const same = (html) => String(html).replace(/(cms-ref:|https:\/\/drive\.google\.com\/file\/d\/)[^"]+/g, 'REF').replace(/<lastmod>[^<]*<\/lastmod>/g, '');

test('files store: a starter written as a folder builds the same site as in Drive, with no warnings', async () => {
  const pkg = loadStarter('restaurant');
  const dir = tempDir();
  let n = 0;
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => `c${(n += 1)}` }));
  const fromFiles = await build({ store: createFilesStore({ dir }), images: { enabled: false } });
  const site = starterSite(pkg, { images: pkg.photos });
  const fromDrive = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false } });
  assert.deepStrictEqual(fromFiles.report.warnings, []);
  assert.deepStrictEqual(fromFiles.files.map((f) => f.path).sort(), fromDrive.files.map((f) => f.path).sort());
  for (const f of fromFiles.files) assert.strictEqual(same(f.content), same(fromDrive.files.find((x) => x.path === f.path).content), f.path);
});

test('files store: a page keeps its components ids; links and images are references of the store', async () => {
  const dir = tempDir();
  await writeFolder(dir, {
    'conf/site.json': JSON.stringify({ site: [['key', 'value'], ['name', 'Shop']] }),
    'content/pages/index.json': JSON.stringify({ title: 'Home', content: [{ name: 'teaser', id: 'abc', rows: [['image', { image: 'a.png', alt: 'A' }], ['link', { link: 'About', page: 'about' }]] }] }),
    'content/pages/about.json': JSON.stringify({ title: 'About', content: [] }),
    'content/assets/a.png': Buffer.from([0x89, 0x50]),
  });
  const store = createFilesStore({ dir });
  const map = await store.map();
  assert.deepStrictEqual(map.pages.map((p) => [p.fileId, p.address]).sort(), [['content/pages/about.json', '/about/'], ['content/pages/index.json', '/']]);
  assert.strictEqual(map.settings.fileId, 'conf/site.json');
  assert.ok(map.assets.a);
  const page = await store.page('content/pages/index.json');
  const teaser = page.blocks.find((b) => b.type === 'teaser');
  assert.strictEqual(teaser.id, 'abc');
  assert.strictEqual(teaser.rows[0][1].src, refUrl('content/assets/a.png'));
  assert.strictEqual(teaser.rows[1][1].fileId, 'content/pages/about.json');
  assert.deepStrictEqual(await store.tabs('conf/site.json'), { site: [['key', 'value'], ['name', 'Shop']] });
  assert.deepStrictEqual([...(await store.bytes('content/assets/a.png'))], [0x89, 0x50]);
  const fetchBytes = store.fetchBytes({ byId: map.byId, httpGet: async () => Buffer.from('web') });
  assert.deepStrictEqual([...(await fetchBytes(refUrl('content/assets/a.png')))], [0x89, 0x50]);
  assert.strictEqual(String(await fetchBytes('https://example.com/x.png')), 'web');
  assert.strictEqual(await store.name(), path.basename(dir));
  assert.ok(Array.isArray((await store.check('content/pages/index.json', { editable: ['main'], mode: 'simple', componentTypes: ['teaser'] })).problems || []));
  assert.strictEqual(store.openUrl('page', 'content/pages/index.json'), null);
  assert.strictEqual(store.writable, true);
  assert.strictEqual(typeof store.writes().insert, 'function');
  await assert.rejects(store.bytes('../outside'), { code: 'not_found' });
});

test('files store: what a file is comes from where it is', () => {
  assert.strictEqual(kindOf('content/pages/en/index.json'), MIME.DOC);
  assert.strictEqual(kindOf('content/fragments/header.json'), MIME.DOC);
  assert.strictEqual(kindOf('conf/site.json'), MIME.SHEET);
  assert.strictEqual(kindOf('conf/templates/page.json'), MIME.SHEET);
  assert.strictEqual(kindOf('content/page-settings/en/index.json'), MIME.SHEET);
  assert.strictEqual(kindOf('content/tags.json'), MIME.SHEET);
  assert.strictEqual(kindOf('content/data/en/menu.json'), 'application/json');
  assert.strictEqual(kindOf('content/assets/hero.JPG'), 'image/jpeg');
  assert.strictEqual(kindOf('content/assets/notes'), 'application/octet-stream');
});

test('files store: a run of text removed goes whole, every heading and paragraph of it', async () => {
  const { loadSite, pageInfo } = require('./author-read');
  const { loadTheme } = require('./themes');
  const dir = tempDir();
  await writeFolder(dir, starterFolder(loadStarter('product'), { images: {} }));
  const store = createFilesStore({ dir });
  const writes = store.writes({ newId: () => `n${Math.random().toString(16).slice(2, 10)}` });
  const site = () => loadSite({ store, loadTheme });
  const address = (await site()).context.languages.pages.find((p) => p.path.endsWith('guide')).address;
  const texts = async () => (await pageInfo(await site(), address)).containers.main.filter((b) => b.type === 'text');
  await writes.identify(await site(), address);
  const before = await texts();
  assert.ok(before.length >= 2, 'the title and the steps');
  await writes.remove(await site(), address, before[before.length - 1].id);
  const after = await texts();
  assert.strictEqual(after.length, before.length - 1);
  assert.doesNotMatch(JSON.stringify(after), /Invite your team/);
});
