'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { writeStarterSite } = require('./drive-writer');
const { MIME } = require('./drive-client');

const read = async (media) => {
  let out = '';
  for await (const chunk of media.body) out += chunk;
  return out;
};

function fakeGoogle() {
  const files = {};
  let n = 0;
  const drive = {
    files: {
      create: async ({ requestBody, media }) => {
        n += 1;
        const id = `ID${n}`;
        files[id] = { ...requestBody, content: media ? await read(media) : null };
        return { data: { id } };
      },
      update: async ({ fileId, media, addParents, removeParents }) => {
        if (media) files[fileId].html = await read(media);
        if (addParents) files[fileId] = { ...files[fileId], parents: [addParents], removed: removeParents };
        return { data: { id: fileId } };
      },
      get: async ({ fileId }) => ({ data: { parents: files[fileId]?.parents || ['MY_DRIVE'] } }),
    },
  };
  const values = {};
  const sheets = {
    spreadsheets: {
      create: async ({ requestBody }) => {
        n += 1;
        const id = `SHEET${n}`;
        files[id] = { name: requestBody.properties.title, mimeType: MIME.SHEET, tabs: requestBody.sheets.map((s) => s.properties.title) };
        return { data: { spreadsheetId: id } };
      },
      values: {
        batchUpdate: async ({ spreadsheetId, requestBody }) => {
          values[spreadsheetId] = Object.fromEntries(requestBody.data.map((d) => [d.range.replace(/^'(.*)'!A1$/, '$1'), d.values]));
          return { data: {} };
        },
      },
    },
  };
  const byName = (name) => Object.entries(files).find(([, f]) => f.name === name);
  const all = (name) => Object.entries(files).filter(([, f]) => f.name === name);
  return { drive, sheets, files, values, byName, all };
}

const PKG = {
  manifest: { name: 'mini', title: 'Mini' },
  conf: {
    site: { site: [['key', 'value'], ['name', '{site.name}']], theme: [['token', 'value']] },
    templates: { page: { template: [['key', 'value'], ['label', 'Page']], structure: [['component_id', 'component_type', 'editable'], ['main', 'container', 'yes']] } },
  },
  pages: [
    { path: 'en/index', model: { title: 'Home', content: [{ name: 'main', rows: [] }, { p: [{ link: 'Post', page: 'en/notes/one' }] }, { name: 'image', rows: [[{ image: 'a.jpg', alt: 'A' }]] }, { p: '{site.name}' }] } },
    { path: 'en/notes/one', model: { title: 'One', content: [{ p: [{ link: 'Footer', fragment: 'en/footer' }] }] } },
  ],
  fragments: [{ path: 'en/footer', model: { title: 'footer', content: [{ p: '© {site.name}' }] } }, { path: 'pt-br/footer', model: { title: 'footer', content: [{ p: 'Rodapé' }] } }],
  pageSettings: { 'en/notes/one': { properties: [['key', 'value'], ['description', 'First note']] } },
  fragmentSettings: { 'en/footer': { layout: [['component_id', 'md']] } },
  data: { 'en/menu': [{ Name: 'Soup' }], 'pt-br/menu': [{ Name: 'Sopa' }] },
};

test('writeStarterSite: the site folders, Docs linked to each other, images, collections and the Sheets', async () => {
  const g = fakeGoogle();
  const out = await writeStarterSite({ drive: g.drive, sheets: g.sheets, pkg: PKG, values: { name: 'Bistro' }, images: { 'a.jpg': Buffer.from('JPG') }, parentId: 'PARENT' });
  const [rootId, root] = g.byName('Bistro');
  assert.deepStrictEqual([out.rootId, out.name, root.parents, root.mimeType], [rootId, 'Bistro', ['PARENT'], MIME.FOLDER]);
  // each Doc with its page model, to name its pieces as the starter does
  assert.ok(out.docs.length && out.docs.every((d) => d.docId && Array.isArray(d.model.content)));
  const [confId] = g.byName('conf');
  const [contentId] = g.byName('content');
  assert.deepStrictEqual(Object.values(g.files).filter((f) => f.parents?.[0] === contentId).map((f) => f.name).sort(), ['assets', 'data', 'fragment-settings', 'fragments', 'items', 'page-settings', 'pages']);
  assert.ok(!g.byName('models'), 'no models folder without models');
  const [notesId] = g.byName('notes');
  const [oneId, one] = g.all('one').find(([, f]) => f.mimeType === MIME.DOC);
  assert.deepStrictEqual(one.parents, [notesId], 'pages in their folders');
  const [, index] = g.byName('index');
  assert.match(index.html, new RegExp(`docs.google.com/document/d/${oneId}/edit`), 'links point at the Docs made');
  assert.match(index.html, /<img src="data:image\/jpeg;base64,SlBH" alt="A">/);
  assert.match(index.html, /Bistro/, '{site.name} filled in');
  const [footerId] = g.all('footer').find(([, f]) => f.html?.includes('©'));
  assert.match(one.html, new RegExp(`/d/${footerId}/edit`));
  assert.strictEqual(g.byName('a.jpg')[1].content, 'JPG');
  assert.deepStrictEqual(g.all('menu.json').map(([, f]) => JSON.parse(f.content)[0].Name), ['Soup', 'Sopa']);

  const [siteId, siteSheet] = g.byName('site');
  assert.deepStrictEqual([siteSheet.parents, siteSheet.tabs], [[confId], ['site', 'theme']]);
  assert.deepStrictEqual(g.values[siteId].site, [['key', 'value'], ['name', 'Bistro']]);
  const [pageId, page] = g.byName('page');
  assert.strictEqual(page.parents[0], g.byName('templates')[0]);
  assert.deepStrictEqual(g.values[pageId].structure[1], ['main', 'container', 'yes']);
  const [settingsId] = g.all('one').find(([, f]) => f.mimeType === MIME.SHEET);
  assert.deepStrictEqual(g.values[settingsId].properties, [['key', 'value'], ['description', 'First note'], ['doc_id', oneId]], 'the settings name their Doc');
  const [footerSettingsId] = g.all('footer').find(([, f]) => f.mimeType === MIME.SHEET);
  assert.deepStrictEqual(g.values[footerSettingsId].properties, [['key', 'value'], ['doc_id', footerId]]);
});

