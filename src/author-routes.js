'use strict';

/**
 * The author interface's HTTP routes, on a site's author address (preview-routes.js
 * lets in only the browser holding the site's key): the console at `/`, the editors
 * at `/editor.html/<page>` and `/template.html/<name>`, their files under `/seedpage/`
 * and a JSON API under `/seedpage/api/` over author-read.js and author-write.js. A change
 * must come from the same address (its Origin) as JSON, so no other page can make one.
 */

const crypto = require('crypto');
const { loadSite, siteInfo, pageInfo, templateInfo, collectionInfo } = require('./author-read');
const { itemInfo } = require('./author-items');
const { modelImpact } = require('./author-models');
const { DOC_IMAGE } = require('./assets');
const { decodeEntities } = require('./html');
const { SERVICE_PATH } = require('./service-path');
const { contentSecurityPolicy } = require('./csp');
const { isSignedOut } = require('./google-errors');
const { AUTHOR_TYPES: TYPES } = require('./author-files');

const API = `${SERVICE_PATH}/api/`;
const SITE_TTL_MS = 10000;

const json = (status, body) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, body: JSON.stringify(body) });
const failure = (status, code, extra = {}) => json(status, { error: { code, ...extra } });
// what a refused change answers; any other error is SeedPage's own (500, `failed`)
const STATUS = { read_only: 409, not_found: 404, not_allowed: 403, exists: 409, has_children: 409, missing_parent: 409, invalid_setting: 400, first_language: 409, last_language: 409, invalid_tag: 400, too_large: 413, invalid_name: 400, unknown_component: 400, model_has_items: 409 };
// a refused item or model names what is wrong (its field, template, parent page); the console says it
const REFUSED = new Set(['item_missing_required', 'invalid_item_value', 'invalid_model_name', 'model_named_like_component', 'unknown_model_template', 'model_without_fields', 'invalid_field_name', 'duplicate_model_field', 'unknown_field_type', 'option_without_choices', 'item_field_without_model', 'duplicate_channel', 'channel_without_parent', 'no_canonical_channel', 'model_has_items']);
const detailsOf = (err) => Object.fromEntries(Object.entries(err).filter(([key, value]) => key !== 'code' && ['string', 'number'].includes(typeof value)));

// a Doc's image in the render is asked of the service, which may fetch it as the site's owner
const DOC_IMAGE_SRC = /src="(https:\/\/(?:docs\.google\.com\/docs-images-rt\/|[a-z0-9-]+\.googleusercontent\.com\/)[^"]*)"/g;
// and a file of the site's assets, which the render points at on Drive, is served by it too
// an asset of a store that is not Drive (doc-content.js refUrl): its id is already escaped for an address
const STORE_FILE_SRC = /src="cms-ref:([^"]+)"/g;
const DRIVE_FILE_SRC = /src="https:\/\/drive\.google\.com\/(?:file\/d\/([A-Za-z0-9_-]+)\/view|open\?id=([A-Za-z0-9_-]+))"/g;
const throughService = (html) => html
  .replace(DOC_IMAGE_SRC, (_, url) => `src="${API}image?url=${encodeURIComponent(decodeEntities(url))}"`)
  .replace(DRIVE_FILE_SRC, (_, file, open) => `src="${API}asset?id=${file || open}"`)
  .replace(STORE_FILE_SRC, (_, ref) => `src="${API}asset?id=${ref}"`);

