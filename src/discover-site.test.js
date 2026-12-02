'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { discoverSite, fileSlug, addressOf } = require('./discover-site');
const { driveSite, fileIdFor } = require('./drive-site');
const { createFakeDrive, MIME } = require('./drive-client');
const { exampleDoc } = require('./example-doc');

const doc = (title) => exampleDoc({ documentId: 'x', title, blocks: [{ h1: title }] });
const tabs = { properties: [['key', 'value']] };

function fakeOf(spec) {
  const site = driveSite(spec);
  return { site, drive: createFakeDrive(site) };
}

const SPEC = {
  id: 'S',
  conf: { site: { site: [['key', 'value']] }, policies: { policies: [] }, templates: { page: {}, article: {} } },
  content: {
    pages: { index: doc('Home'), 'about/index': doc('About'), 'about/team': doc('Team'), '_draft': doc('No') },
    pageSettings: { 'about/team': tabs },
    fragments: { header: doc('Header') },
    fragmentSettings: { header: tabs },
    assets: { 'logo.png': Buffer.from('png'), 'img/hero.JPG': Buffer.from('jpg') },
    data: { menu: Buffer.from('[]'), trips: { trips: [] } },
  },
};

test('discoverSite: conf Sheets, templates and every content tree by path', async () => {
  const { site, drive } = fakeOf(SPEC);
  const map = await discoverSite(drive, site.rootId);
  assert.deepStrictEqual(map.warnings, []);
  assert.strictEqual(map.settings.fileId, fileIdFor('S', 'conf', 'site'));
  assert.strictEqual(map.policies.fileId, fileIdFor('S', 'conf', 'policies'));
  assert.strictEqual(map.resources, null);
  assert.deepStrictEqual(Object.keys(map.templates).sort(), ['article', 'page']);
  assert.deepStrictEqual(map.pages.map((p) => [p.path, p.address, p.slug]), [
    ['index', '/', 'index'],
    ['about/index', '/about/', 'index'],
    ['about/team', '/about/team/', 'team'],
  ]);
  assert.deepStrictEqual(Object.keys(map.pageSettings), ['about/team']);
  assert.deepStrictEqual(Object.keys(map.fragments), ['header']);
  assert.deepStrictEqual(Object.keys(map.fragmentSettings), ['header']);
  assert.deepStrictEqual(Object.fromEntries(Object.entries(map.assets).map(([k, a]) => [k, a.address])), { 'logo': '/assets/logo.png', 'img/hero': '/assets/img/hero.jpg' });
  assert.deepStrictEqual(Object.fromEntries(Object.entries(map.data).map(([k, d]) => [k, d.kind])), { menu: 'json', trips: 'sheet' });
  assert.deepStrictEqual(map.byId[fileIdFor('S', 'pages', 'about/team')], { kind: 'page', path: '/about/team/', name: 'about/team' });
  assert.strictEqual(map.byId[fileIdFor('S', 'conf', 'site')].kind, 'config');
  assert.strictEqual(map.rightsFolderId, fileIdFor('S', 'content'));
  assert.strictEqual(map.folders.pages, fileIdFor('S', 'pages'));
  assert.ok(map.folderIds.includes(fileIdFor('S', 'pages_dir_about')));
});

test('discoverSite: a folder without conf, content or settings warns', async () => {
  const drive = createFakeDrive({ files: { ROOT: [{ id: 'X', name: 'notes', mimeType: MIME.DOC }] } });
  const map = await discoverSite(drive, 'ROOT');
  assert.deepStrictEqual(map.warnings, [
    { code: 'missing_folder', folder: 'conf' },
    { code: 'missing_folder', folder: 'content' },
    { code: 'missing_site_settings' },
    { code: 'missing_folder', folder: 'pages' },
  ]);
  assert.deepStrictEqual(map.pages, []);
  assert.strictEqual(map.rightsFolderId, 'ROOT');
});

