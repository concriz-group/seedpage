'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFilesStore } = require('./files-store');
const { createDriveStore } = require('./drive-store');
const { createFakeDrive } = require('./drive-client');
const { starterFolder, writeFolder } = require('./files-site');
const { starterSite } = require('./starter-site');
const { loadStarter } = require('./starter-files');
const { loadSite, pageInfo } = require('./author-read');
const { build } = require('./pipeline');
const { loadTheme: readTheme } = require('./themes');

const loadTheme = (name) => readTheme(name);
const ADDRESS = '/en/contact/';
const STYLED = { text: 'Book online or call us.', runs: [{ text: 'Book ' }, { text: 'online', italic: true, href: 'https://book.example/' }, { text: ' or ' }, { text: 'call us', bold: true }, { text: '.' }] };
const NEW = [{ text: 'Find us', style: 'HEADING_1' }, { text: 'Call or write to book.' }, { text: 'Open late', bold: true }, { text: 'Lunch', bullet: true }, { text: 'Dinner', bullet: true }, STYLED];

/** The contact page's run of text written again: named first, then read back and built. */
async function editText(store) {
  let n = 0;
  const writes = store.writes({ newId: () => `t${(n += 1)}` });
  const site = () => loadSite({ store, loadTheme });
  await writes.identify(await site(), ADDRESS);
  const texts = (await pageInfo(await site(), ADDRESS)).containers.main.filter((b) => b.type === 'text');
  assert.ok(texts.length && texts[0].id, 'the text is named');
  await writes.updateText(await site(), ADDRESS, texts[0].id, NEW);
  const after = (await pageInfo(await site(), ADDRESS)).containers.main.filter((b) => b.type === 'text');
  assert.strictEqual(after[0].id, texts[0].id);
  assert.match(after[0].html, /<h1>Find us<\/h1><p>Call or write to book\.<\/p><p><strong>Open late<\/strong><\/p><ul><li>Lunch<\/li><li>Dinner<\/li><\/ul><p>Book <a href="https:\/\/book\.example\/"><em>online<\/em><\/a> or <strong>call us<\/strong>\.<\/p>/);
  // parts whose text is not the paragraph's are refused
  await assert.rejects(writes.updateText(await site(), ADDRESS, texts[0].id, [{ text: 'x', runs: [{ text: 'y' }] }]), { code: 'bad_request' });
  await assert.rejects(writes.updateText(await site(), ADDRESS, 'nope', NEW), { code: 'not_found' });
  await assert.rejects(writes.updateText(await site(), ADDRESS, texts[0].id, [{ nope: 1 }]), { code: 'bad_request' });
  const { files, report } = await build({ store, images: { enabled: false } });
  assert.deepStrictEqual(report.warnings, []);
  assert.match(String(files.find((f) => f.path === ADDRESS + 'index.html').content), /Find us[\s\S]*Call or write to book/);
}

test('text: a run of text between components written again in a folder site\'s page file', async () => {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-text-'));
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos }));
  await editText(createFilesStore({ dir }));
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'content/pages/en/contact.json'), 'utf8')).content;
  const i = saved.findIndex((item) => item.h1 === 'Find us');
  assert.deepStrictEqual(saved.slice(i, i + 4).map((item) => Object.keys(item).filter((k) => k !== 'id')), [['h1'], ['p'], ['p'], ['ul']]);
  assert.deepStrictEqual(saved[i + 3].ul, ['Lunch', 'Dinner']);
  assert.deepStrictEqual(saved[i + 4].p, STYLED.runs);
});

test('text: a run of text between components written again in a Drive site\'s Doc', async () => {
  const fake = starterSite(loadStarter('restaurant'), { values: {}, images: {} });
  await editText(createDriveStore({ drive: createFakeDrive(fake), rootFolderId: fake.rootId }));
});
