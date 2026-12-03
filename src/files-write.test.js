'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFilesStore } = require('./files-store');
const { starterFolder, writeFolder } = require('./files-site');
const { loadStarter } = require('./starter-files');
const { loadSite, pageInfo, siteInfo } = require('./author-read');
const { build } = require('./pipeline');
const { refUrl } = require('./doc-content');
const { loadTheme: readTheme } = require('./themes');

const HOME = '/en/';

/** The restaurant starter as a folder of its own, its store, its operations and the site as read now. */
async function folderSite() {
  const pkg = loadStarter('restaurant');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-write-'));
  let n = 0;
  await writeFolder(dir, starterFolder(pkg, { images: pkg.photos, newId: () => `s${(n += 1)}` }));
  const store = createFilesStore({ dir });
  let m = 0;
  const writes = store.writes({ newId: () => `w${(m += 1)}` });
  const site = () => loadSite({ store, loadTheme: (name) => readTheme(name) });
  const file = (rel) => JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'));
  return { dir, store, writes, site, file };
}
const ids = (list) => list.map((c) => c.id);

test('files writes: components inserted, changed, moved and removed in the page file, readable', async () => {
  const { writes, site, file } = await folderSite();
  const before = (await pageInfo(await site(), HOME)).containers.main;
  const { id } = await writes.insert(await site(), HOME, { container: 'main', index: 1, type: 'cta', variants: ['band-dark'] });
  let main = (await pageInfo(await site(), HOME)).containers.main;
  assert.deepStrictEqual(ids(main), [before[0].id, id, ...ids(before.slice(1))]);
  assert.deepStrictEqual([main[1].type, main[1].variants], ['cta', ['band-dark']]);
  const saved = file('content/pages/en/index.json').content.find((c) => c.id === id);
  assert.deepStrictEqual([saved.name, saved.variants], ['cta', ['band-dark']]);

  await writes.update(await site(), HOME, id, { rows: [[[{ text: 'Book', style: 'HEADING_2' }, { text: 'Call us' }], { text: 'Contact', href: refUrl('content/pages/en/contact.json') }]], variants: [] });
  main = (await pageInfo(await site(), HOME)).containers.main;
  assert.match(main[1].rows[0][0].html, /<h2>Book<\/h2><p>Call us<\/p>/);
  assert.strictEqual(main[1].rows[0][1].fileId, 'content/pages/en/contact.json');
  assert.deepStrictEqual(main[1].variants, []);

  await writes.move(await site(), HOME, id, { container: 'main', index: 0 });
  main = (await pageInfo(await site(), HOME)).containers.main;
  assert.strictEqual(main[0].id, id);
  assert.match(main[0].rows[0][0].html, /Book/, 'moved with its content');

  await writes.remove(await site(), HOME, id);
  assert.deepStrictEqual(ids((await pageInfo(await site(), HOME)).containers.main), ids(before));
  await assert.rejects(writes.remove(await site(), HOME, 'nope'), { code: 'not_found' });

  const { report } = await build({ store: createFilesStore({ dir: (await folderSite()).dir }), images: { enabled: false } });
  assert.deepStrictEqual(report.warnings, []);
});

test('files writes: layout, properties, site settings, tags, policies and a template, as JSON tabs', async () => {
  const { writes, site, file } = await folderSite();
  const [first] = (await pageInfo(await site(), HOME)).containers.main;
  await writes.layout(await site(), HOME, first.id, { spans: { md: 6 } });
  assert.ok(file('content/page-settings/en/index.json').layout.some((row) => row.includes(first.id)));
  await writes.properties(await site(), HOME, { description: 'Fresh food' });
  assert.strictEqual((await pageInfo(await site(), HOME)).properties.description, 'Fresh food');
  await writes.siteSettings(await site(), { name: 'Folha' });
  assert.strictEqual((await siteInfo(await site())).name, 'Folha');
  await writes.saveTag(await site(), { tag: { key: 'news', title: 'News' }, created: true });
  assert.ok((await siteInfo(await site())).tags.some((t) => t.key === 'news'));
  assert.ok(file('content/tags.json').tags);
  await writes.deleteTag(await site(), { key: 'news' });
  await writes.savePolicy(await site(), { name: 'Text only', allowed: ['title'] });
  assert.deepStrictEqual(file('conf/policies.json').policies[1], ['text-only', 'title']);
  const s = await site();
  await writes.saveStructure(s, 'page', s.context.templates.page.structure);
  await writes.templateLayout(await site(), 'page', 'main', { spans: { md: 8 } });
  assert.ok(file('conf/templates/page.json').layout.some((row) => row.includes('main')));
});