test('discoverSite: two Docs at one address warn; a drive that lists whole trees is used as is', async () => {
  const { site } = fakeOf({ id: 'D', content: { pages: { 'about/index': doc('A'), about: doc('B') } } });
  const drive = createFakeDrive(site);
  drive.listTree = async () => site.files;
  const map = await discoverSite(drive, site.rootId);
  assert.deepStrictEqual(map.warnings.filter((w) => w.code === 'duplicate_url').map((w) => w.path), ['/about/']);
  assert.strictEqual(drive.calls.listFolder, 0);
});

test('discoverSite: folders deeper than the limit warn', async () => {
  const deep = 'a/b/c/d/e/f/g/h/i/j/page';
  const { site, drive } = fakeOf({ id: 'Z', content: { pages: { [deep]: doc('Deep') } } });
  const map = await discoverSite(drive, site.rootId);
  assert.deepStrictEqual(map.pages, []);
  assert.deepStrictEqual(map.warnings, [{ code: 'missing_site_settings' }, { code: 'max_depth_exceeded', path: 'a/b/c/d/e/f/g/h/i/' }]);
});

test('fileSlug and addressOf', () => {
  assert.strictEqual(fileSlug('Ração Premium.docx'), 'racao-premium');
  assert.strictEqual(fileSlug('_draft'), null);
  assert.strictEqual(fileSlug('~tmp'), null);
  assert.strictEqual(fileSlug('!!!'), null);
  assert.strictEqual(addressOf('index'), '/');
  assert.strictEqual(addressOf('en/index'), '/en/');
  assert.strictEqual(addressOf('en/about'), '/en/about/');
});

test('discoverSite: conf/site is the Sheet named site, never one whose name only slugs to it (site.config of v0)', async () => {
  const drive = createFakeDrive({
    files: {
      R: [{ id: 'CONF', name: 'conf', mimeType: MIME.FOLDER }, { id: 'CONTENT', name: 'content', mimeType: MIME.FOLDER }],
      CONF: [{ id: 'NEW', name: 'site', mimeType: MIME.SHEET }, { id: 'OLD', name: 'site.config', mimeType: MIME.SHEET }],
      CONTENT: [],
    },
    sheets: { NEW: {}, OLD: {} },
  });
  assert.strictEqual((await discoverSite(drive, 'R')).settings.fileId, 'NEW');
});

test('discoverSite: the folders of content/assets, empty ones too', async () => {
  const drive = createFakeDrive({
    files: {
      R: [{ id: 'CONF', name: 'conf', mimeType: MIME.FOLDER }, { id: 'CONTENT', name: 'content', mimeType: MIME.FOLDER }],
      CONF: [], CONTENT: [{ id: 'A', name: 'assets', mimeType: MIME.FOLDER }],
      A: [{ id: 'M', name: 'Magazine', mimeType: MIME.FOLDER }, { id: 'E', name: 'empty', mimeType: MIME.FOLDER }],
      M: [{ id: 'P', name: 'ski.jpg', mimeType: 'image/jpeg' }, { id: 'W', name: 'winter', mimeType: MIME.FOLDER }], E: [], W: [],
    },
  });
  const map = await discoverSite(drive, 'R');
  assert.deepStrictEqual(map.assetFolders, [{ path: 'magazine', name: 'Magazine', id: 'M' }, { path: 'magazine/winter', name: 'winter', id: 'W' }, { path: 'empty', name: 'empty', id: 'E' }]);
  assert.deepStrictEqual(Object.keys(map.assets), ['magazine/ski']);
});

test('discoverSite: content models in conf/models and items under content/items by path', async () => {
  const { site, drive } = fakeOf({ id: 'S', conf: { site: { site: [] }, models: { event: tabs } }, content: { pages: { index: doc('Home') }, items: { 'event/2027/jazz': doc('x'), 'event/old': doc('y') } } });
  const map = await discoverSite(drive, site.rootId);
  assert.deepStrictEqual(Object.keys(map.models), ['event']);
  assert.deepStrictEqual(map.items.map((i) => [i.path, i.slug]), [['event/2027/jazz', 'jazz'], ['event/old', 'old']]);
  assert.strictEqual(map.byId[fileIdFor('S', 'items', 'event/2027/jazz')].kind, 'item');
  assert.strictEqual(map.byId[fileIdFor('S', 'model', 'event')].kind, 'model');
  assert.ok(map.folders.models && map.folders.items);
});
