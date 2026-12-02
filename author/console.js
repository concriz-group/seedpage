// The author interface's console: the site's pages in columns (each the children of the
// page open in the one before) or as a list, its templates, each opened in its own editor
// window; a selection turns the title bar into the actions on what is selected.
(function () {
  var api = self.SeedPageAuthorApi.createApi(function (url, options) { return fetch(url, options); });
  var shell = self.SeedPageAuthorShell.create({ api: api });
  var icons = self.SeedPageAuthorIcons;
  var t = shell.t;
  var node = shell.node;
  var dialogs = self.SeedPageAuthorDialogs.create({ t: t, model: self.SeedPageAuthorModel, siteTags: function () { return state.site ? state.site.tags || [] : []; }, openUrl: function (kind, id) { return self.SeedPageAuthorModel.openUrl(state.site, kind, id); } });
  var state = { site: null, path: [], selected: null, template: null, fragment: null, tag: null, assetView: 'grid', view: 'columns' };
  var $ = function (id) { return document.getElementById(id); };

  // an editor in this tab (Cmd or Ctrl: in another)
  var openPage = function (address) { shell.go(self.SeedPageAuthorModel.editorUrl('page', address)); };
  var openTemplate = function (name) { shell.go(self.SeedPageAuthorModel.editorUrl('template', name)); };
  var openFragment = function (key) { shell.go(self.SeedPageAuthorModel.editorUrl('fragment', key)); };

  var VIEWS = self.SeedPageAuthorModel.CONSOLE_VIEWS;
  var viewOf = function (hash) { return self.SeedPageAuthorModel.consoleView(hash, shell.advanced()); };
  var publisher = null;
  var settings = self.SeedPageAuthorSettings.create({ t: t, node: node, icons: icons, dialogs: dialogs, model: self.SeedPageAuthorModel, api: api, box: document.getElementById('settings-form'),
    publishing: { state: function () { return api.publishState(); }, choose: function () { if (publisher) publisher.choose(); }, forget: function () { return api.cloudflareForget(); } } });

  // the site's collections (menus, products, classes) as tables
  var content = self.SeedPageAuthorContent.create({ t: t, node: node, api: api, model: self.SeedPageAuthorModel, modelEditor: self.SeedPageAuthorModelEditor, shell: shell, dialogs: dialogs, list: document.getElementById('content-list'), editor: document.getElementById('content-editor'), buttons: { create: document.getElementById('content-new'), save: document.getElementById('content-save'), remove: document.getElementById('content-remove'), preview: document.getElementById('content-preview') }, reload: function () { return reloadSite(); } });
  var data = self.SeedPageAuthorData.create({ t: t, node: node, icons: icons, api: api, model: self.SeedPageAuthorModel, shell: shell, dialogs: dialogs, list: document.getElementById('data-list'), editor: document.getElementById('data-editor'), save: document.getElementById('data-save'), create: document.getElementById('data-new'), reload: function () { return reloadSite(); } });

  var agents = self.SeedPageAuthorAgents.create({ t: t, node: node, icons: icons, api: api, model: self.SeedPageAuthorModel, shell: shell, box: document.getElementById('agents-box') });
  // the AI chat: "this page" is the page selected in the console; what it changes shows in the tree
  var chat = self.SeedPageAuthorChat.create({ t: t, node: node, icons: icons, api: api, shell: shell, box: document.getElementById('chat-box'), openAddress: function () { return state.selected && isPage(byAddress[state.selected]) ? state.selected : null; }, onChanged: function () { reloadSite().catch(shell.failed); } });
  document.getElementById('agents-more').addEventListener('toggle', function (e) { if (e.target.open) agents.load(); });

  function show(view) {
    VIEWS.forEach(function (v) {
      $(v).hidden = v !== view;
      $('nav-' + v).setAttribute('aria-current', v === view ? 'page' : 'false');
    });
    if (view === 'agents') chat.load();
  }

  // the page tree: an address's parent is the nearest address it starts with
  var children = {};
  var byAddress = {};
  // a hole of the tree (a language with no home, a page above others) and the pages left out
  // under it show in their places, so no page ever looks like it sits higher than it does
  function entries() {
    var languageOf = function (tag) { return state.site.languages.filter(function (l) { return l.tag === tag; })[0]; };
    var missing = (state.site.missing || []).map(function (m) {
      var language = languageOf(m.language);
      var home = language && language.prefix === m.address;
      return { address: m.address, language: m.language, like: m.like, missing: true, home: home, title: home ? language.name : m.address.split('/').filter(Boolean).pop() || m.address };
    });
    var unplaced = (state.site.unplaced || []).map(function (p) { return Object.assign({ unplaced: true, title: p.name }, p); });
    // a page not yet in a language: where it would be, with the title of the one it translates
    var titleOf = function (address) { var from = state.site.pages.filter(function (p) { return p.address === address; })[0]; return from ? from.title : address; };
    var untranslated = (state.site.untranslated || []).map(function (u) { return { address: u.address, language: u.language, from: u.from, untranslated: true, title: titleOf(u.from) }; });
    return state.site.pages.concat(missing, untranslated, unplaced);
  }
  var isPage = function (p) { return p && !p.missing && !p.unplaced && !p.untranslated; };
  var toCreate = function (p) { return p && (p.missing || p.untranslated); };
  // a page to create under another still to create: that one first
  var blockedBy = function (p) { var up = parentOf(p.address); return up && toCreate(byAddress[up]) ? up : null; };

  function buildTree() {
    children = {};
    byAddress = {};
    var pages = entries().sort(function (a, b) { return a.address.localeCompare(b.address); });
    pages.forEach(function (p) { byAddress[p.address] = p; });
    pages.forEach(function (p) {
      var parent = null;
      pages.forEach(function (q) {
        if (q !== p && p.address.indexOf(q.address) === 0 && (!parent || q.address.length > parent.address.length)) parent = q;
      });
      var key = parent ? parent.address : '';
      (children[key] = children[key] || []).push(p);
    });
  }

  function select(address) {
    state.selected = address;
    $('sites-title').hidden = Boolean(address);
    $('sites-selection').hidden = !address;
    var p = byAddress[address];
    ['open-page', 'page-properties', 'new-child', 'move-page', 'copy-page', 'delete-page'].forEach(function (id) { $(id).hidden = !isPage(p); });
    $('create-missing').hidden = !toCreate(p);
    $('create-missing').disabled = Boolean(toCreate(p) && blockedBy(p));
    render();
  }

  function item(p, isOpen) {
    var has = Boolean(children[p.address]);
    var b = node('button', { type: 'button', className: 'column__item' + (isOpen ? ' is-open' : '') + (state.selected === p.address ? ' is-selected' : '') + kindClass(p) }, [
      node('span', { className: 'column__check', 'aria-hidden': 'true' }),
      node('span', { className: 'column__thumb' }, [icons.icon(iconOf(p))]),
      node('span', { className: 'column__text' }, [node('span', { className: 'column__title', text: p.title || p.address }), node('span', { className: 'column__meta', text: metaOf(p) })]),
      node('span', { className: 'column__more' }, has ? [icons.icon('chevronRight')] : []),
    ]);
    b.addEventListener('click', function (e) {
      // the box selects; the rest opens the page's children too
      if (!e.target.closest('.column__check')) state.path = pathTo(p.address);
      select(state.selected === p.address && e.target.closest('.column__check') ? null : p.address);
    });
    b.addEventListener('dblclick', function () { if (isPage(p)) openPage(p.address); });
    return b;
  }
  // a page to create shows a plus, not the page or language it is not yet
  var iconOf = function (p) { return toCreate(p) ? 'plus' : parentOf(p.address) ? 'page' : 'globe'; };
  var kindClass = function (p) { return toCreate(p) ? ' is-missing' : p.unplaced ? ' is-unplaced' : ''; };
  var metaOf = function (p) {
    if (p.untranslated) return t('author.console.untranslated');
    return p.missing ? t(p.home ? 'author.console.noHome' : 'author.console.missing') : p.unplaced ? t('author.console.notPublished') : nameOf(p);
  };

  function pathTo(address) {
    var path = [];
    for (var a = address; a; a = parentOf(a)) path.unshift(a);
    return path;
  }
  function parentOf(address) {
    var found = null;
    Object.keys(children).forEach(function (key) {
      if (children[key].some(function (p) { return p.address === address; })) found = key;
    });
    return found || null;
  }

  // a page's name is its file's, or its folder's for the page of a folder
  var nameOf = function (p) {
    if (p.name !== 'index') return p.name;
    var parts = p.path.split('/');
    return parts.length > 1 ? parts[parts.length - 2] : '/';
  };

  // what is known of the selected page, at the end of the columns
  function details(p) {
    if (!isPage(p)) {
      var help = p.untranslated
        ? [t('author.console.untranslatedHelp', { language: languageName(p.language), from: p.from })]
        : p.missing
          ? [t('author.console.missingHelp', { address: p.address })].concat(p.like ? [t('author.console.missingLike', { address: p.like })] : [])
          : [t('author.console.unplacedHelp', { parent: p.missingParent })];
      if (toCreate(p) && blockedBy(p)) help.push(t('author.console.createAbove', { address: blockedBy(p) }));
      return node('aside', { className: 'column column--details' }, [
        node('div', { className: 'details__icon' }, [icons.icon(iconOf(p))]),
        node('dl', { className: 'details' }, [node('dt', { text: t('author.console.address') }), node('dd', { text: p.address })]),
      ].concat(help.map(function (text) { return node('p', { className: 'details__help', text: text }); })));
    }
    var template = state.site.templates.filter(function (tpl) { return tpl.name === p.template; })[0];
    var language = state.site.languages.filter(function (l) { return l.tag === p.language; })[0];
    var rows = [
      [t('author.console.title'), p.title],
      [t('author.console.name'), nameOf(p)],
      [t('author.console.address'), p.address],
      [t('author.console.template'), template ? template.label : p.template],
      [t('author.console.language'), language ? language.name : p.language],
      [t('author.console.modified'), p.modified ? new Date(p.modified).toLocaleString(shell.state.lang) : ''],
      [t('author.console.inNavigation'), p.hidden ? t('author.console.no') : t('author.console.yes')],
    ].filter(function (r) { return r[1]; });
    return node('aside', { className: 'column column--details' }, [
      node('div', { className: 'details__icon' }, [icons.icon(parentOf(p.address) ? 'page' : 'globe')]),
      node('dl', { className: 'details' }, rows.reduce(function (out, r) { return out.concat([node('dt', { text: r[0] }), node('dd', { text: r[1] })]); }, [])),
      languagesOf(p),
    ]);
  }

  // the page in each other language: open it there, or make it there from this one
  function languagesOf(p) {
    var others = self.SeedPageAuthorModel.translations(state.site.pages, state.site.languages, p);
    if (!others.length || state.site.languages.length < 2 || !p.local) return null;
    return node('section', { className: 'details__languages' }, [node('h3', { text: t('author.console.translations') })].concat(others.map(function (o) {
      var b;
      if (o.exists) {
        b = node('button', { type: 'button', className: 'action action--link', text: t('author.console.translationShow') });
        b.addEventListener('click', function () { state.path = pathTo(o.address); select(o.address); });
      } else {
        b = node('button', { type: 'button', className: 'action action--link', text: t('author.console.translationCreate') });
        b.disabled = Boolean(o.above);
        b.addEventListener('click', function () { translate(p.address, o.language.tag); });
      }
      var status = o.exists ? o.address : o.above ? t('author.console.translateAbove', { address: o.above }) : t('author.console.untranslated');
      return node('div', { className: 'details__language' }, [
        node('span', { className: 'details__language-name' }, [node('strong', { text: o.language.name }), node('span', { className: 'muted', text: status })]),
        b,
      ]);
    })));
  }
  // a fragment in each other language: open it there, or make it there from this one
  function fragmentLanguages(key) {
    var others = self.SeedPageAuthorModel.fragmentTranslations(key, state.site.fragments || [], state.site.languages);
    if (!others.length) return null;
    return node('section', { className: 'details__languages' }, [node('h3', { text: t('author.console.translations') })].concat(others.map(function (o) {
      var b = node('button', { type: 'button', className: 'action action--link', text: t(o.exists ? 'author.console.translationShow' : 'author.console.translationCreate') });
      b.addEventListener('click', function () {
        if (o.exists) return openFragment(o.key);
        saved(api.translatePage({ address: 'fragment:' + key, language: o.language.tag }));
      });
      return node('div', { className: 'details__language' }, [
        node('span', { className: 'details__language-name' }, [node('strong', { text: o.language.name }), node('span', { className: 'muted', text: o.exists ? o.key : t('author.console.untranslated') })]),
        b,
      ]);
    })));
  }
  function translate(from, tag) {
    saved(api.translatePage({ address: from, language: tag })).then(function (out) { if (out && out.address) { state.path = pathTo(out.address); select(out.address); } });
  }

  function renderColumns() {
    var box = $('columns');
    box.textContent = '';
    ['' ].concat(state.path).forEach(function (key, i) {
      var list = children[key];
      if (!list) return;
      var column = node('div', { className: 'column', role: 'listbox' }, list.map(function (p) { return item(p, state.path[i] === p.address); }));
      box.appendChild(column);
    });
    if (state.selected && byAddress[state.selected]) box.appendChild(details(byAddress[state.selected]));
    box.scrollLeft = box.scrollWidth;
  }

  function renderCrumbs() {
    var box = $('crumbs');
    box.textContent = '';
    var root = node('button', { type: 'button', text: state.site.name });
    root.addEventListener('click', function () { state.path = []; select(null); });
    box.appendChild(root);
    state.path.forEach(function (address) {
      box.appendChild(icons.icon('chevronRight'));
      var b = node('button', { type: 'button', text: (byAddress[address] || {}).title || address });
      b.addEventListener('click', function () { state.path = pathTo(address); render(); });
      box.appendChild(b);
    });
  }

  // the open level only, as in AEM: a page with pages under it is entered (its level loaded) by a click, the box
  // selects, a double click opens the editor; the crumbs go back up
  function renderList() {
    var body = $('page-list');
    body.textContent = '';
    var here = state.path.length ? state.path[state.path.length - 1] : '';
    (children[here] || []).forEach(function (p) {
      var has = Boolean(children[p.address]);
      var check = node('span', { className: 'column__check', 'aria-hidden': 'true' });
      var title = node('span', { className: 'tree-title' }, [icons.icon(iconOf(p)), node('span', { text: p.title || p.address }), has ? node('span', { className: 'tree-title__more' }, [icons.icon('chevronRight')]) : null]);
      var row = node('tr', { tabindex: '0', className: (state.selected === p.address ? 'is-selected' : '') + kindClass(p) }, [
        node('td', { className: 'tree-table__check' }, [check]),
        node('td', {}, [title]),
        node('td', { className: 'muted', text: p.address }),
        node('td', { className: 'muted', text: isPage(p) ? p.template || '' : metaOf(p) }),
      ]);
      row.addEventListener('click', function (e) {
        if (e.target.closest('.tree-table__check') || !has) return select(state.selected === p.address ? null : p.address);
        // entering a level selects nothing, as in AEM
        state.path = pathTo(p.address);
        select(null);
      });
      row.addEventListener('dblclick', function () { if (isPage(p)) openPage(p.address); });
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && isPage(p)) openPage(p.address);
        if (e.key === 'ArrowRight' && has) { state.path = pathTo(p.address); select(null); }
        if (e.key === 'ArrowLeft' && state.path.length) { state.path = state.path.slice(0, -1); select(null); }
      });
      body.appendChild(row);
    });
  }

  function render() {
    $('columns').hidden = state.view !== 'columns';
    $('listview').hidden = state.view !== 'list';
    $('view-columns').setAttribute('aria-pressed', state.view === 'columns' ? 'true' : 'false');
    $('view-list').setAttribute('aria-pressed', state.view === 'list' ? 'true' : 'false');
    renderCrumbs();
    if (state.view === 'columns') renderColumns();
    else renderList();
  }

  // ---- the other sections, each browsed a level at a time (browser.js), in columns or as a list, details beside
  var browsers = {};
  var strip = function (id) { return String(id || '').replace(/^[a-z]:/, ''); };
  var pathIds = function (prefix, path) { return path ? path.split('/').map(function (_, i, parts) { return prefix + parts.slice(0, i + 1).join('/'); }) : []; };
  var preview = function (src, icon) { return node('div', { className: 'details__icon' }, [src ? node('img', { src: src, alt: '' }) : icons.icon(icon)]); };
  var facts = function (rows) {
    return node('dl', { className: 'details' }, rows.filter(function (r) { return r[1]; }).reduce(function (out, r) { return out.concat([node('dt', { text: r[0] }), node('dd', {}, [typeof r[1] === 'string' ? document.createTextNode(r[1]) : r[1]])]); }, []));
  };
  // a text that names where the site is kept (Drive's trash, or the site folder's)
  var sk = function (key) { return self.SeedPageAuthorModel.storageKey(key, state.site && state.site.storage); };
  var bar = function (section, item) {
    $(section + '-title').hidden = Boolean(item);
    $(section + '-selection').hidden = !item;
  };
  var languageName = function (tag) { var l = state.site.languages.filter(function (x) { return x.tag === tag; })[0]; return l ? l.name : tag; };
  var makeBrowser = function (name, options) {
    browsers[name] = self.SeedPageAuthorBrowser.create(Object.assign({ node: node, icons: icons, box: $(name + '-browser'), crumbs: $(name + '-crumbs') || $('asset-crumbs'), titleLabel: t('author.console.title') }, options));
    return browsers[name];
  };
  // wired once: the browsers are made again when the interface's language changes
  var viewSwitch = function (name, views, onView) {
    views.forEach(function (v) {
      var button = $(name + '-view-' + v);
      if (button.dataset.wired) return;
      button.dataset.wired = 'yes';
      button.addEventListener('click', function () {
        views.forEach(function (w) { $(name + '-view-' + w).setAttribute('aria-pressed', w === v ? 'true' : 'false'); });
        onView(v);
      });
    });
  };

  function setupBrowsers() {
    makeBrowser('templates', {
      root: t('author.console.templates'),
      empty: t('author.console.none'),
      children: function (id) {
        return id ? [] : state.site.templates.map(function (tpl) { return { id: tpl.name, title: tpl.label, meta: tpl.name, icon: 'templates', template: tpl }; });
      },
      columns: [{ label: t('author.console.name'), cell: function (i) { return i.template.name; } }, { label: t('author.console.containers'), cell: function (i) { return (i.template.editable || []).join(', '); } }],
      details: function (i) {
        var uses = state.site.pages.filter(function (p) { return p.template === i.template.name; }).length;
        return node('div', {}, [preview(null, 'templates'), facts([[t('author.console.title'), i.template.label], [t('author.console.name'), i.template.name], [t('author.console.containers'), (i.template.editable || []).join(', ')], [t('author.console.pagesUsing'), String(uses)]])]);
      },
      onSelect: function (i) { state.template = i ? i.template.name : null; bar('templates', i); },
      onOpen: function (i) { openTemplate(i.template.name); },
    });
    viewSwitch('templates', ['columns', 'list'], function (v) { browsers.templates.setView(v); });

    makeBrowser('fragments', {
      root: t('author.console.fragments'),
      empty: t('author.fragments.empty'),
      children: function (id) {
        return self.SeedPageAuthorModel.fragmentLevel(state.site.fragments || [], state.site.fragmentFolders || [], strip(id), state.site.languages).map(function (f) {
          return f.kind === 'folder'
            ? { id: 'd:' + f.path, title: f.name, meta: t('author.fragments.count', { count: f.count }), icon: 'folder', more: true, folder: f }
            : { id: 'f:' + f.key, title: f.name, meta: f.key, icon: 'fragment', fragment: f };
        });
      },
      columns: [{ label: t('author.fragments.kind'), cell: function (i) { return t(i.folder ? 'author.fragments.folder' : 'author.fragments.fragment'); } }, { label: t('author.fragments.path'), cell: function (i) { return i.folder ? i.folder.path : i.fragment.key; } }],
      details: function (i) {
        if (i.folder) return node('div', {}, [preview(null, 'folder'), facts([[t('author.console.name'), i.folder.name], [t('author.fragments.path'), i.folder.path], [t('author.fragments.inside'), String(i.folder.count)]])]);
        var key = i.fragment.key;
        var folder = key.split('/')[0];
        var lang = state.site.languages.filter(function (l) { return l.prefix === '/' + folder + '/'; })[0];
        var docUrl = self.SeedPageAuthorModel.openUrl(state.site, 'page', (state.site.fragmentFiles || {})[key]);
        var rows = [[t('author.console.name'), i.fragment.name], [t('author.fragments.path'), key], [t('author.console.language'), lang ? lang.name : '']];
        if (docUrl) rows.push(['Doc', node('a', { href: docUrl, target: '_blank', rel: 'noopener', text: t('author.page.openDoc') })]);
        return node('div', {}, [preview(null, 'fragment'), facts(rows), fragmentLanguages(key)]);
      },
      onSelect: function (i) { state.fragment = i && i.fragment ? i.fragment.key : null; bar('fragments', state.fragment); },
      onOpen: function (i) { if (i.fragment) openFragment(i.fragment.key); },
    });
    viewSwitch('fragments', ['columns', 'list'], function (v) { browsers.fragments.setView(v); });

    makeBrowser('tags', {
      root: t('author.console.tags'),
      empty: t('author.tags.empty'),
      titleLabel: t('author.tags.title'),
      children: function (id) {
        return tagLevel(id).map(function (tag) { return { id: tag.key, title: tag.title, meta: tag.key, icon: 'list', more: tagLevel(tag.key).length > 0, tag: tag }; });
      },
      columns: [{ label: t('author.tags.slug'), cell: function (i) { return i.tag.key; } }, { label: t('author.tags.translated'), cell: function (i) { return state.site.languages.filter(function (l) { return i.tag.titles[l.tag]; }).map(function (l) { return l.tag; }).join(', '); } }],
      details: function (i) {
        var titles = state.site.languages.map(function (l) { return [l.name, i.tag.titles[l.tag] || '—']; });
        return node('div', {}, [facts([[t('author.tags.title'), i.tag.title], [t('author.tags.slug'), i.tag.key]].concat(titles)), tagUses(i.tag.key)]);
      },
      onSelect: function (i) { state.tag = i ? i.tag.key : null; bar('tags', i); },
      onOpen: function (i) { editTag(i.tag.key); },
    });
    viewSwitch('tags', ['columns', 'list'], function (v) { browsers.tags.setView(v); });

    makeBrowser('assets', {
      root: t('author.assets.title'),
      empty: t('author.assets.empty'),
      view: 'list',
      children: function (id) {
        var shown = self.SeedPageAuthorModel.assetsIn(state.site.assets, state.site.assetFolders, strip(id), $('asset-filter').value);
        return shown.folders.map(function (f) { return { id: 'd:' + f.path, title: f.name, meta: f.path, icon: 'folder', more: true, folder: f }; })
          .concat(shown.files.map(function (a) { return { id: 'a:' + a.fileId, title: a.name, meta: a.path, icon: 'doc', thumb: a.image ? '/seedpage/api/asset?id=' + a.fileId : null, asset: a }; }));
      },
      columns: [{ label: t('author.fragments.path'), cell: function (i) { return i.folder ? i.folder.path : i.asset.path; } }],
      details: function (i) {
        if (i.folder) return node('div', {}, [preview(null, 'folder'), facts([[t('author.console.name'), i.folder.name], [t('author.fragments.path'), i.folder.path]])]);
        var a = i.asset;
        var openAt = self.SeedPageAuthorModel.openUrl(state.site, 'asset', a.fileId);
        var rows = [[t('author.console.name'), a.name], [t('author.fragments.path'), a.path]];
        if (openAt) rows.push(['Drive', node('a', { href: openAt, target: '_blank', rel: 'noopener', text: t('author.image.open') })]);
        return node('div', {}, [preview(a.image ? '/seedpage/api/asset?id=' + a.fileId : null, 'doc'), facts(rows)]);
      },
      onSelect: function (i) { state.asset = i && i.asset ? i.asset.path : null; bar('assets', state.asset); },
      onOpen: function (i) { var at = i.asset && self.SeedPageAuthorModel.openUrl(state.site, 'asset', i.asset.fileId); if (at) window.open(at, '_blank', 'noopener'); },
    });
    viewSwitch('assets', ['grid', 'list'], function (v) {
      if (v === 'list') browsers.assets.select(null, pathIds('d:', state.assetFolder || ''));
      else state.assetFolder = strip(browsers.assets.here());
      state.assetView = v;
      renderAssets();
    });
  }

  // the pages that have a tag, or one under it, each opened from here
  function tagUses(key) {
    var tags = state.site.tags || [];
    var uses = state.site.pages.filter(function (p) {
      return (p.tags || []).some(function (w) {
        var tag = self.SeedPageAuthorModel.tagOf(tags, w);
        return tag && (tag.key === key || tag.key.indexOf(key + '/') === 0);
      });
    });
    var list = node('ul', { className: 'tag-uses__list' }, uses.map(function (p) {
      var open = node('button', { type: 'button', className: 'tag-uses__page', title: p.address }, [icons.icon('page'), node('span', { text: p.title })]);
      open.addEventListener('click', function () { openPage(p.address); });
      return node('li', {}, [open]);
    }));
    return node('div', { className: 'tag-uses' }, [node('h3', { className: 'tag-uses__title', text: t('author.tags.uses', { count: uses.length }) }), uses.length ? list : node('p', { className: 'muted', text: t('author.tags.unused') })]);
  }

  // a tag's level is the tags whose slug's path leads to it; one whose parent is not a tag sits under the nearest that is
  var tagParent = function (key, keys) {
    var parts = key.split('/');
    for (var n = parts.length - 1; n > 0; n -= 1) {
      var up = parts.slice(0, n).join('/');
      if (keys.indexOf(up) >= 0) return up;
    }
    return '';
  };
  function tagLevel(parent) {
    var tags = state.site.tags || [];
    var keys = tags.map(function (x) { return x.key; });
    return tags.filter(function (x) { return tagParent(x.key, keys) === parent; }).sort(function (a, b) { return a.title.localeCompare(b.title); });
  }
  var tagPath = function (key) {
    var keys = (state.site.tags || []).map(function (x) { return x.key; });
    var path = [];
    for (var up = tagParent(key, keys); up; up = tagParent(up, keys)) path.unshift(up);
    return path;
  };

  function renderTemplates() { browsers.templates.render(); }
  function renderFragments() { browsers.fragments.render(); }
  function renderTags() { browsers.tags.render(); }

  function newFragment(folder) {
    var here = strip(browsers.fragments.here());
    dialogs.ask(t(folder ? 'author.fragments.newFolder' : 'author.fragments.new'), t('author.console.name'), t('author.fragments.nameHint')).then(function (name) {
      if (!name) return;
      var made = folder ? api.fragmentFolder({ parent: here, name: name }) : api.fragment({ folder: here, name: name });
      saved(made).then(function (out) {
        if (!out) return;
        if (folder) browsers.fragments.select(null, pathIds('d:', out.path));
        else {
          browsers.fragments.select('f:' + out.key, pathIds('d:', here));
          openFragment(out.key);
        }
      });
    });
  }
  // a file of the assets to the trash, after asking; a page still showing it warns at the build
  function deleteAsset(path) {
    dialogs.confirm(t('author.assets.delete'), t('author.assets.deleteConfirm', { name: path }), t('author.console.delete')).then(function (yes) {
      if (yes) saved(api.deleteAsset(path)).then(function () { state.asset = null; browsers.assets.select(null); bar('assets', null); });
    });
  }
  function deleteFragment(key) {
    dialogs.confirm(t('author.fragments.delete'), t(sk('author.fragments.deleteConfirm'), { name: key }), t('author.console.delete')).then(function (yes) {
      if (yes) saved(api.deleteFragment(key)).then(function () { browsers.fragments.select(null); });
    });
  }

  // a change to Drive, then the site read again: a busy note all along (both take seconds), the actions held;
  // -> what the change gave back ({} when nothing), or null when it failed
  // refused(err) -> true when it said the refusal itself
  function saved(promise, doneText, refused) {
    shell.busy(t('author.saving'));
    return promise.then(function (out) {
      shell.busy(t('author.refreshing'));
      return reloadSite().then(function () {
        shell.say(doneText || t('author.saved'));
        return out || {};
      });
    }, function (err) {
      if (!(refused && refused(err))) shell.failed(err);
      return null;
    });
  }
  // a new template is a copy of another (the page template unless one is chosen), as in AEM
  function newTemplate(from) {
    var templates = state.site.templates;
    var label = node('input', { type: 'text', required: true });
    // blank unless it is a copy: a site just made may have nothing to copy
    var source = node('select', {}, [node('option', { value: '', text: t('author.templates.blank') })].concat(templates.map(function (tpl) { return node('option', { value: tpl.name, text: t('author.templates.copyOf', { name: tpl.label }) }); })));
    source.value = from || '';
    dialogs.open(t('author.templates.new'), [{ label: '', content: [
      node('p', { className: 'field__hint', text: t('author.templates.newHint') }),
      dialogs.field(t('author.console.title'), label),
      dialogs.field(t('author.templates.from'), source),
    ] }], function () { return { label: label.value.trim(), from: source.value }; }, { small: true }).then(function (wanted) {
      if (!wanted || !wanted.label) return;
      templateSaved(api.createTemplate(wanted)).then(function (out) {
        if (out && out.name) openTemplate(out.name);
      });
    });
  }
  function deleteTemplate(name) {
    dialogs.confirm(t('author.templates.delete'), t(sk('author.templates.deleteConfirm'), { name: name }), t('author.console.delete')).then(function (yes) {
      if (yes) templateSaved(api.deleteTemplate(name)).then(function (out) { if (out) browsers.templates.select(null); });
    });
  }
  // saved, a refusal said in the words of templates (a name taken, a template still in use)
  function templateSaved(promise) {
    return saved(promise, null, function (err) {
      var key = 'author.templates.error.' + err.code;
      if (t(key) === key) return false;
      shell.say(t(key, err.details || {}), true);
      return true;
    });
  }
  function editTag(key, parent) {
    var current = key ? (state.site.tags || []).filter(function (x) { return x.key === key; })[0] : null;
    dialogs.tag(current, state.site.languages, parent).then(function (value) {
      if (!value) return;
      saved(api.tag(value, !current)).then(function () { browsers.tags.select(value.key, tagPath(value.key)); });
    });
  }
  function deleteTag(key) {
    var under = (state.site.tags || []).filter(function (x) { return x.key === key || x.key.indexOf(key + '/') === 0; });
    dialogs.confirm(t('author.tags.delete'), t('author.tags.deleteConfirm', { count: under.length }), t('author.console.delete')).then(function (yes) {
      if (!yes) return;
      saved(api.deleteTag(key)).then(function () { browsers.tags.select(null); });
    });
  }

  // content/assets as folders (the grid: an image shows itself, another file its icon, a file opens in Drive) or as
  // a list with the selected one's preview beside it; a filter looks through every folder
  function renderAssets() {
    var grid = state.assetView !== 'list';
    $('asset-grid').hidden = !grid;
    $('assets-browser').hidden = grid;
    if (!grid) return browsers.assets.render();
    var box = $('asset-list');
    var here = state.assetFolder || '';
    box.textContent = '';
    var crumbs = $('asset-crumbs');
    crumbs.textContent = '';
    var top = node('button', { type: 'button', text: t('author.assets.title') });
    top.addEventListener('click', function () { state.assetFolder = ''; renderAssets(); });
    crumbs.appendChild(top);
    self.SeedPageAuthorModel.trailOf(here, state.site.assetFolders).forEach(function (f) {
      crumbs.appendChild(icons.icon('chevronRight'));
      var b = node('button', { type: 'button', text: f.name });
      b.addEventListener('click', function () { state.assetFolder = f.path; renderAssets(); });
      crumbs.appendChild(b);
    });
    var shown = self.SeedPageAuthorModel.assetsIn(state.site.assets, state.site.assetFolders, here, $('asset-filter').value);
    var folders = shown.folders;
    var files = shown.files;
    if (!folders.length && !files.length) box.appendChild(node('p', { className: 'muted', text: t('author.assets.empty') }));
    folders.forEach(function (f) {
      var tile = node('button', { type: 'button', className: 'asset-tile asset-tile--folder', title: f.path }, [node('span', { className: 'asset-tile__file' }, [icons.icon('folder')]), node('span', { text: f.name })]);
      tile.addEventListener('click', function () { state.assetFolder = f.path; renderAssets(); });
      box.appendChild(tile);
    });
    files.forEach(function (a) {
      var at = self.SeedPageAuthorModel.openUrl(state.site, 'asset', a.fileId) || '/seedpage/api/asset?id=' + encodeURIComponent(a.fileId);
      box.appendChild(node('a', { className: 'asset-tile', href: at, target: '_blank', rel: 'noopener', title: a.path }, [
        a.image ? node('img', { src: '/seedpage/api/asset?id=' + a.fileId, alt: '', loading: 'lazy' }) : node('span', { className: 'asset-tile__file' }, [icons.icon('doc')]),
        node('span', { text: a.name }),
      ]));
    });
  }

  // files the author picked, sent one after another into the open folder
  function upload(list) {
    var queue = Array.prototype.slice.call(list);
    var sent = 0;
    var next = function () {
      var file = queue.shift();
      if (!file) {
        shell.say(t('author.assets.uploaded', { count: sent }));
        return reloadSite();
      }
      shell.busy(t('author.assets.uploading', { name: file.name, n: sent + 1, count: sent + queue.length + 1 }));
      return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result).split(',')[1] || ''); };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      }).then(function (data) {
        return api.uploadAsset({ folder: state.assetFolder || '', name: file.name, mimeType: file.type, data: data });
      }).then(function () {
        sent += 1;
        return next();
      });
    };
    return next().catch(function (err) {
      shell.failed(err);
      return reloadSite();
    });
  }

  function newPage(parent) {
    dialogs.newPage(state.site.pages, state.site.templates, parent || (state.site.pages[0] && state.site.pages[0].address)).then(function (choice) {
      if (!choice) return;
      saved(api.createPage(choice)).then(function (out) {
        if (!out) return;
        state.path = pathTo(out.address);
        select(out.address);
        openPage(out.address);
      });
    });
  }

  function wire() {
    // the site's name leads back to the console's top (the product's, to all sites)
    $('home').addEventListener('click', function (e) {
      e.preventDefault();
      state.path = [];
      state.assetFolder = '';
      history.replaceState(null, '', '#pages');
      show('pages');
      select(null);
    });
    window.addEventListener('hashchange', function () { show(viewOf(location.hash)); });
    $('asset-filter').addEventListener('input', renderAssets);
    $('upload').addEventListener('click', function () { $('upload-input').click(); });
    $('upload-input').addEventListener('change', function (e) {
      if (e.target.files.length) upload(e.target.files).then(function () { e.target.value = ''; });
    });
    $('new-folder').addEventListener('click', function () {
      dialogs.ask(t('author.assets.newFolder'), t('author.assets.folderName')).then(function (name) {
        if (!name) return;
        saved(api.createAssetFolder({ parent: state.assetFolder || '', name: name }).then(function (out) {
          state.assetFolder = out.path;
          return out;
        })).then(function () { renderAssets(); });
      });
    });
    // a page moved or copied under another page, by a name; deleted to Drive's trash
    var target = function (action, done) {
      var page = byAddress[state.selected];
      dialogs.pageTarget(t('author.console.' + action), state.site.pages, parentOf(state.selected) || state.selected, action === 'copy' ? (page.title || '') + ' ' + t('author.console.copySuffix') : page.address.split('/').filter(Boolean).pop(), t('author.console.' + action)).then(function (choice) {
        if (!choice) return;
        saved(done(Object.assign({ address: state.selected }, choice))).then(function (out) {
          if (!out) return;
          state.path = pathTo(out.address);
          select(out.address);
        });
      });
    };
    $('move-page').addEventListener('click', function () { target('move', api.movePage); });
    $('settings-save').addEventListener('click', function () {
      settings.save().then(function (saved) {
        if (!saved) return;
        shell.say(t('author.saved'));
        return reloadSite();
      }).catch(shell.failed);
    });
    // a hole filled where it is, like the same page of the main language
    // a page not yet in a language, or a hole with the same page in the main language: a copy of it, to translate
    $('create-missing').addEventListener('click', function () {
      var p = byAddress[state.selected];
      var from = p.untranslated ? p.from : p.like;
      if (from) return translate(from, p.language);
      saved(api.createMissingPage({ address: p.address })).then(function (out) { if (out) select(p.address); });
    });
    $('copy-page').addEventListener('click', function () { target('copy', api.copyPage); });
    $('delete-page').addEventListener('click', function () {
      var page = byAddress[state.selected];
      dialogs.confirm(t('author.console.delete'), t(sk('author.console.deleteConfirm'), { title: page.title || page.address }), t('author.console.delete')).then(function (yes) {
        if (!yes) return;
        saved(api.deletePage({ address: state.selected }), t(sk('author.console.deleted'))).then(function (out) {
          if (!out) return;
          state.path = state.path.slice(0, -1);
          select(null);
        });
      });
    });
    $('view-columns').addEventListener('click', function () { state.view = 'columns'; render(); });
    $('view-list').addEventListener('click', function () { state.view = 'list'; render(); });
    $('open-page').addEventListener('click', function () { if (state.selected) openPage(state.selected); });
    $('clear-selection').addEventListener('click', function () { select(null); });
    $('open-template').addEventListener('click', function () { if (state.template) openTemplate(state.template); });
    $('open-fragment').addEventListener('click', function () { if (state.fragment) openFragment(state.fragment); });
    // a new tag goes in the open level
    $('new-tag').addEventListener('click', function () { editTag(null, browsers.tags.here() || null); });
    $('edit-tag').addEventListener('click', function () { if (state.tag) editTag(state.tag); });
    $('new-subtag').addEventListener('click', function () { if (state.tag) editTag(null, state.tag); });
    $('delete-tag').addEventListener('click', function () { if (state.tag) deleteTag(state.tag); });
    $('clear-tag').addEventListener('click', function () { browsers.tags.select(null); });
    $('delete-fragment').addEventListener('click', function () { if (state.fragment) deleteFragment(state.fragment); });
    $('delete-asset').addEventListener('click', function () { if (state.asset) deleteAsset(state.asset); });
    $('clear-asset').addEventListener('click', function () { browsers.assets.select(null); });
    $('clear-fragment').addEventListener('click', function () { browsers.fragments.select(null); });
    $('new-fragment').addEventListener('click', function () { newFragment(false); });
    $('new-fragment-folder').addEventListener('click', function () { newFragment(true); });
    $('clear-template').addEventListener('click', function () { browsers.templates.select(null); });
    $('new-template').addEventListener('click', function () { newTemplate(null); });
    $('copy-template').addEventListener('click', function () { if (state.template) newTemplate(state.template); });
    $('delete-template').addEventListener('click', function () { if (state.template) deleteTemplate(state.template); });
    $('new-page').addEventListener('click', function () { newPage(state.path[state.path.length - 1]); });
    $('new-child').addEventListener('click', function () { newPage(state.selected); });
    $('page-properties').addEventListener('click', function () {
      var address = state.selected;
      shell.busy(t('author.loading.page'));
      api.page(address).then(function (page) {
        shell.idle();
        return dialogs.properties(page.properties, state.site.templates, page.template.name, page.page.language).then(function (values) {
          if (!values) return;
          return saved(api.properties({ address: address, values: values }));
        });
      }).catch(shell.failed);
    });
  }

  // the site's changes seen here: an agent's, made in another window, show when this one is back in front
  var seenVersion = null;
  var noteVersion = function () { return api.version().then(function (v) { seenVersion = v.version; }, function () {}); };
  window.addEventListener('focus', function () {
    if (!state.site || seenVersion === null) return;
    api.version().then(function (v) { if (v.version !== seenVersion) reloadSite(); }, function () {});
  });

  function reloadSite() {
    noteVersion();
    return api.site().then(function (site) {
      state.site = site;
      $('site-name').textContent = site.name;
      buildTree();
      render();
      renderTemplates();
      renderFragments();
      renderTags();
      renderAssets();
      renderSettings();
    });
  }

  function renderSettings() {
    content.render(state.site);
    data.render(state.site);
    settings.render(state.site);
    if (state.site.settingsUrl) $('settings-sheet').setAttribute('href', state.site.settingsUrl);
    $('settings-sheet').hidden = !state.site.settingsUrl;
  }

  shell.start(function () { if (state.site && browsers.templates) { setupBrowsers(); render(); renderTemplates(); renderFragments(); renderTags(); renderAssets(); renderSettings(); } var v = viewOf(location.hash); if ($(v).hidden) show(v); }).then(function () {
    shell.busy(t('author.loading.site'));
    wire();
    // publishing what is in Drive now, from where it was edited
    publisher = self.SeedPageAuthorPublish.create({ t: t, node: node, icons: self.SeedPageAuthorIcons, api: api, slot: document.querySelector('.topbar__end') });
    // a Git site: whether its changes reached GitHub, and what two people changed at once
    self.SeedPageAuthorSync.create({ t: t, node: node, icons: self.SeedPageAuthorIcons, api: api, model: self.SeedPageAuthorModel, slot: document.querySelector('.topbar__end'), onChanged: function () { reloadSite(); } });
    show(viewOf(location.hash));
    noteVersion();
    return api.site();
  }).then(function (site) {
    state.site = site;
    $('site-name').textContent = site.name;
    document.title = site.name + ' · ' + t('author.console.pages');
    buildTree();
    setupBrowsers();
    render();
    renderTemplates();
    renderFragments();
    renderTags();
    renderAssets();
    renderSettings();
    shell.idle();
  }, shell.failed);
})();
