'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { starterFolder, folderPackage, readFolder, writeFolder } = require('./files-site');
const { loadStarter, listStarters } = require('./starter-files');

const text = (files) => Object.fromEntries(Object.entries(files).map(([k, v]) => [k, Buffer.isBuffer(v) ? v.toString('base64') : v]));

test('folderPackage: every starter\'s folder read back as the same package, written again file for file', () => {
  for (const name of listStarters()) {
    const pkg = loadStarter(name);
    const files = starterFolder(pkg, { images: pkg.photos });
    const back = folderPackage(files);
    assert.deepStrictEqual(back.blocked, [], name);
    assert.deepStrictEqual(text(starterFolder(back.pkg, { images: back.images })), text(files), name);
  }
});

test('folderPackage: what the author interface adds to a folder site, kept; files it cannot carry, named', () => {
  const pkg = loadStarter('restaurant');
  const files = {
    ...starterFolder(pkg, { images: pkg.photos }),
    'conf/policies.json': '{"policies":[["template","container"]]}\n',
    'conf/resources.json': '{"resources":[["name","url"]]}\n',
    'content/tags.json': '{"tags":[["tag","en"],["menu","Menu"]]}\n',
    'content/assets/photos/a.jpg': Buffer.from('jpeg'),
    'README.md': '# Bistro\n',
    '.gitignore': '.trash/\n',
    'content/notes.txt': 'what is this',
  };
  const back = folderPackage(files);
  assert.deepStrictEqual(back.pkg.conf.policies, { policies: [['template', 'container']] });
  assert.deepStrictEqual(back.pkg.conf.resources, { resources: [['name', 'url']] });
  assert.deepStrictEqual(back.pkg.tags, { tags: [['tag', 'en'], ['menu', 'Menu']] });
  assert.strictEqual(back.images['photos/a.jpg'].toString(), 'jpeg');
  assert.strictEqual(back.pkg.manifest.title, pkg.manifest.title, 'the site\'s name, from its settings');
  assert.deepStrictEqual(back.blocked, ['content/notes.txt'], 'the README and the Git files are not the site\'s');
  const again = starterFolder(back.pkg, { images: back.images });
  for (const file of ['conf/policies.json', 'conf/resources.json', 'content/tags.json', 'content/assets/photos/a.jpg']) assert.ok(file in again, file);
});

test('readFolder: a site folder\'s files, without Git\'s own or the trash', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-read-'));
  await writeFolder(dir, { 'conf/site.json': '{}\n', 'content/assets/a.png': Buffer.from([1]), '.git/HEAD': 'ref', '.trash/x/y.json': '{}' });
  const files = await readFolder(dir);
  assert.deepStrictEqual(Object.keys(files).sort(), ['conf/site.json', 'content/assets/a.png']);
  assert.ok(Buffer.isBuffer(files['content/assets/a.png']));
});
