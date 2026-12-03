// The page editor: one page of the site in Edit, Layout or Preview mode, the components
// its containers take and the page's content tree in the side panel, and every change
// written to Drive through SeedPage, then the page rendered again.
(function () {
  var model = self.SeedPageAuthorModel;
  var api = self.SeedPageAuthorApi.createApi(function (url, options) { return fetch(url, options); });
  var shell = self.SeedPageAuthorShell.create({ api: api });
  var t = shell.t;
  var node = shell.node;
  var say = shell.say;
  var failed = shell.failed;
  // a fragment opens in this editor too (/fragment.html/<key>): its Doc is one open container
  var fragmentKey = location.pathname.indexOf('/fragment.html') >= 0 ? model.editorTarget('fragment', location.pathname, location.search) : null;
  var state = { site: null, page: null, address: fragmentKey ? 'fragment:' + fragmentKey : model.editorTarget('page', location.pathname, location.search), mode: 'edit', device: 'desktop', stamp: Date.now() };
  var $ = function (id) { return document.getElementById(id); };

  var canvas = self.SeedPageAuthorCanvas.create({
    frame: $('frame'),
    overlay: $('overlay'),
    stage: $('stage'),
    toolbar: $('toolbar'),
    model: model,
    t: t,
    actionsFor: actionsFor,
    onAction: onAction,
    onDrop: function (where) { change(api.insert({ address: state.address, container: where.container, index: where.index, type: where.type })); },
    onMove: function (where) { change(api.move({ address: state.address, id: where.id, container: where.container, index: where.index })); },
    onLayout: function (i, layout) { change(api.layout(Object.assign({ address: state.address, id: i.id }, layout))); },
    // an asset dropped on the page becomes an image component showing it
    onAsset: function (where) {
      var asset = state.site.assets.filter(function (a) { return a.fileId === where.asset; })[0];
      if (!asset) return;
      change(api.insert({ address: state.address, container: where.container, index: where.index, type: 'image' }).then(function (made) {
        return api.update({ address: state.address, id: made.id, type: 'image', rows: [[model.valueToCell(model.assetValue(asset)), []]], variants: [] });
      }));
    },
    // a link followed in Preview: the editor is now the editor of that page
    onNavigate: function (path) {
      if (fragmentKey) return;
      var known = state.site && isPage(state.site, path);
      if (!known || path === state.address) return;
      state.address = path;
      window.name = 'page:' + path;
      history.replaceState(null, '', model.editorUrl('page', path));
      reload();
    },
    onLoad: function () {
      $('frame').title = state.page ? state.page.title : '';
      if (!state.page || !state.page.warnings.length) shell.idle();
    },
  });
  // the page's language's prefix ('/' without languages): the site's lists offered in a dialog are that language's
  var prefixHere = function () {
    var page = state.page ? state.page.page : (state.site.pages || []).filter(function (p) { return p.address === state.address; })[0];
    var lang = page && (state.site.languages || []).filter(function (l) { return l.tag === page.language; })[0];
    return lang ? lang.prefix : '/';
  };
  var languageHere = function () { return state.page ? state.page.page.language : null; };
  var sources = {
    folders: function () { return model.folderChoices(state.site.pages, prefixHere()); },
    tags: function () { return model.tagChoices(state.site.pages, prefixHere(), state.site.tags, languageHere()); },
    models: function () { return (state.site.models || []).map(function (m) { return { value: m.name, label: m.label }; }); },
  };
  // a page of the tree, or an item's page (its own components, when its template has containers for them)
  var isPage = function (site, address) {
    return site.pages.some(function (p) { return p.address === address; }) || model.itemPages(site).some(function (p) { return p.address === address; });
  };
  var dialogs = self.SeedPageAuthorDialogs.create({ t: t, model: model, sources: sources, openUrl: function (kind, id) { return model.openUrl(state.site, kind, id); }, siteTags: function () { return state.site ? state.site.tags || [] : []; }, linkedPage: function (link) { return model.linkedPage(state.site.pages, link, prefixHere()); }, collectionOf: function (source) { return model.collectionKey(state.site.collections, source, prefixHere()); }, assets: function () { return state.site ? state.site.assets : []; }, pages: function () { return state.site ? state.site.pages : []; }, itemPages: function () { return model.itemPages(state.site); }, fragments: function () { return state.site ? { keys: state.site.fragments || [], folders: state.site.fragmentFolders || [], files: state.site.fragmentFiles || {}, languages: state.site.languages } : { keys: [], folders: [], files: {} }; }, assetFolders: function () { return state.site ? state.site.assetFolders || [] : []; } });

  var componentName = function (type) {
    var key = 'component.' + type + '.name';
    return t(key) === key ? type : t(key);
  };

  function blockById(id) {
    var found = null;
    var walk = function (list) {
      list.forEach(function (n) {
        if (n.id === id) found = n;
        if (n.children) walk(n.children);
      });
    };
    Object.keys(state.page.containers).forEach(function (k) { walk(state.page.containers[k]); });
    return found;
  }

  function entryOf(type) {
    return state.site.components.filter(function (c) { return c.name === type; })[0];
  }

  // the fragment a component shows (its Doc, or its name in a template), opened in its own editor
  var fragmentOf = function (selected) {
    // a component inside a fragment is changed in that fragment
    if (selected.type !== 'fragment' && selected.fragment) return fragmentOf(selected.fragment);
    if (selected.type !== 'fragment' || !state.site) return null;
    var block = selected.locked ? null : blockById(selected.id);
    return model.fragmentKeyOf(block && block.ref ? { ref: block.ref } : { name: selected.id }, state.site.fragmentFiles, prefixHere());
  };
  var openFragment = function (key) { shell.go(model.editorUrl('fragment', key)); };

  function actionsFor(selected) {
    var fragment = fragmentOf(selected);
    var editFragment = fragment ? [{ label: t('author.toolbar.editFragment'), action: 'edit-fragment', icon: 'fragment' }] : [];
    // a locked piece opens where it is changed: its fragment, or else the page's template
    var editTemplate = !fragment && !fragmentKey && state.page ? [{ label: t('author.page.editTemplate'), action: 'edit-template', icon: 'templates' }] : [];
    if (selected.locked) return [{ note: t('author.toolbar.locked') }].concat(editFragment, editTemplate);
    var openDoc = hasDoc() ? [{ label: t('author.toolbar.openDoc'), action: 'open-doc', icon: 'doc' }] : [];
    // text between components: its words here, its place and look of a whole run in the Doc
    if (selected.type === 'text') return (selected.id ? [{ label: t('author.toolbar.edit'), action: 'edit-text', icon: 'wrench' }] : []).concat(openDoc);
    if (!selected.id) return openDoc;
    return editFragment.concat([
      { label: t('author.toolbar.edit'), action: 'edit', icon: 'wrench' },
      { label: t('author.toolbar.up'), action: 'up', icon: 'up' },
      { label: t('author.toolbar.down'), action: 'down', icon: 'down' },
      { label: t('author.toolbar.delete'), action: 'delete', danger: true, icon: 'trash' },
    ]);
  }

  function positionOf(id) {
    var at = null;
    var walk = function (list, container) {
      list.forEach(function (n, i) {
        if (n.id === id) at = { container: container, index: i, size: list.length };
        if (n.children) walk(n.children, n.id);
      });
    };
    Object.keys(state.page.containers).forEach(function (k) { walk(state.page.containers[k], k); });
    return at;
  }

  function onAction(action, selected) {
    if (action === 'edit-fragment') return openFragment(fragmentOf(selected));
    if (action === 'edit-template') return shell.go(model.editorUrl('template', state.page.template.name));
    if (action === 'open-doc') return window.open(state.page.page.docUrl, '_blank', 'noopener');
    if (action === 'delete') {
      if (!window.confirm(t('author.confirm.delete'))) return;
      return change(api.remove({ address: state.address, id: selected.id }));
    }
    if (action === 'up' || action === 'down') {
      var at = positionOf(selected.id);
      if (!at) return;
      var index = action === 'up' ? at.index - 1 : at.index + 1;
      if (index < 0 || index >= at.size) return;
      return change(api.move({ address: state.address, id: selected.id, container: at.container, index: index }));
    }
    if (action === 'edit-text') {
      var run = blockById(selected.id);
      if (!run) return;
      return dialogs.text(run).then(function (paragraphs) {
        if (paragraphs) change(api.text({ address: state.address, id: selected.id, paragraphs: paragraphs }));
      });
    }
    if (action === 'edit') {
      var block = blockById(selected.id);
      if (!block) return;
      dialogs.component(block, entryOf(block.type)).then(function (out) {
        if (out) change(api.update({ address: state.address, id: selected.id, type: block.type, rows: out.rows, variants: out.variants }));
      });
    }
  }

  function change(promise) {
    shell.busy(t('author.saving'));
    return promise.then(function (result) {
      say(t('author.saved'));
      return reload().then(function () { return result; });
    }, failed);
  }

  function renderFrame() {
    state.stamp = Date.now();
    canvas.load(api.renderUrl(state.address, state.stamp));
  }

  function reload() {
    shell.busy(t('author.loading.page'));
    return api.page(state.address).then(function (page) {
      // every component needs its identity before it can be changed or laid out
      if (page.unnamed) return api.identify({ address: state.address }).then(function () { return reload(); });
      state.page = page;
      canvas.setLayouts(page.layout);
      $('page-title').textContent = page.title || page.page.address;
      $('page-address').textContent = page.page.fragment ? t('author.fragment.label') + ' · ' + page.page.fragment : page.page.address;
      document.title = (page.title || page.page.address) + ' · ' + state.site.name;
      renderComponents();
      renderTree();
      renderFrame();
      renderPageMenu();
      if (page.warnings.length) say(t('author.page.warnings', { count: page.warnings.length }), true);
    }, failed);
  }

  function allowedHere(type) {
    var policyNames = state.page.template.structure.filter(function (n) { return n.editable; }).map(function (n) { return n.policy; });
    return policyNames.some(function (p) { return !p || !state.site.policies[p] || state.site.policies[p].indexOf(type) >= 0; });
  }

  function renderComponents() {
    if (!state.page) return;
    var list = $('components');
    var filter = $('filter').value.trim().toLowerCase();
    list.textContent = '';
    var shown = state.site.components.filter(function (c) {
      var label = componentName(c.name);
      return !filter || label.toLowerCase().indexOf(filter) >= 0 || c.name.indexOf(filter) >= 0;
    });
    model.groupsOf(shown).forEach(function (g) {
      list.appendChild(node('li', { className: 'group__title', text: t('author.group.' + g.group) }));
      g.items.forEach(function (c) { list.appendChild(componentItem(c)); });
    });
    $('panel-hint').textContent = state.mode === 'edit' ? t('author.components.hint') : t('author.components.hintOther');
  }

  function componentItem(c) {
    var label = componentName(c.name);
    var purposeKey = 'component.' + (c.base || c.name) + '.purpose';
    var purpose = c.purpose || (t(purposeKey) === purposeKey ? '' : t(purposeKey));
    var allowed = state.mode === 'edit' && allowedHere(c.name);
    var item = node('li', { className: 'component', tabindex: '0', draggable: allowed ? 'true' : 'false' }, [
      node('span', { className: 'component__icon', text: label.charAt(0).toUpperCase(), 'aria-hidden': 'true' }),
      node('span', {}, [node('span', { className: 'component__name', text: label }), node('span', { className: 'component__purpose', text: purpose })]),
    ]);
    if (!allowed) item.setAttribute('aria-disabled', 'true');
    item.addEventListener('dragstart', function (e) {
      e.dataTransfer.setData(canvas.DRAG_TYPE, JSON.stringify({ type: c.name }));
      e.dataTransfer.effectAllowed = 'copy';
      canvas.dragStart(c.name);
    });
    // without a mouse: the component goes at the end of the page's first container
    item.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !allowed) return;
      var first = state.page.template.structure.filter(function (n) { return n.editable; })[0];
      if (first) change(api.insert({ address: state.address, container: first.id, index: (state.page.containers[first.id] || []).length, type: c.name }));
    });
    return item;
  }

  // the page's components as a tree: each editable container of its template, what it holds inside
  function renderTree() {
    if (!state.page) return;
    var root = $('content-tree');
    root.textContent = '';
    var item = function (label, id, children, iconName) {
      var row = node('button', { type: 'button', className: 'content-tree__item' }, [self.SeedPageAuthorIcons.icon(iconName || 'components'), node('span', { text: label })]);
      if (id) row.addEventListener('click', function () { if (!canvas.selectId(id)) say(t('author.tree.notShown')); });
      else row.disabled = true;
      var li = node('li', {}, [row]);
      if (children && children.length) li.appendChild(node('ul', {}, children));
      return li;
    };
    var blocks = function (list) {
      return list.map(function (b) {
        var text = b.type === 'text' ? t('author.tree.text') : componentName(b.type);
        return item(text, b.type === 'text' ? null : b.id, blocks(b.children || []), b.type === 'text' ? 'doc' : b.type === 'container' ? 'container' : 'components');
      });
    };
    state.page.template.structure.filter(function (n) { return n.editable; }).forEach(function (c) {
      var label = fragmentKey ? t('author.fragment.content') : t('author.template.container') + ' · ' + c.id;
      root.appendChild(item(label, c.id, blocks(state.page.containers[c.id] || []), 'container'));
    });
  }

  function renderDevices() {
    if (!state.site) return;
    var box = $('devices');
    box.textContent = '';
    model.devices(state.site.breakpoints).forEach(function (d) {
      var b = node('button', { type: 'button', className: 'device' }, [self.SeedPageAuthorIcons.icon(d.name), node('span', { text: t('author.device.' + d.name) + (d.width ? ' · ' + d.width + 'px' : '') })]);
      b.setAttribute('aria-pressed', d.name === state.device ? 'true' : 'false');
      if (d.width) b.title = d.width + 'px';
      b.addEventListener('click', function () { setDevice(d.name); });
      box.appendChild(b);
    });
  }

  function setDevice(name) {
    state.device = name;
    var d = model.devices(state.site.breakpoints).filter(function (x) { return x.name === name; })[0];
    renderDevices();
    canvas.setDevice(d.width || 0, model.breakpointFor(d.width || 99999, state.site.breakpoints).name, state.site.breakpoints);
  }

  // the emulated devices belong to Layout; Edit and Preview show the page at the window's width
  function setMode(mode) {
    state.mode = mode;
    renderModes();
    $('emulator').hidden = mode !== 'layout';
    if (mode === 'layout') setDevice(state.device);
    else canvas.setDevice(0, model.breakpointFor(99999, state.site.breakpoints).name, state.site.breakpoints);
    canvas.setMode(mode);
    renderComponents();
    setTimeout(canvas.redraw, 50);
    if (state.page && (mode === 'preview' || state.renderedFor !== mode)) {
      state.renderedFor = mode;
      renderFrame();
    }
  }

  // the mode menu: Edit, Layout and Preview, one at a time
  function renderModes() {
    var button = $('mode-button');
    var current = state.mode;
    var icons = { edit: 'edit', layout: 'layout', preview: 'eye' };
    button.textContent = '';
    button.appendChild(self.SeedPageAuthorIcons.icon(icons[current]));
    button.appendChild(node('span', { text: t('author.mode.' + current) }));
    button.appendChild(self.SeedPageAuthorIcons.icon('chevronDown'));
    var menu = $('mode-menu');
    menu.textContent = '';
    Object.keys(icons).forEach(function (m) {
      var it = shell.menuItem(t('author.mode.' + m), icons[m], function () { setMode(m); });
      if (m === 'layout') it.setAttribute('data-advanced', '');
      it.setAttribute('role', 'menuitemradio');
      it.setAttribute('aria-checked', current === m ? 'true' : 'false');
      menu.appendChild(it);
    });
  }

  var advancedOnly = function (el) { el.setAttribute('data-advanced', ''); return el; };
  // the page's own file opens where its store keeps it (a Google Doc); a folder site has none to open
  var hasDoc = function () { return state.page ? Boolean(state.page.page.docUrl) : Boolean(state.site && state.site.openUrls && state.site.openUrls.page); };

  // what is known of the page and done to it as a whole: its properties, its template, its Doc
  function renderPageMenu() {
    var menu = $('page-menu');
    menu.textContent = '';
    // a fragment has no properties nor template: its Doc and the console's fragments
    if (fragmentKey) {
      if (hasDoc()) menu.appendChild(advancedOnly(shell.menuItem(t('author.page.openDoc'), 'doc', function () { if (state.page) window.open(state.page.page.docUrl, '_blank', 'noopener'); })));
      menu.appendChild(shell.menuItem(t('author.page.openConsole'), 'sites', function () { shell.go('/#fragments'); }));
      return;
    }
    menu.appendChild(shell.menuItem(t('author.page.properties'), 'properties', function () {
      dialogs.properties(state.page.properties, state.site.templates, state.page.template.name, languageHere()).then(function (values) {
        if (values) change(api.properties({ address: state.address, values: values }));
      });
    }));
    // what the build found to fix on this page, in words
    if (state.page && state.page.warnings.length) menu.appendChild(shell.menuItem(t('author.page.showWarnings', { count: state.page.warnings.length }), 'info', showWarnings));
    // the page's template, as AEM's page information offers it, whatever the advanced options
    menu.appendChild(shell.menuItem(t('author.page.editTemplate'), 'templates', function () {
      shell.go(model.editorUrl('template', state.page.template.name));
    }));
    // the page as the site's preview has it, in a tab of its own (the latest build, links that work)
    menu.appendChild(shell.menuItem(t('author.page.openPreview'), 'eye', function () { window.open('/seedpage/preview?to=' + encodeURIComponent(state.address), '_blank', 'noopener'); }));
    if (hasDoc()) menu.appendChild(advancedOnly(shell.menuItem(t('author.page.openDoc'), 'doc', function () { window.open(state.page.page.docUrl, '_blank', 'noopener'); })));
    menu.appendChild(shell.menuItem(t('author.page.openConsole'), 'sites', function () { shell.go('/#pages'); }));
  }

  function showWarnings() {
    var list = node('ul', { className: 'warnings' }, model.warningTexts(state.page.warnings, t).map(function (line) { return node('li', { text: line }); }));
    dialogs.open(t('author.warnings.title'), [{ label: '', content: [list] }], function () { return true; }, { small: true });
  }

  function panelTab(which) {
    ['components', 'tree', 'assets'].forEach(function (w) {
      $('tab-' + w).setAttribute('aria-selected', which === w ? 'true' : 'false');
      $('section-' + w).hidden = which !== w;
    });
    if (which === 'assets') renderAssets();
  }

  // the site's assets, the images first, each dragged onto the page
  function renderAssets() {
    var box = $('assets');
    var filter = $('asset-filter').value.trim().toLowerCase();
    box.textContent = '';
    var shown = state.site.assets.filter(function (a) { return !filter || a.path.toLowerCase().indexOf(filter) >= 0; });
    if (!shown.length) box.appendChild(node('p', { className: 'panel__hint', text: t('author.assets.none') }));
    shown.forEach(function (a) {
      var tile = node('div', { className: 'asset-tile', draggable: a.image ? 'true' : 'false', title: a.path, tabindex: '0' }, [
        a.image ? node('img', { src: '/seedpage/api/asset?id=' + a.fileId, alt: '', loading: 'lazy' }) : node('span', { className: 'asset-tile__file' }, [self.SeedPageAuthorIcons.icon('doc')]),
        node('span', { text: a.name }),
      ]);
      tile.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData(canvas.DRAG_TYPE, JSON.stringify({ asset: a.fileId }));
        e.dataTransfer.effectAllowed = 'copy';
        canvas.dragStart({ asset: a.fileId });
      });
      box.appendChild(tile);
    });
  }

  function wire() {
    $('filter').addEventListener('input', renderComponents);
    $('tab-components').addEventListener('click', function () { panelTab('components'); });
    $('tab-tree').addEventListener('click', function () { panelTab('tree'); });
    $('tab-assets').addEventListener('click', function () { panelTab('assets'); });
    $('asset-filter').addEventListener('input', renderAssets);
    shell.dropdown($('page-info'), $('page-menu'));
    shell.dropdown($('mode-button'), $('mode-menu'));
    $('toggle-panel').addEventListener('click', function () {
      var ws = document.querySelector('.workspace');
      var wide = ws.classList.toggle('is-wide');
      ws.classList.toggle('is-open', !wide);
      $('toggle-panel').setAttribute('aria-pressed', wide ? 'false' : 'true');
      setTimeout(canvas.redraw, 250);
    });
  }

  shell.start(function () { if (state.mode === 'layout' && !shell.advanced()) setMode('edit'); renderComponents(); renderTree(); renderDevices(); renderModes(); renderPageMenu(); }).then(function () {
    shell.busy(t('author.loading.site'));
    // publishing what is in Drive now, from where it was edited
    self.SeedPageAuthorPublish.create({ t: t, node: node, icons: self.SeedPageAuthorIcons, api: api, slot: document.querySelector('.topbar__end') });
    // a Git site: whether its changes reached GitHub, and what two people changed at once
    self.SeedPageAuthorSync.create({ t: t, node: node, icons: self.SeedPageAuthorIcons, api: api, model: self.SeedPageAuthorModel, slot: document.querySelector('.topbar__end'), onChanged: function () { reload(); } });
    return api.site();
  }).then(function (site) {
    state.site = site;
    $('site-name').textContent = site.name;
    if (fragmentKey) $('back').href = '/#fragments';
    wire();
    renderDevices();
    renderPageMenu();
    var known = fragmentKey ? (site.fragments || []).indexOf(fragmentKey) >= 0 : isPage(site, state.address);
    if (!state.address || !known) {
      $('canvas').textContent = t('author.page.notFound');
      shell.idle();
      return;
    }
    state.renderedFor = 'edit';
    setMode('edit');
    return reload();
  }, failed);
})();
