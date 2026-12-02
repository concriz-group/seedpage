// The author interface's calls to SeedPage (author-routes.js): reads and changes,
// each answered as JSON; a refused change carries an error code.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorApi = api;
})((function () {
  var BASE = '/seedpage/api/';

  function createApi(fetchFn) {
    var call = function (name, options) {
      return fetchFn(BASE + name, options).then(function (res) {
        return res.json().then(function (body) {
          if (!res.ok) {
            var err = new Error((body.error && body.error.code) || 'failed');
            err.code = (body.error && body.error.code) || 'failed';
            err.details = body.error || {};
            throw err;
          }
          return body;
        });
      });
    };
    var get = function (name, query) {
      return call(name + (query ? '?' + new URLSearchParams(query).toString() : ''), { cache: 'no-store' });
    };
    var post = function (name, body) {
      return call(name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    };
    // an answer that comes as one JSON event per line (the AI chat, publishing), each given to onEvent as it arrives
    var stream = function (name, body, onEvent) {
      return fetchFn(BASE + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (res) {
        if (!res.ok) return res.json().then(function (b) { var err = new Error((b.error && b.error.code) || 'failed'); err.code = err.message; throw err; });
        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var buffer = '';
        var lines = function () {
          var at;
          while ((at = buffer.indexOf('\n')) >= 0) {
            var line = buffer.slice(0, at);
            buffer = buffer.slice(at + 1);
            if (line.trim()) onEvent(JSON.parse(line));
          }
        };
        var pump = function () {
          return reader.read().then(function (part) {
            if (part.done) {
              buffer += '\n';
              lines();
              return;
            }
            buffer += decoder.decode(part.value, { stream: true });
            lines();
            return pump();
          });
        };
        return pump();
      });
    };
    return {
      translationLanguages: function () { return get('translation'); },
      translation: function (lang) { return get('translation', { lang: lang }); },
      saveTranslation: function (body) { return post('translation', body); },
      installTranslation: function (lang) { return post('translation/install', { lang: lang }); },
      ai: function (action, body) { return action ? post('ai', Object.assign({ action: action }, body || {})) : get('ai'); },
      chatView: function () { return get('chat'); },
      chatSend: function (body, onEvent) { return stream('chat', body, onEvent); },
      chatApply: function (id, onEvent) { return stream('chat/plan', { id: id, action: 'apply' }, onEvent); },
      chatCancel: function (id) { return post('chat/plan', { id: id, action: 'cancel' }); },
      chatClear: function () { return fetchFn(BASE + 'chat', { method: 'DELETE' }); },
      publishState: function () { return get('publish'); },
      version: function () { return get('version'); },
      text: function (body) { return post('text', body); },
      collection: function (key) { return get('collection', { key: key }); },
      saveCollection: function (body) { return post('collection', body); },
      createCollection: function (body) { return post('collections', body); },
      deleteCollection: function (key) { return post('collection-delete', { key: key }); },
      item: function (id) { return get('item', { id: id }); },
      createItem: function (body) { return post('items', body); },
      saveItem: function (body) { return post('item', body); },
      moveItem: function (body) { return post('item-move', body); },
      deleteItem: function (body) { return post('item-delete', body); },
      translateItem: function (body) { return post('item-translate', body); },
      modelImpact: function (name, model) { return get('model-impact', { name: name, model: JSON.stringify(model) }); },
      saveModel: function (body) { return post('model', body); },
      modelFromCollection: function (body) { return post('model-from-collection', body); },
      deleteModel: function (body) { return post('model-delete', body); },
      syncState: function () { return get('sync'); },
      syncNow: function () { return post('sync', {}); },
      syncConflicts: function () { return get('sync/conflicts'); },
      syncResolve: function (conflict, side) { return post('sync/resolve', { file: conflict.file, at: conflict.at, side: side }); },
      publish: function (host, onEvent) { return stream('publish', host ? { host: host } : {}, onEvent); },
      cloudflareConnect: function (token, account) { return post('cloudflare', account ? { token: token, account: account } : { token: token }); },
      cloudflareForget: function () { return post('cloudflare/forget', {}); },
      site: function () { return get('site'); },
      sites: function () { return get('sites'); },
      creating: function () { return get('create'); },
      account: function () { return get('account'); },
      adding: function () { return get('add'); },
      add: function (folder) { return post('add', { folder: folder }); },
      login: function () { return post('login', {}); },
      canShutdown: function () { return get('shutdown'); },
      agents: function (action) { return action ? post('agents', { action: action }) : get('agents'); },
      shutdown: function () { return post('shutdown', {}); },
      loginJob: function (id) { return get('login/' + id); },
      // a site out of the list, deleted, brought back or deleted for good (hub-routes.js), followed as a job
      siteJob: function (type, root, mode, extra) { return post('site-jobs', Object.assign({ type: type, root: root, mode: mode }, extra || {})); },
      siteJobState: function (id) { return get('site-jobs/' + id); },
      removed: function () { return get('removed'); },
      page: function (address) { return get('page', { address: address }); },
      template: function (name) { return get('template', { name: name }); },
      texts: function (lang) { return get('texts', { lang: lang }); },
      renderUrl: function (address, stamp) { return BASE + 'render?' + new URLSearchParams({ address: address, v: String(stamp) }).toString(); },
      templateRenderUrl: function (name, stamp) { return BASE + 'template-render?' + new URLSearchParams({ name: name, v: String(stamp) }).toString(); },
      identify: function (body) { return post('identify', body); },
      insert: function (body) { return post('insert', body); },
      update: function (body) { return post('update', body); },
      remove: function (body) { return post('remove', body); },
      move: function (body) { return post('move', body); },
      layout: function (body) { return post('layout', body); },
      tag: function (tag, created) { return post('tag', { tag: tag, created: Boolean(created) }); },
      deleteTag: function (key) { return post('tag-delete', { key: key }); },
      fragment: function (body) { return post('fragments', body); },
      fragmentFolder: function (body) { return post('fragment-folders', body); },
      deleteFragment: function (key) { return post('fragment-delete', { key: key }); },
      properties: function (body) { return post('properties', body); },
      createPage: function (body) { return post('pages', body); },
      createTemplate: function (body) { return post('templates', body); },
      deleteTemplate: function (name) { return post('template-delete', { name: name }); },
      createMissingPage: function (body) { return post('page-missing', body); },
      siteSettings: function (body) { return post('site-settings', body); },
      movePage: function (body) { return post('page-move', body); },
      copyPage: function (body) { return post('page-copy', body); },
      translatePage: function (body) { return post('page-translate', body); },
      deletePage: function (body) { return post('page-delete', body); },
      createAssetFolder: function (body) { return post('asset-folders', body); },
      uploadAsset: function (body) { return post('assets', body); },
      deleteAsset: function (path) { return post('asset-delete', { path: path }); },
      saveStructure: function (body) { return post('template-structure', body); },
      templateLayout: function (body) { return post('template-layout', body); },
      templateModels: function (body) { return post('template-models', body); },
    };
  }

  return { createApi: createApi };
})());