test('files writes: pages made, copied, moved, translated and removed; fragments and assets', async () => {
  const { dir, writes, site, file } = await folderSite();
  const { address } = await writes.createPage(await site(), { parent: HOME, name: 'Events', template: 'page', title: 'Events' });
  assert.strictEqual(address, '/en/events/');
  const made = file('content/pages/en/events.json');
  assert.ok(made.content.some((c) => c.h1 === 'Events'));
  assert.strictEqual((await pageInfo(await site(), address)).title, 'Events');
  await writes.copyPage(await site(), address, { parent: HOME, name: 'Events 2' });
  await writes.movePage(await site(), '/en/events-2/', { parent: HOME, name: 'Shows' });
  assert.ok(fs.existsSync(path.join(dir, 'content/pages/en/shows.json')));
  await writes.translatePage(await site(), address, 'pt-BR');
  assert.ok((await siteInfo(await site())).pages.some((p) => p.address === '/pt-br/events/'));
  await writes.deletePage(await site(), '/en/shows/');
  assert.ok(!fs.existsSync(path.join(dir, 'content/pages/en/shows.json')));
  assert.ok(fs.readdirSync(path.join(dir, '.trash')).length, 'kept in the trash');

  await writes.createFragmentFolder(await site(), { name: 'promos' });
  const { key } = await writes.createFragment(await site(), { folder: 'promos', name: 'Summer' });
  assert.ok((await siteInfo(await site())).fragments.includes(key));
  await writes.deleteFragment(await site(), { key });

  await writes.createAssetFolder(await site(), { name: 'Logos' });
  await writes.uploadAsset(await site(), { folder: 'logos', name: 'mark.png', mimeType: 'image/png', data: Buffer.from([0x89, 0x50]).toString('base64') });
  assert.ok((await siteInfo(await site())).assets.some((a) => a.path === 'logos/mark' && a.image));
});

test('files writes: the checker\'s fixes and names for text, on the page file', async () => {
  const { dir, writes, site, file } = await folderSite();
  const page = 'content/pages/en/about.json';
  await writes.fix(await site(), '/en/about/', { kind: 'insert-marker', name: 'aside' });
  assert.strictEqual(file(page).content.filter((c) => c.name === 'aside').length, 1);
  await assert.rejects(writes.fix(await site(), '/en/about/', { kind: 'nope', name: 'x' }), { code: 'unknown_fix' });
  await assert.rejects(writes.fix(await site(), '/en/about/', { kind: 'remove', start: -1 }), { code: 'not_found' });
  const model = file(page);
  fs.writeFileSync(path.join(dir, page), JSON.stringify({ ...model, content: [...model.content, { p: 'Loose text' }, { p: 'More' }] }));
  await writes.identify(await site(), '/en/about/');
  const after = file(page).content;
  assert.ok(after.find((c) => c.p === 'Loose text').id, 'a run of text named by its first paragraph');
  assert.strictEqual(after.find((c) => c.p === 'More').id, undefined);
  const text = (await pageInfo(await site(), '/en/about/')).containers.main.find((c) => c.type === 'text');
  assert.ok(text.id);
});

test('files writes: a marker removed, renamed, inserted before a block or moved there; components without ids get them', async () => {
  const { dir, store, writes, site, file } = await folderSite();
  const page = 'content/pages/en/about.json';
  const model = file(page);
  fs.writeFileSync(path.join(dir, page), JSON.stringify({ ...model, content: [{ name: 'aside', rows: [] }, { name: 'title', rows: [['Hi']] }, { name: 'main', rows: [] }, ...model.content.filter((c) => c.name !== 'main')] }));
  const startOf = async (pick) => (await store.page(page)).blocks.find(pick).start;
  await writes.fix(await site(), '/en/about/', { kind: 'rename', name: 'side', start: await startOf((b) => b.type === 'aside') });
  assert.strictEqual(file(page).content[0].name, 'side');
  await writes.fix(await site(), '/en/about/', { kind: 'remove', start: await startOf((b) => b.type === 'side') });
  assert.strictEqual(file(page).content[0].name, 'title');
  await writes.fix(await site(), '/en/about/', { kind: 'move-marker-before', name: 'main', start: await startOf((b) => b.type === 'title') });
  const names = file(page).content.map((c) => c.name);
  assert.deepStrictEqual(names.slice(0, 2), ['main', 'title']);
  assert.strictEqual(names.filter((n) => n === 'main').length, 1, 'the marker moved, not copied');
  await writes.fix(await site(), '/en/about/', { kind: 'insert-marker-before', name: 'aside', start: await startOf((b) => b.type === 'title') });
  assert.deepStrictEqual(file(page).content.map((c) => c.name).slice(0, 3), ['main', 'aside', 'title']);
  await assert.rejects(writes.fix(await site(), '/en/about/', { kind: 'insert-marker-before', name: 'x', start: -5 }), { code: 'not_found' });
  await writes.insert(await site(), '/en/about/', { container: 'main', index: 0, type: 'title' });
  assert.ok(file(page).content.filter((c) => Array.isArray(c.rows)).every((c) => c.id), 'every component named before a change');
});

test('files writes: an image linked from a component with no alternative text is a warning of the page in the editor', async () => {
  const { writes, site } = await folderSite();
  const all = (list) => list.flatMap((c) => [c, ...all(c.children || [])]);
  const image = all((await pageInfo(await site(), HOME)).containers.main).find((c) => c.type === 'image');
  assert.deepStrictEqual((await pageInfo(await site(), HOME)).warnings, []);
  await writes.update(await site(), HOME, image.id, { rows: [[{ text: 'dining-room.jpg', href: refUrl('content/assets/dining-room.jpg') }, 'The dining room.']], variants: [] });
  assert.deepStrictEqual((await pageInfo(await site(), HOME)).warnings, [{ code: 'missing_alt', image: 'dining-room.jpg' }]);
});
