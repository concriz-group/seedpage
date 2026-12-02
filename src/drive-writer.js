'use strict';

/**
 * Writes a starter site into the person's Drive with their own sign-in, in the
 * folders of a site (docs/design/core-model.md §3): conf/site, the templates and the content models
 * as Google Sheets; every page, fragment and content item as a Google Doc (HTML converted by
 * Drive, in two passes so pages can link to each other); their settings as
 * Sheets that name their Doc; the images and the collections.
 * `drive.file` is enough: SeedPage only touches what it creates.
 */

const { Readable } = require('stream');
const { MIME } = require('./drive-client');
const { customize } = require('./starter-site');
const { modelHtml } = require('./starter-html');
const { mapLimit } = require('./map-limit');

const AT_ONCE = 4;
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', json: 'application/json' };
const typeOf = (name) => TYPES[name.split('.').pop().toLowerCase()] || 'application/octet-stream';
const body = (content) => Readable.from([content]);
const leaf = (p) => p.split('/').pop();

/** The settings tabs of a page or fragment with the ID of its Doc, so a moved Doc keeps them. */
function withDocId(tabs = {}, docId) {
  const properties = (tabs.properties || [['key', 'value']]).filter(([key]) => key !== 'doc_id');
  return { ...tabs, properties: [...properties, ['doc_id', docId]] };
}

/**
 * writeStarterSite({ drive, sheets, pkg, values, images, parentId })
 *   -> { rootId, name }
 * drive, sheets: googleapis clients (Drive v3, Sheets v4) signed in as the person.
 */
async function writeStarterSite({ drive, sheets, pkg, values = {}, images = {}, parentId = null }) {
  const name = values.name || pkg.manifest.title;
  const site = customize(pkg, { ...values, name });
  const create = async (requestBody, media) => (await drive.files.create({ requestBody, ...(media ? { media } : {}), fields: 'id' })).data.id;
  const folder = (folderName, parent) => create({ name: folderName, mimeType: MIME.FOLDER, ...(parent ? { parents: [parent] } : {}) });

  const rootId = await folder(name, parentId);
  const [conf, content] = await Promise.all([folder('conf', rootId), folder('content', rootId)]);
  const [templates, pages, pageSettings, fragments, fragmentSettings, assets, data, items] = await Promise.all([
    folder('templates', conf),
    ...['pages', 'page-settings', 'fragments', 'fragment-settings', 'assets', 'data', 'items'].map((f) => folder(f, content)),
  ]);

  // nested folders of paths such as "en/blog/first-post", made once each, in order
  const dirs = new Map();
  const dirOf = async (base, key, p) => {
    let parent = base;
    const parts = p.split('/').slice(0, -1);
    for (let i = 0; i < parts.length; i += 1) {
      const id = `${key}/${parts.slice(0, i + 1).join('/')}`;
      if (!dirs.has(id)) dirs.set(id, await folder(parts[i], parent));
      parent = dirs.get(id);
    }
    return parent;
  };
  const sheet = async (title, tabs, parent) => {
    const entries = Object.entries(tabs);
    const id = (await sheets.spreadsheets.create({ requestBody: { properties: { title }, sheets: entries.map(([tab]) => ({ properties: { title: tab } })) }, fields: 'spreadsheetId' })).data.spreadsheetId;
    await sheets.spreadsheets.values.batchUpdate({ spreadsheetId: id, requestBody: { valueInputOption: 'RAW', data: entries.map(([tab, rows]) => ({ range: `'${tab}'!A1`, values: rows })) } });
    const { parents = [] } = (await drive.files.get({ fileId: id, fields: 'parents' })).data;
    await drive.files.update({ fileId: id, addParents: parent, removeParents: parents.join(','), fields: 'id' });
    return id;
  };

  // first pass: empty Docs, so every page's address is known before any is written
  const docIds = {};
  const docs = [...site.pages.map((p) => ['page', pages, p]), ...site.fragments.map((f) => ['fragment', fragments, f]), ...(site.items || []).map((i) => ['item', items, i])];
  for (const [kind, base, item] of docs) docIds[`${kind}:${item.path}`] = await dirOf(base, kind, item.path);
  await mapLimit(docs, AT_ONCE, async ([kind, , item]) => {
    const key = `${kind}:${item.path}`;
    docIds[key] = await create({ name: leaf(item.path), mimeType: MIME.DOC, parents: [docIds[key]] });
  });

  // images by their path in assets (a site moved from a folder may keep them in subfolders)
  for (const file of Object.keys(images)) await dirOf(assets, 'assets', file);
  await mapLimit(Object.entries(images), AT_ONCE, async ([file, bytes]) => create({ name: leaf(file), parents: [await dirOf(assets, 'assets', file)] }, { mimeType: typeOf(file), body: body(bytes) }));
  for (const collection of Object.keys(site.data)) await dirOf(data, 'data', collection);
  await mapLimit(Object.entries(site.data), AT_ONCE, async ([collection, items]) =>
    create({ name: `${leaf(collection)}.json`, parents: [await dirOf(data, 'data', collection)] }, { mimeType: 'application/json', body: body(JSON.stringify(items, null, 2)) })
  );

  // second pass: the content, with links to the Docs made above
  const docUrl = (id) => `https://docs.google.com/document/d/${id}/edit`;
  const ctx = {
    hrefOf: (link) => (link.page ? docUrl(docIds[`page:${link.page}`]) : link.fragment ? docUrl(docIds[`fragment:${link.fragment}`]) : link.href),
    imageSrc: (file) => `data:${typeOf(file)};base64,${Buffer.from(images[file] || '').toString('base64')}`,
  };
  await mapLimit(docs, AT_ONCE, ([kind, , item]) => drive.files.update({ fileId: docIds[`${kind}:${item.path}`], media: { mimeType: 'text/html', body: body(modelHtml(item.model, ctx)) } }));

  // the Sheets: site settings (with the policies, resources and tags of a site moved from a folder), templates, and the settings of pages and fragments
  await sheet('site', site.conf.site, conf);
  for (const name of ['policies', 'resources']) if (site.conf[name]) await sheet(name, site.conf[name], conf);
  if (pkg.tags) await sheet('tags', pkg.tags, content);
  for (const [templateName, tabs] of Object.entries(site.conf.templates || {})) await sheet(leaf(templateName), tabs, await dirOf(templates, 'templates', templateName));
  // content models, when the starter has any (conf/models)
  const modelEntries = Object.entries(site.conf.models || {});
  if (modelEntries.length) {
    const models = await folder('models', conf);
    for (const [modelName, tabs] of modelEntries) await sheet(leaf(modelName), tabs, models);
  }
  for (const [kind, base, all] of [['page', pageSettings, site.pageSettings], ['fragment', fragmentSettings, site.fragmentSettings]]) {
    for (const [p, tabs] of Object.entries(all || {})) {
      const docId = docIds[`${kind}:${p}`];
      if (docId) await sheet(leaf(p), withDocId(tabs, docId), await dirOf(base, `${kind}-settings`, p));
    }
  }
  // each Doc with its page model: its pieces are named as the starter names them, after (starter-names.js)
  return { rootId, name, docs: docs.map(([kind, , item]) => ({ docId: docIds[`${kind}:${item.path}`], model: item.model })) };
}

module.exports = { writeStarterSite, withDocId };
