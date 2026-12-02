'use strict';

const { createDriveStore } = require('./drive-store');

const test = require('node:test');
const assert = require('node:assert');
const { fake, b, buildDemo, pageHtml, withSettings } = require('../fixtures/build-helpers');

const { ID, marker } = fake;
const built = (out) => out.report.pages.map((p) => p.path).sort();

/** The demo's files with one entry's modifiedTime changed, as Drive reports an edit. */
function touched(fileId, time = '2026-09-14T11:00:00.000Z') {
  const files = JSON.parse(JSON.stringify(fake.files));
  for (const list of Object.values(files)) for (const f of list) if (f.id === fileId) f.modifiedTime = time;
  return files;
}

const again = async (overrides = {}, previousState) => buildDemo({ ...overrides, previousState });

test('cache: a build without changes renders no page; a changed page rebuilds only itself', async () => {
  const first = await buildDemo();
  const second = await again({}, first.state);
  assert.deepStrictEqual(built(second), []);
  assert.strictEqual(second.report.skipped, 4);
  const edited = await again({ files: touched(ID.CONTATO) }, first.state);
  assert.deepStrictEqual(built(edited), ['/contato/']);
  assert.strictEqual(edited.report.full, false);
});

test('cache: a changed fragment rebuilds the pages showing it', async () => {
  const first = await buildDemo();
  assert.deepStrictEqual(built(await again({ files: touched(ID.FRAG_CTA) }, first.state)), ['/produtos/racao-premium/']);
  assert.deepStrictEqual(built(await again({ files: touched(ID.FRAG_HEADER) }, first.state)), ['/', '/contato/', '/produtos/', '/produtos/racao-premium/']);
});

test('cache: settings of a page or of a fragment rebuild what they lay out', async () => {
  const first = await buildDemo();
  assert.deepStrictEqual(built(await again({ files: touched(ID.RACAO_SETTINGS) }, first.state)), ['/produtos/racao-premium/']);
  assert.strictEqual(built(await again({ files: touched(ID.HEADER_SETTINGS) }, first.state)).length, 4);
});

test('cache: site settings, policies and templates rebuild every page', async () => {
  const first = await buildDemo();
  for (const id of [ID.SETTINGS, ID.POLICIES, ID.TPL_PRODUCT]) {
    const out = await again({ files: touched(id) }, first.state);
    assert.strictEqual(out.report.full, true, id);
    assert.strictEqual(built(out).length, 4, id);
  }
});

test('cache: a listed page that keeps its summary rebuilds alone; a new title rebuilds the pages showing it', async () => {
  const first = await buildDemo();
  const sameSummary = await again({ files: touched(ID.RACAO) }, first.state);
  assert.deepStrictEqual(built(sameSummary), ['/produtos/racao-premium/']);
  const docs = { [ID.RACAO]: b.doc(ID.RACAO, 'racao-premium', [marker('main'), b.h1('Ração Premium 20kg'), marker('aside')]) };
  const renamed = await again({ docs, files: touched(ID.RACAO) }, first.state);
  assert.deepStrictEqual(built(renamed), ['/', '/contato/', '/produtos/', '/produtos/racao-premium/']);
  assert.match(pageHtml(renamed, '/produtos/index.html'), /Ração Premium 20kg/);
});

test('cache: a page asked for is rebuilt before Drive reports its change', async () => {
  const first = await buildDemo();
  const out = await again({ forcePaths: ['/contato/'] }, first.state);
  assert.deepStrictEqual(built(out), ['/contato/']);
});

test('cache: a new SeedPage code version rebuilds every page once', async () => {
  const first = await buildDemo({ codeVersion: 'a' });
  assert.strictEqual(built(await again({ codeVersion: 'b' }, first.state)).length, 4);
  assert.strictEqual(built(await buildDemo({ codeVersion: 'a', previousState: first.state })).length, 0);
});

test('cache: a theme token in the site settings changes the stylesheet on the full build it forces', async () => {
  const first = await buildDemo();
  const out = await again({ sheets: withSettings([], { theme: [['token', 'value'], ['color-primary', '#000000']] }), files: touched(ID.SETTINGS) }, first.state);
  assert.match(pageHtml(out, '/styles.css'), /--color-primary: #000000;/);
});

test('cache: summaries of unchanged pages come from the build state, unless their image address expires', async () => {
  const first = await buildDemo();
  const drive = fake.makeDrive({ files: touched(ID.CONTATO) });
  const read = [];
  const getDoc = drive.getDoc;
  drive.getDoc = (id) => read.push(id) && getDoc(id);
  const { build } = require('./pipeline');
  await build({ store: createDriveStore({ drive: drive, rootFolderId: ID.ROOT }), images: { enabled: false }, previousState: first.state });
  assert.deepStrictEqual(read.sort(), [ID.FRAG_FOOTER, ID.FRAG_HEADER, ID.CONTATO, ID.RACAO].sort(), 'the product page shows a Google image address, which expires');
});

test('cache: a build of some pages rewrites the search index and the stylesheet as a full build would', async () => {
  const first = await buildDemo();
  const docs = { [ID.CONTATO]: b.doc(ID.CONTATO, 'contato', [marker('main'), b.h1('Contato'), b.p([b.t('Zebrafalante')])]) };
  const edited = await again({ docs, files: touched(ID.CONTATO) }, first.state);
  assert.strictEqual(edited.report.full, false);
  const scratch = await buildDemo({ docs, files: touched(ID.CONTATO) });
  for (const file of ['/search-index.json', '/styles.css']) assert.strictEqual(pageHtml(edited, file), pageHtml(scratch, file), file);
  assert.match(pageHtml(edited, '/search-index.json'), /Zebrafalante/);
  assert.match(pageHtml(edited, '/search-index.json'), /racao-premium/);
  const unchanged = await again({ docs, files: touched(ID.CONTATO) }, edited.state);
  assert.ok(!unchanged.files.some((f) => f.path === '/search-index.json'), 'nothing rebuilt, nothing rewritten');
});

test('cache: a build state of an older version rebuilds every page', async () => {
  const first = await buildDemo();
  assert.strictEqual(built(await again({}, { ...first.state, version: 1 })).length, 4);
});
