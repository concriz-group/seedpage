'use strict';

// A site only on this computer moved into Google Drive (specs/057-site-storage, SC-004): its folder
// read as a package and written as a Drive site gives the same pages, apart from image addresses.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { starterFolder, folderPackage, writeFolder } = require('./files-site');
const { loadStarter, listStarters } = require('./starter-files');
const { starterSite } = require('./starter-site');
const { createFilesStore } = require('./files-store');
const { createDriveStore } = require('./drive-store');
const { createFakeDrive } = require('./drive-client');
const { build } = require('./pipeline');

// an image is named by its path in the folder and by its file in Drive: the same picture
const sameImages = (html) =>
  html
    .replace(/cms-ref:content%2Fassets%2F([^"'\s)]+)/g, (m, f) => `IMG_${decodeURIComponent(f).replace(/[^A-Za-z0-9_-]/g, '_')}`)
    .replace(/https:\/\/drive\.google\.com\/file\/d\/STARTER_site_asset_([A-Za-z0-9_-]+)\/view/g, 'IMG_$1')
    .replace(/cms-ref:STARTER_site_asset_([A-Za-z0-9_-]+)/g, 'IMG_$1');

async function bothWays(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-move-'));
  await writeFolder(dir, files);
  const here = await build({ store: createFilesStore({ dir }), images: { enabled: false } });
  const { pkg, images, blocked } = folderPackage(files);
  const site = starterSite(pkg, { images });
  const there = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false } });
  const pages = (out) => Object.fromEntries(out.files.filter((f) => f.path.endsWith('.html')).map((f) => [f.path, sameImages(String(f.content))]));
  return { here: pages(here), there: pages(there), blocked, warnings: [here.report.warnings, there.report.warnings] };
}

test('folder to Drive: every starter gives the same pages from its folder and from Drive', async () => {
  for (const name of listStarters()) {
    const pkg = loadStarter(name);
    const { here, there, blocked } = await bothWays(starterFolder(pkg, { images: pkg.photos }));
    assert.deepStrictEqual(blocked, [], name);
    assert.ok(Object.keys(here).length > 1, name);
    assert.deepStrictEqual(there, here, name);
  }
});

test('folder to Drive: tags, policies, resources and an image in a subfolder go too', async () => {
  const pkg = loadStarter('restaurant');
  const files = starterFolder(pkg, { images: pkg.photos });
  const home = 'content/pages/en/index.json';
  const model = JSON.parse(files[home]);
  // inside the page's container, next to its lead text
  model.content.splice(model.content.findIndex((b) => b.name === 'lead') + 1, 0, { name: 'image', rows: [[{ image: 'photos/table.jpg', alt: 'A table' }, 'Our big table.']] });
  const edited = {
    ...files,
    [home]: `${JSON.stringify(model, null, 2)}\n`,
    'content/assets/photos/table.jpg': Buffer.from('jpeg'),
    'content/tags.json': `${JSON.stringify({ tags: [['tag', 'en'], ['lunch', 'Lunch']] })}\n`,
    'conf/resources.json': `${JSON.stringify({ resources: [['address', 'where'], ['https://stats.example/s.js', '**']] })}\n`,
  };
  const { here, there } = await bothWays(edited);
  assert.match(here['/en/index.html'], /IMG_photos_table_jpg/);
  assert.match(here['/en/index.html'], /stats\.example/);
  assert.deepStrictEqual(there, here);
});
