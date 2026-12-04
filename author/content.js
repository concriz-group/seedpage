// The site's content items in the console (specs/037-content-types): each content model (an
// event, a news item) with its items, grouped by their folders, and an item edited in a form
// made from its model's fields. Saving writes the item; its page is made by the build.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorContent = api;
})((function () {
  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var api = opts.api;
    var model = opts.model;
    var shell = opts.shell;
    var dialogs = opts.dialogs;
    var list = opts.list;
    var editor = opts.editor;
    var buttons = opts.buttons;
    var reload = opts.reload;
    var site = null;
    var chosen = null;
    var current = null;
    var filter = '';
    var dirty = false;
    // a model edited (its fields, template and channels), in the place of an item
    var editing = false;
    var models = opts.modelEditor.create({ t: t, node: node, api: api, model: model, shell: shell, dialogs: dialogs, editor: editor });

    var setDirty = function (yes) {
      dirty = yes;
      buttons.save.disabled = !yes;
    };
    var modelOf = function (name) { return (site.models || []).filter(function (m) { return m.name === name; })[0] || null; };
    var images = function () { return (site.assets || []).filter(function (a) { return a.image; }); };

    // ---- the list: models, then the chosen model's items by folder ----

    function drawList() {
      list.textContent = '';
      var models = site.models || [];
      if (!chosen && models.length) chosen = models[0].name;
      models.forEach(function (m) {
        var b = node('button', { type: 'button', className: 'data__item' + (chosen === m.name ? ' is-current' : '') }, [node('span', { text: m.label }), node('span', { className: 'data__count', text: String((site.items || []).filter(function (i) { return i.model === m.name; }).length) })]);
        b.addEventListener('click', function () { leave().then(function (yes) { if (!yes) return; chosen = m.name; current = null; editing = false; setDirty(false); drawList(); draw(); }); });
        list.appendChild(b);
      });
      // whoever builds the site defines the types of content (advanced options)
      if (shell.advanced()) {
        var tools = node('div', { className: 'content__models' });
        if (chosen) {
          var edit = node('button', { type: 'button', className: 'button button--quiet', text: t('author.model.editShort') });
          edit.addEventListener('click', function () { editModel(chosen); });
          tools.appendChild(edit);
        }
        var add = node('button', { type: 'button', className: 'button button--quiet', 'data-icon': 'plus', text: t('author.model.create') });
        add.addEventListener('click', function () { editModel(null); });
        tools.appendChild(add);
        list.appendChild(tools);
      }
      if (!chosen) return;
      var search = node('input', { type: 'search', className: 'content__search', placeholder: t('author.content.search'), 'aria-label': t('author.content.search') });
      search.value = filter;
      search.addEventListener('input', function () { filter = search.value; drawItems(box); });
      var box = node('div', { className: 'content__items' });
      list.appendChild(node('div', { className: 'content__list' }, [search, box]));
      drawItems(box);
    }

    function drawItems(box) {
      box.textContent = '';
      var mine = (site.items || []).filter(function (i) { return i.model === chosen && model.matches(filter, [i.title, i.slug, i.folder, i.path]); });
      var groups = {};
      mine.forEach(function (i) { (groups[i.folder] = groups[i.folder] || []).push(i); });
      Object.keys(groups).sort().forEach(function (folder) {
        if (folder) box.appendChild(node('p', { className: 'content__folder', text: folder }));
        groups[folder].sort(function (a, b) { return a.slug < b.slug ? -1 : 1; }).forEach(function (i) {
          var b = node('button', { type: 'button', className: 'data__item' + (current && current.id === i.id ? ' is-current' : '') }, [node('span', { text: (i.title || i.slug) + ((site.languages || []).length > 1 ? ' · ' + i.language : '') }), node('span', { className: 'data__folder', text: i.address ? i.address : t('author.content.noPage') })]);
          b.addEventListener('click', function () { open(i.id); });
          box.appendChild(b);
        });
      });
      if (!mine.length) box.appendChild(node('p', { className: 'listview__hint', text: t('author.content.empty') }));
    }

    // ---- the form: one input per field of the model ----

    var asInput = function (field, value) {
      if (field.type === 'datetime') return String(value || '').replace(' ', 'T');
      return Array.isArray(value) ? value.join(', ') : String(value === null || value === undefined ? '' : value);
    };

    function fieldInput(field) {
      var value = current.values[field.name];
      var set = function (v) { current.values[field.name] = v; setDirty(true); };
      var id = 'item-' + field.name;
      if (field.type === 'link') {
        var link = value || { text: '', href: '' };
        var text = node('input', { type: 'text', id: id, placeholder: t('author.content.linkText') });
        var href = node('input', { type: 'url', placeholder: t('author.content.linkAddress'), 'aria-label': t('author.content.linkAddress') });
        text.value = link.text || '';
        href.value = link.href || '';
        var both = function () { set({ text: text.value, href: href.value }); };
        text.addEventListener('input', both);
        href.addEventListener('input', both);
        return node('div', { className: 'content__pair' }, [text, href]);
      }
      if (field.type === 'image') {
        var select = node('select', { id: id });
        select.appendChild(node('option', { value: '', text: t('author.data.noImage') }));
        // an image of the site's assets (a folder site's file names it) is that asset; a Doc's own stays as it is unless another is chosen
        var source = value && value.image ? model.imageSource({ kind: 'image', src: value.image }) : null;
        var ownAsset = source && source.kind === 'asset' && images().some(function (a) { return a.fileId === source.id; }) ? source.id : null;
        var docImage = value && value.image && !ownAsset;
        if (docImage) select.appendChild(node('option', { value: 'keep', text: t('author.content.docImage') }));
        var picked = value && value.href ? model.assetIdOf({ kind: 'link', href: value.href }) : ownAsset;
        images().forEach(function (a) { select.appendChild(node('option', { value: a.fileId, text: a.path })); });
        select.value = docImage ? 'keep' : picked || '';
        // left as it is, the cell is kept (null)
        current.values[field.name] = value && value.image ? null : value;
        select.addEventListener('change', function () {
          var asset = images().filter(function (a) { return a.fileId === select.value; })[0];
          set(select.value === 'keep' ? null : asset ? model.assetValue(asset) : { text: '', href: '' });
        });
        return select;
      }
      if (field.type === 'item') {
        // the items of its model in this item's language, by their titles
        var mine = (site.items || []).filter(function (i) { return i.id === current.id; })[0];
        var language = mine ? mine.language : ((site.languages || [])[0] || {}).tag;
        var others = (site.items || []).filter(function (i) { return i.model === field.options[0] && i.id !== current.id && (!language || !i.language || i.language === language); });
        var ref = node('select', { id: id });
        ref.appendChild(node('option', { value: '', text: '—' }));
        others.forEach(function (i) { ref.appendChild(node('option', { value: i.slug, text: i.title || i.slug })); });
        // written by hand it may be the place's title or address: chosen by its name
        ref.value = model.parseItemValue(field, asInput(field, value)).value || '';
        ref.addEventListener('change', function () { set(ref.value); check(field); });
        return ref;
      }
      if (field.type === 'option' || field.type === 'boolean') {
        var choices = field.type === 'boolean' ? [['yes', t('author.content.yes')], ['no', t('author.content.no')]] : field.options.map(function (o) { return [o, o]; });
        var pick = node('select', { id: id });
        pick.appendChild(node('option', { value: '', text: '—' }));
        choices.forEach(function (c) { pick.appendChild(node('option', { value: c[0], text: c[1] })); });
        pick.value = asInput(field, value).toLowerCase() === 'sim' ? 'yes' : asInput(field, value);
        pick.addEventListener('change', function () { set(pick.value); check(field); });
        return pick;
      }
      var types = { date: 'date', datetime: 'datetime-local' };
      var input = node('input', field.type === 'number' ? { type: 'text', id: id, inputmode: 'decimal' } : { type: types[field.type] || 'text', id: id });
      input.value = asInput(field, value);
      input.addEventListener('input', function () { set(input.value); check(field); });
      return input;
    }

    function richField(field, label) {
      var rich = dialogs.richText(current.values[field.name], label, {
        pages: function () { return site.pages || []; },
        onChange: function () { current.values[field.name] = rich.read().paragraphs; setDirty(true); },
      });
      return rich.el;
    }

    // what is wrong with a field's value, said under it (the same rules as the service's)
    function check(field) {
      var error = model.TEXT_TYPES.indexOf(field.type) >= 0 ? model.itemValueError(field, asInput(field, current.values[field.name])) : null;
      var hint = document.getElementById('item-error-' + field.name);
      if (hint) hint.textContent = error ? t('author.content.error.' + error) : '';
      return error;
    }

    function draw() {
      editor.textContent = '';
      buttons.remove.hidden = !current || !current.id;
      buttons.preview.hidden = !current || !current.address;
      buttons.create.disabled = !chosen;
      if (!current) {
        editor.appendChild(node('p', { className: 'listview__hint', text: t((site.models || []).length ? 'author.content.pick' : shell.advanced() ? 'author.content.noneAdvanced' : 'author.content.none') }));
        return;
      }
      var m = modelOf(current.model);
      if (current.address) buttons.preview.href = api.renderUrl(current.address, Date.now());
      var where = [];
      if (!current.id) {
        var name = node('input', { type: 'text', id: 'item-name' });
        name.value = current.name;
        name.addEventListener('input', function () { current.name = name.value; setDirty(true); });
        where.push(node('label', { className: 'field' }, [node('span', { className: 'field__label', text: t('author.content.name') }), name]));
      }
      var folder = node('input', { type: 'text', id: 'item-folder', placeholder: t('author.content.folderHint') });
      folder.value = current.folder;
      folder.addEventListener('input', function () { current.folder = folder.value; setDirty(true); });
      where.push(node('label', { className: 'field' }, [node('span', { className: 'field__label', text: t('author.content.folder') }), folder]));
      editor.appendChild(node('div', { className: 'data__head' }, [node('h2', { className: 'data__title', text: current.id ? current.slug : t('author.content.new', { model: m.label }) }), current.address ? node('span', { className: 'data__folder', text: current.address }) : null, pageEditor(m)]));
      var fields = m.fields.map(function (f) {
        var label = f.label + (f.required ? ' *' : '');
        var error = node('span', { className: 'field__error', id: 'item-error-' + f.name, role: 'status' });
        // rich text in the same editor as a component's, which carries its own label
        if (f.type === 'richtext') return node('div', {}, [richField(f, label), error]);
        return node('div', { className: 'field' }, [node('label', { className: 'field__label', for: 'item-' + f.name, text: label }), fieldInput(f), error]);
      });
      editor.appendChild(node('form', { className: 'content__form' }, where.concat(fields)));
      var languages = languagesOf(current);
      if (languages) editor.appendChild(languages);
      // a value written wrong in the document is said as soon as the item opens
      if (current.id) m.fields.forEach(check);
    }

    // its page's own components, when its type's template has containers for them: edited as a page is
    function pageEditor(m) {
      var template = (site.templates || []).filter(function (x) { return x.name === m.template; })[0];
      if (!current.id || !current.address || !template || !(template.editable || []).length) return null;
      return node('a', { className: 'button button--quiet', href: model.editorUrl('page', current.address), text: t('author.content.editPage') });
    }

    // the item in each other language: open it there, or make it there from this one
    function languagesOf(item) {
      var all = site.languages || [];
      var mine = (site.items || []).filter(function (i) { return i.id === item.id; })[0];
      if (all.length < 2 || !mine) return null;
      var rows = all.filter(function (l) { return l.tag !== mine.language; }).map(function (l) {
        var there = (site.items || []).filter(function (i) { return i.key === mine.key && i.language === l.tag; })[0];
        var b = node('button', { type: 'button', className: 'action action--link', text: t(there ? 'author.console.translationShow' : 'author.console.translationCreate') });
        b.addEventListener('click', function () {
          if (there) return open(there.id);
          leave().then(function (yes) {
            if (!yes) return;
            setDirty(false);
            shell.busy(t('author.saving'));
            api.translateItem({ id: mine.id, language: l.tag }).then(function (made) {
              return reload().then(function () { return open(made.id); });
            }).catch(shell.failed);
          });
        });
        return node('div', { className: 'details__language' }, [
          node('span', { className: 'details__language-name' }, [node('strong', { text: l.name }), node('span', { className: 'muted', text: there ? (there.address || t('author.content.noPage')) : t('author.console.untranslated') })]),
          b,
        ]);
      });
      return node('section', { className: 'details__languages' }, [node('h3', { text: t('author.console.translations') })].concat(rows));
    }

    // ---- a model: its form in the place of an item's ----

    function editModel(name) {
      leave().then(function (yes) {
        if (!yes) return;
        setDirty(false);
        current = null;
        editing = true;
        buttons.remove.hidden = true;
        buttons.preview.hidden = true;
        buttons.create.disabled = true;
        models.open(site, name ? modelOf(name) : null, function (saved, changed) {
          editing = false;
          if (saved) chosen = saved;
          else if (changed) chosen = null;
          (changed ? reload() : Promise.resolve()).then(function () { drawList(); draw(); });
        });
      });
    }

    // ---- reading, saving, removing ----

    function leave() {
      if (editing) return models.leave();
      if (!dirty) return Promise.resolve(true);
      return dialogs.confirm(t('author.data.unsavedTitle'), t('author.content.unsaved'), t('author.data.discard'));
    }

    function open(id) {
      return leave().then(function (yes) {
        if (!yes) return;
        shell.busy(t('author.loading.data'));
        return api.item(id).then(function (item) {
          current = { id: item.id, model: item.model, slug: item.slug, folder: item.folder, values: item.values, address: item.address };
          current.folderBefore = item.folder;
          setDirty(false);
          drawList();
          draw();
          shell.idle();
        }, shell.failed);
      });
    }

    buttons.create.addEventListener('click', function () {
      leave().then(function (yes) {
        if (!yes || !chosen) return;
        var m = modelOf(chosen);
        var values = {};
        m.fields.forEach(function (f) { values[f.name] = f.type === 'richtext' ? [] : f.type === 'image' ? null : f.type === 'link' ? { text: '', href: '' } : ''; });
        current = { id: null, model: chosen, name: '', folder: '', values: values, address: null };
        setDirty(true);
        draw();
        document.getElementById('item-name').focus();
      });
    });

    buttons.save.addEventListener('click', function () {
      if (!current || !dirty) return;
      var m = modelOf(current.model);
      var wrong = m.fields.filter(function (f) { return check(f); });
      if (wrong.length) {
        shell.say(t('author.content.fix', { field: wrong[0].label }));
        return;
      }
      shell.busy(t('author.saving'));
      var done = current.id
        ? api.saveItem({ id: current.id, values: current.values }).then(function () {
            return current.folder !== current.folderBefore ? api.moveItem({ id: current.id, folder: current.folder }) : null;
          }).then(function () { return current.id; })
        : api.createItem({ model: current.model, folder: current.folder, name: current.name, values: current.values }).then(function (made) { return made.id; });
      done.then(function (id) {
        setDirty(false);
        shell.say(t('author.saved'));
        return reload().then(function () { return open(id); });
      }, function (err) {
        if (err.details && err.details.field) shell.say(t('author.content.refused', { field: err.details.field }));
        else shell.failed(err);
      });
    });

    buttons.remove.addEventListener('click', function () {
      if (!current || !current.id) return;
      dialogs.confirm(t('author.content.removeTitle'), t('author.content.removeText', { name: current.slug }), t('author.content.remove')).then(function (yes) {
        if (!yes) return;
        shell.busy(t('author.saving'));
        api.deleteItem({ id: current.id }).then(function () {
          current = null;
          setDirty(false);
          return reload();
        }).catch(shell.failed);
      });
    });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

    return {
      render: function (next) {
        site = next;
        if (chosen && !modelOf(chosen)) chosen = null;
        if (current && current.id && !(site.items || []).some(function (i) { return i.id === current.id; })) { current = null; setDirty(false); }
        if (editing) return;
        drawList();
        if (!dirty) draw();
      },
      dirty: function () { return dirty || (editing && models.dirty()); },
    };
  }

  return { create: create };
})());