test('writeStarterSite: a starter\'s content models as Sheets in conf/models, its items as Docs in content/items', async () => {
  const g = fakeGoogle();
  const pkg = {
    ...PKG,
    conf: { ...PKG.conf, models: { event: { model: [['key', 'value'], ['template', 'page']], fields: [['name', 'type'], ['title', 'text']] } } },
    items: [{ path: 'en/event/picnic', model: { title: 'Picnic', content: [{ name: 'event', rows: [['title', 'Picnic']] }] } }],
  };
  await writeStarterSite({ drive: g.drive, sheets: g.sheets, pkg, values: { name: 'Bistro' }, images: {}, parentId: 'PARENT' });
  const [modelsId, models] = g.byName('models');
  assert.strictEqual(models.parents[0], g.byName('conf')[0]);
  const [eventId, event] = g.all('event').find(([, f]) => f.mimeType === MIME.SHEET);
  assert.strictEqual(event.parents[0], modelsId);
  assert.deepStrictEqual(g.values[eventId].fields, [['name', 'type'], ['title', 'text']]);
  const [, picnic] = g.byName('picnic');
  assert.strictEqual(picnic.mimeType, MIME.DOC);
  assert.match(picnic.html, /Picnic/);
  const eventFolder = g.all('event').find(([, f]) => f.mimeType === MIME.FOLDER);
  assert.strictEqual(picnic.parents[0], eventFolder[0], 'items in their model\'s folder');
});

test('withDocId: replaces an older doc_id row', () => {
  const { withDocId } = require('./drive-writer');
  assert.deepStrictEqual(withDocId({ properties: [['key', 'value'], ['doc_id', 'OLD']] }, 'NEW').properties, [['key', 'value'], ['doc_id', 'NEW']]);
});

test('writeStarterSite: a site moved from a folder brings its policies, resources, tags and images in subfolders', async () => {
  const g = fakeGoogle();
  const pkg = {
    ...PKG,
    conf: { ...PKG.conf, policies: { policies: [['template', 'container']] }, resources: { resources: [['address', 'where'], ['https://s.example/a.js', '**']] } },
    tags: { tags: [['tag', 'en'], ['lunch', 'Lunch']] },
  };
  await writeStarterSite({ drive: g.drive, sheets: g.sheets, pkg, values: { name: 'Bistro' }, images: { 'a.jpg': Buffer.from('JPG'), 'photos/b.jpg': Buffer.from('B') }, parentId: 'PARENT' });
  const [confId] = g.byName('conf');
  const [contentId] = g.byName('content');
  const [policiesId, policies] = g.byName('policies');
  const [resourcesId, resources] = g.byName('resources');
  const [tagsId, tags] = g.byName('tags');
  assert.deepStrictEqual([policies.parents, resources.parents, tags.parents], [[confId], [confId], [contentId]]);
  assert.deepStrictEqual(g.values[policiesId].policies, [['template', 'container']]);
  assert.deepStrictEqual(g.values[resourcesId].resources[1], ['https://s.example/a.js', '**']);
  assert.deepStrictEqual(g.values[tagsId].tags[1], ['lunch', 'Lunch']);
  const [photosId, photos] = g.byName('photos');
  assert.strictEqual(photos.parents[0], g.byName('assets')[0]);
  const [, b] = g.byName('b.jpg');
  assert.deepStrictEqual([b.parents, b.content], [[photosId], 'B']);
});
