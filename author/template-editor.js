// The template editor: a template drawn as the page it frames, composed by dragging
// containers, fragments and components onto it, each container locked (the same on
// every page) or open to the pages; its columns resized in Layout. Every change is the
// template's structure (or layout) saved to its Sheet, then the template drawn again.
(function () {
  var model = self.SeedPageAuthorModel;
  var api = self.SeedPageAuthorApi.createApi(function (url, options) { return fetch(url, options); });
  var shell = self.SeedPageAuthorShell.create({ api: api });
  var t = shell.t;
  var node = shell.node;
  var say = shell.say;
  var failed = shell.failed;
  var name = model.editorTarget('template', location.pathname, location.search);
  var state = { site: null, template: null, mode: 'edit', device: 'desktop' };
  var $ = function (id) { return document.getElementById(id); };
  var ELEMENTS = ['div', 'section', 'main', 'aside', 'article', 'nav', 'header', 'footer'];

  var canvas = self.SeedPageAuthorCanvas.create({
    frame: $('frame'),
    overlay: $('overlay'),
    stage: $('stage'),
    toolbar: $('toolbar'),
    model: model,
    t: t,
    template: true,
    actionsFor: actionsFor,
    onAction: onAction,
    onDrop: function (where) { add(where.type, where.container, where.index); },
    onMove: function (where) { save(model.moveNode(state.template.structure, where.id, where.container, where.index)); },
    onLock: function (i) { save(edited(i.id, { editable: !i.editable })); },
    onLayout: function (i, layout) {
      shell.busy(t('author.saving'));
      api.templateLayout(Object.assign({}, layout, { name: name, id: i.id })).then(function () {
        say(t('author.saved'));
        return reload();
      }, failed);
    },
    onLoad: function () { shell.idle(); },
  });
  var dialogs = self.SeedPageAuthorDialogs.create({ t: t, model: model });

  var componentName = function (type) {
    var key = 'component.' + type + '.name';
    return t(key) === key ? type : t(key);
  };
  var nodeOf = function (id) { return state.template.structure.filter(function (n) { return n.id === id; })[0]; };
  var edited = function (id, changes) {
    return state.template.structure.map(function (n) { return n.id === id ? Object.assign({}, n, changes) : n; });
  };
  // a fragment's name without the language folder: a template has no language
  var fragmentNames = function () {
    var prefixes = state.site.languages.length > 1 ? state.site.languages.map(function (l) { return l.prefix.replace(/^\/|\/$/g, '') + '/'; }) : [];
    var names = state.site.fragments.map(function (f) {
      var p = prefixes.filter(function (x) { return f.indexOf(x) === 0; })[0];
      return p ? f.slice(p.length) : f;
    });
    return names.filter(function (n, i) { return names.indexOf(n) === i; }).sort();
  };

  function save(nodes) {
    shell.busy(t('author.saving'));
    return api.saveStructure({ name: name, nodes: nodes }).then(function () {
      say(t('author.saved'));
      return reload();
    }, failed);
  }

  // a template's fragments by name, without the language folder: walked in a window as the console's
  var fragmentSite = function () {
    var names = fragmentNames();
    var folders = names.map(function (n) { return n.split('/').slice(0, -1).join('/'); }).filter(Boolean)
      .reduce(function (all, path) { path.split('/').forEach(function (_, i, parts) { var f = parts.slice(0, i + 1).join('/'); if (all.indexOf(f) < 0) all.push(f); }); return all; }, [])
      .map(function (path) { return { path: path, name: path.split('/').pop() }; });
    return { keys: names, folders: folders, languages: [] };
  };

  function pickFragment(current) {
    return dialogs.chooseFragment(t('author.template.chooseFragment'), current, fragmentSite());
  }

  // a piece dropped from the side panel: named by SeedPage; a fragment says which one it shows
  function add(type, parent, index) {
    var nodes = state.template.structure;
    if (type === 'fragment') {
      return pickFragment(null).then(function (fragment) {
        if (!fragment) return;
        var id = nodeOf(fragment) ? model.newNodeId(nodes, fragment) : fragment;
        return save(model.insertNode(nodes, { id: id, type: 'fragment', fragment: fragment, element: null, variants: [] }, parent, index));
      });
    }
    if (type === 'container') return save(model.insertNode(nodes, { id: model.newNodeId(nodes, 'container'), type: 'container', editable: true, element: 'div', variants: [] }, parent, index));
    return save(model.insertNode(nodes, { id: model.newNodeId(nodes, type), type: type, variants: [] }, parent, index));
  }

  // the fragment a piece shows (or the piece is part of), opened in its own editor in the site's
  // first language that has it: a template names it without the language folder
  var fragmentKey = function (selected) {
    var whole = selected.type === 'fragment' ? selected : selected.fragment;
    var n = whole && nodeOf(whole.id);
    if (!n || !n.fragment) return null;
    var keys = state.site.fragments || [];
    var tries = state.site.languages.map(function (l) { return (l.prefix.replace(/^\/|\/$/g, '') + '/' + n.fragment).replace(/^\//, ''); }).concat([n.fragment]);
    return tries.filter(function (k) { return keys.indexOf(k) >= 0; })[0] || null;
  };

  function actionsFor(selected) {
    var open = fragmentKey(selected) ? [{ label: t('author.toolbar.editFragment'), action: 'edit-fragment', icon: 'fragment' }] : [];
    if (selected.locked) return open;
    var actions = open.concat([{ label: t('author.toolbar.edit'), action: 'edit', icon: 'wrench' }]);
    if (selected.type === 'container') actions.push({ label: selected.editable ? t('author.template.lock') : t('author.template.unlock'), action: 'lock', icon: selected.editable ? 'lockOpen' : 'lockClosed' });
    return actions.concat([
      { label: t('author.toolbar.up'), action: 'up', icon: 'up' },
      { label: t('author.toolbar.down'), action: 'down', icon: 'down' },
      { label: t('author.toolbar.delete'), action: 'delete', danger: true, icon: 'trash' },
    ]);
  }

  function onAction(action, selected) {
    if (action === 'edit-fragment') return shell.go(model.editorUrl('fragment', fragmentKey(selected)));
    var n = nodeOf(selected.id);
    if (!n) return;
    var siblings = state.template.structure.filter(function (x) { return x.parent === n.parent; });
    var at = siblings.indexOf(n);
    if (action === 'lock') return save(edited(n.id, { editable: !n.editable }));
    if (action === 'up' && at > 0) return save(model.moveNode(state.template.structure, n.id, n.parent, at - 1));
    if (action === 'down' && at < siblings.length - 1) return save(model.moveNode(state.template.structure, n.id, n.parent, at + 1));
    if (action === 'delete') {
      if (!window.confirm(t('author.template.confirmDelete'))) return;
      return save(model.removeNode(state.template.structure, n.id));
    }
    if (action === 'edit') return properties(n);
  }

  // the content types whose pages this template lays out (their detail template)
  var modelsHere = function () { return (state.site.models || []).filter(function (m) { return m.template === name; }); };

  /**
   * bindingEditor(n) -> { el, read() } | null: on a template of content types, which of an item's fields a
   * locked component shows (core-model §5b), each of its parts ticking the fields that fill it, in their order
   */
  function bindingEditor(n) {
    var models = modelsHere();
    if (!models.length || n.type === 'container' || n.type === 'fragment') return null;
    var component = state.site.components.filter(function (c) { return c.name === n.type; })[0] || null;
    var targets = model.bindingTargets(component, n.type);
    if (!targets.length) return null;
    // the fields of every type laid out here, once each
    var fields = [];
    models.forEach(function (m) { m.fields.forEach(function (f) { if (!fields.some(function (g) { return g.name === f.name; })) fields.push(f); }); });
    var now = model.bindingOf(n.fields);
    // a part no field of these types may fill (a link, without link fields) is not offered
    var rows = targets.filter(function (target) { return model.bindable(target, fields).length; }).map(function (target) {
      var boxes = model.bindable(target, fields).map(function (f) {
        var input = node('input', { type: 'checkbox', id: 'b-' + target.name + '-' + f.name });
        input.checked = (now[target.name] || []).indexOf(f.name) >= 0;
        return { name: f.name, input: input, el: node('div', { className: 'field field--inline' }, [input, node('label', { for: input.id, text: f.label })]) };
      });
      var key = 'component.field.' + target.name;
      var label = target.name === 'items' ? t('author.template.itemRows') : t(key) === key ? target.name : t(key);
      return { name: target.name, boxes: boxes, el: node('div', { className: 'field' }, [node('span', { className: 'field__label', text: label }), node('div', { className: 'variants' }, boxes.map(function (b) { return b.el; }))]) };
    });
    var hint = node('p', { className: 'field__hint', text: t('author.template.itemFieldsHint', { models: models.map(function (m) { return m.label; }).join(', ') }) });
    return {
      el: [hint].concat(rows.map(function (r) { return r.el; })),
      read: function () {
        var out = {};
        rows.forEach(function (r) {
          // in the type's order, as the page shows them
          out[r.name] = fields.map(function (f) { return f.name; }).filter(function (f) { return r.boxes.some(function (b) { return b.name === f && b.input.checked; }); });
        });
        return model.bindingText(out);
      },
    };
  }

  // which content types may be pages under the pages made from this template
  function chooseModels() {
    var models = state.site.models || [];
    var boxes = models.map(function (m) {
      var input = node('input', { type: 'checkbox', id: 'm-' + m.name });
      input.checked = (state.template.allowedModels || []).indexOf(m.name) >= 0;
      return { name: m.name, input: input, el: node('div', { className: 'field field--inline' }, [input, node('label', { for: input.id, text: m.label })]) };
    });
    var content = models.length ? [node('p', { className: 'field__hint', text: t('author.template.modelsHint') })].concat(boxes.map(function (b) { return b.el; })) : [node('p', { className: 'field__hint', text: t('author.template.noModels') })];
    return dialogs.open(t('author.template.models'), [{ label: '', content: content }], function () {
      return boxes.filter(function (b) { return b.input.checked; }).map(function (b) { return b.name; });
    }).then(function (picked) {
      if (!picked) return;
      shell.busy(t('author.saving'));
      return api.templateModels({ name: name, models: picked }).then(function () {
        say(t('author.saved'));
        return reload();
      }, failed);
    });
  }

  // what a piece is beyond where it sits: the element it renders as, the components pages may add, its style
  function properties(n) {
    var content = [];
    var element = null;
    var policy = null;
    var fragment = null;
    if (n.type === 'container') {
      element = node('select', {}, ELEMENTS.map(function (e) { var o = node('option', { value: e, text: t('author.template.element.' + e) }); o.selected = e === (n.element || 'div'); return o; }));
      content.push(dialogs.field(t('author.template.elementLabel'), element));
      var names = Object.keys(state.site.policies || {});
      policy = node('select', {}, [node('option', { value: '', text: t('author.template.anyComponent') })].concat(names.map(function (p) { var o = node('option', { value: p, text: p }); o.selected = p === n.policy; return o; })));
      content.push(dialogs.field(t('author.template.policy'), policy, t('author.template.policyHint')));
    }
    if (n.type === 'fragment') {
      fragment = dialogs.chosen(t('author.template.fragment'), n.fragment ? { value: n.fragment } : null, function (current) {
        return pickFragment(current).then(function (key) { return key ? { value: key } : null; });
      });
      content.push(fragment.el);
    }

    var available = n.type === 'container' || n.type === 'fragment' ? state.site.structureVariants[n.type] : ((state.site.components.filter(function (c) { return c.name === n.type; })[0] || {}).variants || []);
    var boxes = available.map(function (v) {
      var input = node('input', { type: 'checkbox', id: 'v-' + v });
      input.checked = (n.variants || []).indexOf(v) >= 0;
      return { name: v, input: input, el: node('div', { className: 'field field--inline' }, [input, node('label', { for: 'v-' + v, text: t('component.variant.' + v) === 'component.variant.' + v ? v : t('component.variant.' + v) })]) };
    });
    var binding = bindingEditor(n);
    var sections = [];
    if (content.length) sections.push({ label: t('author.component.content'), content: content });
    if (binding) sections.push({ label: t('author.template.itemFields'), content: binding.el });
    if (boxes.length) sections.push({ label: t('author.component.styles'), content: boxes.map(function (b) { return b.el; }) });
    if (!sections.length) sections.push({ label: '', content: [node('p', { className: 'field__hint', text: t('author.component.nothing') })] });
    var title = n.type === 'container' ? t('author.template.container') : n.type === 'fragment' ? t('author.template.fragment') : componentName(n.type);
    return dialogs.open(title, sections, function () {
      return {
        element: element ? element.value : n.element || null,
        policy: policy ? policy.value || null : n.policy || null,
        fragment: fragment ? fragment.read() || null : n.fragment || null,
        variants: boxes.filter(function (b) { return b.input.checked; }).map(function (b) { return b.name; }),
        fields: binding ? binding.read() || null : n.fields || null,
      };
    }).then(function (changes) {
      if (changes) save(edited(n.id, changes));
    });
  }

  // the template as a tree: the root, the whole page, and every piece inside it, nested as they sit
  function renderTree() {
    var box = $('content-tree');
    box.textContent = '';
    if (!state.template) return;
    var labelOf = function (n) {
      if (n.type === 'container') return t('author.template.container') + ' · ' + n.id;
      if (n.type === 'fragment') return t('author.template.fragment') + ' · ' + (n.fragment || n.id);
      return componentName(n.type);
    };
    var branch = function (parent) {
      return state.template.structure.filter(function (n) { return (n.parent || null) === parent; }).map(function (n) {
        var row = node('button', { type: 'button', className: 'content-tree__item' }, [self.SeedPageAuthorIcons.icon(n.type === 'container' || n.type === 'fragment' ? n.type : 'components'), node('span', { text: labelOf(n) })]);
        if (n.type === 'container') row.appendChild(self.SeedPageAuthorIcons.icon(n.editable ? 'lockOpen' : 'lockClosed'));
        row.addEventListener('click', function () { if (!canvas.selectId(n.id)) say(t('author.tree.notShown')); });
        var li = node('li', {}, [row]);
        var children = branch(n.id);
        if (children.length) li.appendChild(node('ul', {}, children));
        return li;
      });
    };
    var top = node('button', { type: 'button', className: 'content-tree__item', disabled: true }, [self.SeedPageAuthorIcons.icon('sites'), node('span', { text: t('author.template.root') })]);
    box.appendChild(node('li', {}, [top, node('ul', {}, branch(null))]));
  }

  function panelTab(which) {
    ['pieces', 'tree'].forEach(function (w) {
      $('tab-' + w).setAttribute('aria-selected', which === w ? 'true' : 'false');
      $('section-' + w).hidden = which !== w;
    });
  }

  function piece(type, label, purpose) {
    var item = node('li', { className: 'component' + (type === 'container' || type === 'fragment' ? ' component--structure' : ''), tabindex: '0', draggable: 'true' }, [
      type === 'container' || type === 'fragment' ? node('span', { className: 'component__icon', 'aria-hidden': 'true' }, [self.SeedPageAuthorIcons.icon(type)]) : node('span', { className: 'component__icon', text: label.charAt(0).toUpperCase(), 'aria-hidden': 'true' }),
      node('span', {}, [node('span', { className: 'component__name', text: label }), node('span', { className: 'component__purpose', text: purpose })]),
    ]);
    item.addEventListener('dragstart', function (e) {
      e.dataTransfer.setData(canvas.DRAG_TYPE, JSON.stringify({ type: type }));
      e.dataTransfer.effectAllowed = 'copy';
      canvas.dragStart(type);
    });
    // without a mouse: at the end of the page
    item.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') add(type, null, 9999);
    });
    return item;
  }

  function renderPieces() {
    var pieces = $('pieces');
    pieces.textContent = '';
    pieces.appendChild(piece('container', t('author.template.container'), t('author.template.containerPurpose')));
    pieces.appendChild(piece('fragment', t('author.template.fragment'), t('author.template.fragmentPurpose')));
    var list = $('components');
    var filter = $('filter').value.trim().toLowerCase();
    list.textContent = '';
    var shown = state.site.components.filter(function (c) {
      var label = componentName(c.name);
      return !filter || label.toLowerCase().indexOf(filter) >= 0 || c.name.indexOf(filter) >= 0;
    });
    model.groupsOf(shown).forEach(function (g) {
      list.appendChild(node('li', { className: 'group__title', text: t('author.group.' + g.group) }));
      g.items.forEach(function (c) {
        var key = 'component.' + (c.base || c.name) + '.purpose';
        list.appendChild(piece(c.name, componentName(c.name), c.purpose || (t(key) === key ? '' : t(key))));
      });
    });
  }

  function renderDevices() {
    var box = $('devices');
    box.textContent = '';
    model.devices(state.site.breakpoints).forEach(function (d) {
      var b = node('button', { type: 'button', className: 'device' }, [self.SeedPageAuthorIcons.icon(d.name), node('span', { text: t('author.device.' + d.name) + (d.width ? ' · ' + d.width + 'px' : '') })]);
      b.setAttribute('aria-pressed', d.name === state.device ? 'true' : 'false');
      b.addEventListener('click', function () { state.device = d.name; renderDevices(); setDevice(); });
      box.appendChild(b);
    });
  }

  function setDevice() {
    var d = model.devices(state.site.breakpoints).filter(function (x) { return x.name === state.device; })[0];
    canvas.setDevice(d.width || 0, model.breakpointFor(d.width || 99999, state.site.breakpoints).name, state.site.breakpoints);
  }

  function setMode(mode) {
    state.mode = mode;
    renderModes();
    $('emulator').hidden = mode !== 'layout';
    if (mode === 'layout') setDevice();
    else canvas.setDevice(0, model.breakpointFor(99999, state.site.breakpoints).name, state.site.breakpoints);
    canvas.setMode(mode);
    setTimeout(canvas.redraw, 50);
  }

  // the mode menu: Structure, Layout and Preview, one at a time
  function renderModes() {
    var button = $('mode-button');
    var current = state.mode;
    var icons = { edit: 'container', layout: 'layout', preview: 'eye' };
    var labelOf = function (m) { return m === 'edit' ? t('author.template.structure') : t('author.mode.' + m); };
    button.textContent = '';
    button.appendChild(self.SeedPageAuthorIcons.icon(icons[current]));
    button.appendChild(node('span', { text: labelOf(current) }));
    button.appendChild(self.SeedPageAuthorIcons.icon('chevronDown'));
    var menu = $('mode-menu');
    menu.textContent = '';
    Object.keys(icons).forEach(function (m) {
      var it = shell.menuItem(labelOf(m), icons[m], function () { setMode(m); });
      it.setAttribute('role', 'menuitemradio');
      it.setAttribute('aria-checked', current === m ? 'true' : 'false');
      menu.appendChild(it);
    });
  }

  function reload() {
    shell.busy(t('author.loading.page'));
    return api.template(name).then(function (template) {
      state.template = template;
      $('template-title').textContent = template.label;
      document.title = template.label + ' · ' + state.site.name;
      canvas.setLayouts(template.layout);
      renderTree();
      canvas.load(api.templateRenderUrl(name, Date.now()));
    }, failed);
  }

  function wire() {
    $('filter').addEventListener('input', renderPieces);
    $('tab-pieces').addEventListener('click', function () { panelTab('pieces'); });
    $('tab-tree').addEventListener('click', function () { panelTab('tree'); });
    $('template-models').hidden = !(state.site.models || []).length;
    $('template-models').addEventListener('click', chooseModels);
    shell.dropdown($('mode-button'), $('mode-menu'));
    $('toggle-panel').addEventListener('click', function () {
      var ws = document.querySelector('.workspace');
      var wide = ws.classList.toggle('is-wide');
      $('toggle-panel').setAttribute('aria-pressed', wide ? 'false' : 'true');
      setTimeout(canvas.redraw, 250);
    });
  }

  shell.start(function () { renderPieces(); renderDevices(); renderModes(); }).then(function () {
    shell.busy(t('author.loading.site'));
    return api.site();
  }).then(function (site) {
    state.site = site;
    $('site-name').textContent = site.name;
    wire();
    renderPieces();
    renderDevices();
    setMode('edit');
    return reload();
  }, failed);
})();