// the canvas's page: the site's own policy as a header too, so nothing from outside runs beside the editor
const rendered = (html) => ({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': contentSecurityPolicy({ header: true }) }, body: throughService(html) });

const MAGIC = [['image/jpeg', [0xff, 0xd8]], ['image/png', [0x89, 0x50]], ['image/gif', [0x47, 0x49]]];
const imageType = (bytes) => {
  const found = MAGIC.find(([, sig]) => sig.every((b, i) => bytes[i] === b));
  if (found) return found[0];
  return bytes.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : 'application/octet-stream';
};

/**
 * createAuthorRoutes({ makeStore, loadThemeOf, render, files, texts, onChange, newId, clock })
 *   makeStore(site) -> its store (drive-store.js); render(site, address) -> the marked page's HTML (a fragment's alone at `fragment:<key>`);
 *   renderTemplate(site, name) -> the marked template alone (its editor's canvas);
 *   files: { name: content } of the interface; texts(lang) -> its catalog; onChange(site): Drive was changed;
 *   onSignedOut(site): Google refused the sign-in, so the site's store is made again after the next one;
 *   agents: { access (agent-access.js), bridge: { command, script, home } } AI agents' access to the MCP server, or null
 */
function createAuthorRoutes({ agents = null, makeStore, loadThemeOf = async () => undefined, render, renderTemplate = null, files, texts, onChange = () => {}, onSignedOut = () => {}, newId = () => crypto.randomBytes(6).toString('hex'), clock = Date.now }) {
  const cache = new Map();
  // a Doc's images, fetched once through the site's store (its addresses open only for the account that read it)
  const images = new Map();
  const siteOf = async (site) => {
    const hit = cache.get(site.name);
    if (hit && clock() - hit.at < SITE_TTL_MS) return hit.value;
    const store = await makeStore(site);
    const value = loadSite({ store, loadTheme: await loadThemeOf(site) });
    cache.set(site.name, { at: clock(), value });
    value.catch(() => cache.delete(site.name));
    return value;
  };
  // how many changes each site has had here (the console's or an agent's), for the console to see it moved
  const versions = new Map();
  const changed = (site) => {
    cache.delete(site.name);
    versions.set(site.name, (versions.get(site.name) || 0) + 1);
    onChange(site);
  };

  const READS = {
    site: (s) => siteInfo(s),
    page: (s, q) => pageInfo(s, q.address),
    template: (s, q) => templateInfo(s, q.name),
    collection: (s, q) => collectionInfo(s, q.key),
    item: (s, q) => itemInfo(s, q.id),
    'model-impact': (s, q) => modelImpact(s, q.name, JSON.parse(q.model || '{}')),
  };
  const WRITES = {
    identify: (w, s, b) => w.identify(s, b.address),
    insert: (w, s, b) => w.insert(s, b.address, b),
    update: (w, s, b) => w.update(s, b.address, b.id, b),
    remove: (w, s, b) => w.remove(s, b.address, b.id),
    move: (w, s, b) => w.move(s, b.address, b.id, b),
    layout: (w, s, b) => w.layout(s, b.address, b.id, b),
    properties: (w, s, b) => w.properties(s, b.address, b.values || {}),
    pages: (w, s, b) => w.createPage(s, b),
    'page-missing': (w, s, b) => w.createMissingPage(s, b.address),
    'site-settings': (w, s, b) => w.siteSettings(s, b.values || {}),
    tag: (w, s, b) => w.saveTag(s, b),
    policy: (w, s, b) => w.savePolicy(s, b),
    fragments: (w, s, b) => w.createFragment(s, b),
    'fragment-folders': (w, s, b) => w.createFragmentFolder(s, b),
    'fragment-delete': (w, s, b) => w.deleteFragment(s, b),
    'tag-delete': (w, s, b) => w.deleteTag(s, b),
    'page-move': (w, s, b) => w.movePage(s, b.address, b),
    'page-copy': (w, s, b) => w.copyPage(s, b.address, b),
    'page-translate': (w, s, b) => w.translatePage(s, b.address, b.language),
    'page-delete': (w, s, b) => w.deletePage(s, b.address),
    'asset-folders': (w, s, b) => w.createAssetFolder(s, b),
    assets: (w, s, b) => w.uploadAsset(s, b),
    'asset-delete': (w, s, b) => w.deleteAsset(s, b),
    'template-structure': (w, s, b) => w.saveStructure(s, b.name, b.nodes || []),
    'template-layout': (w, s, b) => w.templateLayout(s, b.name, b.id, b),
    'template-models': (w, s, b) => w.templateModels(s, b.name, b.models || []),
    templates: (w, s, b) => w.createTemplate(s, b),
    'template-delete': (w, s, b) => w.deleteTemplate(s, b),
    collection: (w, s, b) => w.saveCollection(s, b),
    collections: (w, s, b) => w.createCollection(s, b),
    'collection-delete': (w, s, b) => w.deleteCollection(s, b),
    text: (w, s, b) => w.updateText(s, b.address, b.id, b.paragraphs),
    items: (w, s, b) => w.createItem(s, b),
    item: (w, s, b) => w.saveItem(s, b),
    'item-move': (w, s, b) => w.moveItem(s, b),
    'item-delete': (w, s, b) => w.deleteItem(s, b),
    'item-translate': (w, s, b) => w.translateItem(s, b),
    model: (w, s, b) => w.saveModel(s, b),
    'model-from-collection': (w, s, b) => w.modelFromCollection(s, b),
    'model-delete': (w, s, b) => w.deleteModel(s, b),
  };

  // refusals of the API, not warnings of a page
  const refusal = (message, code) => Object.assign(new Error(message), { code });
  const missing = (name) => refusal(`no operation ${name}`, 'not_found');
  const operations = {
    async read(site, name, query = {}) {
      if (name === 'version') return { version: versions.get(site.name) || 0 };
      if (!READS[name]) throw missing(name);
      return READS[name](await siteOf(site), query);
    },
    async write(site, name, body = {}) {
      if (!WRITES[name]) throw missing(name);
      const s = await siteOf(site);
      if (!s.store.writable) throw refusal('read only', 'read_only');
      const result = await WRITES[name](s.store.writes({ newId }), s, body);
      changed(site);
      return result || {};
    },
  };

  // AI agents' access: whether they may connect, their key, and how to connect them
  const AGENT_ACTIONS = { on: 'turnOn', off: 'turnOff', new_key: 'newKey' };
  async function agentState(state) {
    const port = await agents.access.port();
    const { command, script, home } = agents.bridge;
    return { ...state, url: port ? `http://127.0.0.1:${port}${SERVICE_PATH}/mcp` : null, bridge: { command, args: [script], env: { SEEDPAGE_HOME: home } } };
  }
  async function agentAccess({ method, headers, body }) {
    if (method === 'GET') return json(200, await agentState(await agents.access.state()));
    if (headers.origin !== `http://${headers.host}`) return failure(403, 'forbidden');
    const action = AGENT_ACTIONS[(JSON.parse(body || '{}') || {}).action];
    if (!action) return failure(400, 'bad_request');
    return json(200, await agentState(await agents.access[action]()));
  }

  async function api(site, { method, name, query, headers, body }) {
    if (name === 'agents' && agents) return agentAccess({ method, headers, body });
    if (method === 'GET' && name === 'texts') return json(200, texts(query.lang || 'en'));
    if (method === 'GET' && name === 'render') {
      const html = await render(site, query.address);
      return html === null ? failure(404, 'not_found') : rendered(html);
    }
    if (method === 'GET' && name === 'template-render') {
      const html = renderTemplate ? await renderTemplate(site, query.name).catch((err) => (err.code === 'not_found' ? null : Promise.reject(err))) : null;
      return html === null ? failure(404, 'not_found') : rendered(html);
    }
    if (method === 'GET' && name === 'asset') {
      const s = await siteOf(site);
      const entry = Object.values(s.siteMap.assets).find((e) => e.fileId === query.id);
      if (!entry) return failure(404, 'not_found');
      if (!images.has(entry.fileId)) {
        const read = Promise.resolve(s.store.bytes(entry.fileId));
        images.set(entry.fileId, read);
        read.catch(() => images.delete(entry.fileId));
      }
      const bytes = await images.get(entry.fileId);
      return { status: 200, headers: { 'content-type': entry.mimeType && entry.mimeType !== 'application/octet-stream' ? entry.mimeType : imageType(bytes), 'cache-control': 'private, max-age=3600' }, body: bytes };
    }
    if (method === 'GET' && name === 'image') {
      if (!DOC_IMAGE.test(query.url || '')) return failure(404, 'not_found');
      if (!images.has(query.url)) {
        const store = await makeStore(site);
        const read = store.imageBytes ? store.imageBytes(query.url) : fetch(query.url).then(async (res) => Buffer.from(await res.arrayBuffer()));
        images.set(query.url, read);
        read.catch(() => images.delete(query.url));
      }
      const bytes = await images.get(query.url);
      return { status: 200, headers: { 'content-type': imageType(bytes), 'cache-control': 'private, max-age=3600' }, body: bytes };
    }
    if (method === 'GET' && (READS[name] || name === 'version')) return json(200, await operations.read(site, name, query));
    if (method !== 'POST' || !WRITES[name]) return failure(404, 'not_found');
    if (headers.origin !== `http://${headers.host}` || !String(headers['content-type'] || '').startsWith('application/json')) return failure(403, 'forbidden');
    let parsed;
    try {
      parsed = JSON.parse(body || '{}');
    } catch {
      return failure(400, 'bad_request');
    }
    return json(200, await operations.write(site, name, parsed));
  }

  return {
    /** operations: { read(site, name, query), write(site, name, body) } the API's own, for other callers; a refusal throws its code */
    operations,
    /** handle(site, { method, path, query, headers, body }) -> response, or null when the path is not the interface's */
    async handle(site, request) {
      const { path } = request;
      if (path.startsWith(API)) {
        try {
          return await api(site, { ...request, name: path.slice(API.length) });
        } catch (err) {
          if (isSignedOut(err)) {
            onSignedOut(site);
            return failure(401, 'signed_out');
          }
          if (REFUSED.has(err.code)) return failure(STATUS[err.code] || 400, err.code, detailsOf(err));
          return STATUS[err.code] ? failure(STATUS[err.code], err.code) : failure(500, 'failed', { message: err.message });
        }
      }
      // an editor's page or template comes after its file, as a path: /editor.html/en/about/; a fragment's
      // editor is the page editor's (/fragment.html/en/header)
      const named = path.startsWith(`${SERVICE_PATH}/`) ? path.slice(SERVICE_PATH.length + 1) : path === '/' ? 'index.html' : path.match(/^\/([a-z-]+\.html)(?:\/|$)/)?.[1];
      const file = named === 'fragment.html' ? 'editor.html' : named;
      if (!file) return null;
      if (request.method !== 'GET') return failure(404, 'not_found');
      const type = TYPES[file.slice(file.lastIndexOf('.'))];
      if (!type || !(file in files)) return failure(404, 'not_found');
      return { status: 200, headers: { 'content-type': type, 'cache-control': 'no-store' }, body: files[file] };
    },
  };
}

module.exports = { createAuthorRoutes };
