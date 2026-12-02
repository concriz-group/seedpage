// The site's collections in the console (content/data: a menu, products, classes): each one a
// table to change in place, its rows added, moved and removed, a column of images chosen from
// the site's images, and saved whole into its own file (collections.js on the service).
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorData = api;
})((function () {
  // a column with a value this long, or of several lines, is written in boxes that grow
  var LONG = 60;

  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var icons = opts.icons;
    var api = opts.api;
    var model = opts.model;
    var shell = opts.shell;
    var dialogs = opts.dialogs;
    var list = opts.list;
    var editor = opts.editor;
    var save = opts.save;
    var site = null;
    var current = null;
    var dirty = false;

    var setDirty = function (yes) {
      dirty = yes;
      save.disabled = !yes;
    };
    var iconButton = function (name, label, onClick) {
      var b = node('button', { type: 'button', className: 'icon-button', 'aria-label': label, title: label }, [icons.icon(name)]);
      b.addEventListener('click', onClick);
      return b;
    };
    var images = function () { return (site.assets || []).filter(function (a) { return a.image; }).map(function (a) { return a.name; }); };

    function cellInput(row, col, label) {
      var value = current.rows[row][col] || '';
      var set = function (v) { current.rows[row][col] = v; setDirty(true); };
      if (current.imageColumns[col]) {
        var names = images();
        var select = node('select', { 'aria-label': label });
        select.appendChild(node('option', { value: '', text: t('author.data.noImage') }));
        if (value && names.indexOf(value) < 0) select.appendChild(node('option', { value: value, text: value }));
        names.forEach(function (n) { select.appendChild(node('option', { value: n, text: n })); });
        select.value = value;
        select.addEventListener('change', function () { set(select.value); });
        return select;
      }
      var input = current.longColumns[col] ? node('textarea', { rows: '2', 'aria-label': label }) : node('input', { type: 'text', 'aria-label': label });
      input.value = value;
      input.addEventListener('input', function () { set(input.value); });
      return input;
    }

    function draw() {
      editor.textContent = '';
      if (!current) {
        editor.appendChild(node('p', { className: 'listview__hint', text: t(site && site.collections && site.collections.length ? 'author.data.pick' : 'author.data.none') }));
        return;
      }
      var labels = current.labels;
      var head = node('tr', {}, labels.map(function (l) { return node('th', { scope: 'col', text: l }); }).concat([node('th', { scope: 'col', className: 'data__tools', text: '' })]));
      var body = node('tbody', {});
      current.rows.forEach(function (row, r) {
        var cells = labels.map(function (label, c) { return node('td', { className: current.longColumns[c] ? 'is-long' : '' }, [cellInput(r, c, label + ' ' + (r + 1))]); });
        var tools = node('td', { className: 'data__tools' }, [
          iconButton('chevronUp', t('author.data.up'), function () { current.rows = model.moveRow(current.rows, r, -1); setDirty(true); draw(); }),
          iconButton('chevronDown', t('author.data.down'), function () { current.rows = model.moveRow(current.rows, r, 1); setDirty(true); draw(); }),
          iconButton('trash', t('author.data.remove'), function () { current.rows.splice(r, 1); setDirty(true); draw(); }),
        ]);
        body.appendChild(node('tr', {}, cells.concat([tools])));
      });
      var name = model.collectionName(current.key);
      var add = node('button', { type: 'button', className: 'button button--quiet', text: t('author.data.add') });
      add.addEventListener('click', function () {
        current.rows.push(labels.map(function () { return ''; }));
        setDirty(true);
        draw();
        var inputs = editor.querySelectorAll('tbody tr:last-child input, tbody tr:last-child textarea');
        if (inputs[0]) inputs[0].focus();
      });
      editor.appendChild(node('div', { className: 'data__head' }, [
        node('h2', { className: 'data__title', text: name.name }),
        name.folder ? node('span', { className: 'data__folder', text: name.folder }) : null,
        node('span', { className: 'data__count', text: t('author.data.count', { count: current.rows.length }) }),
      ]));
      editor.appendChild(node('div', { className: 'data__scroll' }, [node('table', { className: 'data__table' }, [node('thead', {}, [head]), body])]));
      editor.appendChild(node('div', { className: 'data__actions' }, [add, shell.advanced() ? makeType() : null, removeButton()]));
    }

    // the collection to the trash, in every language, after asking; pages still showing it warn at the build
    function removeButton() {
      var b = node('button', { type: 'button', className: 'button button--quiet', text: t('author.data.delete') });
      b.addEventListener('click', function () {
        var key = current.key;
        dialogs.confirm(t('author.data.delete'), t('author.data.deleteConfirm', { name: model.collectionName(key).name }), t('author.console.delete')).then(function (yes) {
          if (!yes) return;
          shell.busy(t('author.saving'));
          return api.deleteCollection(key).then(function () {
            current = null;
            setDirty(false);
            location.hash = '#data';
            if (opts.reload) opts.reload();
          }, shell.failed);
        });
      });
      return b;
    }

    // whoever builds the site may turn a collection into a content type: a field per column, an item per row
    function makeType() {
      var b = node('button', { type: 'button', className: 'button button--quiet', text: t('author.data.makeType') });
      b.addEventListener('click', function () {
        if (dirty) return shell.say(t('author.data.saveFirst'));
        var main = (site.languages || [])[0];
        // its name: the collection's, unless a component has it (products: product)
        var suggested = model.fieldName(model.collectionName(current.key).name).replace(/_/g, '-');
        var components = (site.components || []).map(function (c) { return c.name; });
        if (components.indexOf(suggested) >= 0) suggested = components.indexOf(suggested.replace(/s$/, '')) < 0 ? suggested.replace(/s$/, '') : suggested + '-item';
        var name = node('input', { type: 'text', required: true, pattern: '[a-z][a-z0-9-]*', value: suggested });
        var label = node('input', { type: 'text', value: model.collectionName(current.key).name });
        // its own template, showing its fields, unless another is chosen
        var template = node('select', {}, [node('option', { value: '', text: t('author.model.ownTemplate') })].concat((site.templates || []).map(function (tpl) { return node('option', { value: tpl.name, text: tpl.label }); })));
        var parent = node('select', {}, [node('option', { value: '', text: t('author.data.noPages') })].concat((site.pages || []).filter(function (p) { return !main || p.language === main.tag; }).map(function (p) {
          return node('option', { value: String(p.local || p.address).replace(/^\/+|\/+$/g, ''), text: (p.title || p.name) + ' (' + p.address + ')' });
        })));
        dialogs.open(t('author.data.makeTypeTitle'), [{ label: '', content: [
          node('p', { className: 'field__hint', text: t('author.data.makeTypeHint') }),
          dialogs.field(t('author.model.name'), name, t('author.model.nameHint')),
          dialogs.field(t('author.model.label'), label),
          dialogs.field(t('author.model.template'), template),
          dialogs.field(t('author.model.parent'), parent),
        ] }], function () { return { key: current.key, name: name.value.trim(), label: label.value.trim(), template: template.value, parent: parent.value }; }, { small: true }).then(function (wanted) {
          if (!wanted) return;
          shell.busy(t('author.saving'));
          return api.modelFromCollection(wanted).then(function (made) {
            shell.say(t(made.languages > 1 ? 'author.data.madeTypeLanguages' : 'author.data.madeType', { name: made.name, count: made.items, languages: made.languages }));
            if (opts.reload) opts.reload();
          }, function (err) {
            // refused as the type editor refuses it: said in its words
            var key = 'author.model.error.' + err.code;
            if (t(key) !== key) shell.say(t(key, err.details || {}), true);
            else shell.failed(err);
          });
        });
      });
      return b;
    }

    function drawList() {
      list.textContent = '';
      (site.collections || []).forEach(function (c) {
        var name = model.collectionName(c.key);
        var item = node('button', { type: 'button', className: 'data__item' + (current && current.key === c.key ? ' is-current' : '') }, [node('span', { text: name.name }), name.folder ? node('span', { className: 'data__folder', text: name.folder }) : null]);
        item.addEventListener('click', function () { open(c.key); });
        list.appendChild(item);
      });
    }

    // leaving a table with changes not saved asks first
    function leave() {
      if (!dirty) return Promise.resolve(true);
      return dialogs.confirm(t('author.data.unsavedTitle'), t('author.data.unsaved'), t('author.data.discard'));
    }

    function open(key) {
      return leave().then(function (yes) {
        if (!yes) return;
        shell.busy(t('author.loading.data'));
        return api.collection(key).then(function (table) {
          current = { key: key, labels: table.labels, rows: table.rows.map(function (r) { return r.slice(); }) };
          var values = function (c) { return table.rows.map(function (r) { return r[c] || ''; }); };
          current.imageColumns = table.labels.map(function (label, c) { return model.isImageColumn(label, values(c)); });
          // a column with long values is written in boxes that grow, on every row
          current.longColumns = table.labels.map(function (label, c) { return values(c).some(function (v) { return v.length > LONG || v.indexOf('\n') >= 0; }); });
          setDirty(false);
          drawList();
          draw();
          shell.idle();
        }, shell.failed);
      });
    }

    // a new collection: its name and columns, its rows written here after
    function newCollection() {
      var name = node('input', { type: 'text', required: true });
      var columns = node('textarea', { rows: '4', required: true, placeholder: t('author.data.columnsExample') });
      dialogs.open(t('author.data.new'), [{ label: '', content: [
        node('p', { className: 'field__hint', text: t('author.data.newHint') }),
        dialogs.field(t('author.data.name'), name),
        dialogs.field(t('author.data.columns'), columns, t('author.data.columnsHint')),
      ] }], function () {
        return { name: name.value.trim(), columns: columns.value.split('\n').map(function (c) { return c.trim(); }).filter(Boolean) };
      }, { small: true }).then(function (wanted) {
        if (!wanted || !wanted.name) return;
        return leave().then(function (yes) {
          if (!yes) return;
          shell.busy(t('author.saving'));
          return api.createCollection(wanted).then(function (made) {
            setDirty(false);
            shell.say(t('author.data.created'));
            // opened once the site has it (render reads the address)
            location.hash = '#data/' + made.key;
            if (opts.reload) opts.reload();
          }, function (err) {
            var key = 'author.data.error.' + err.code;
            if (t(key) !== key) shell.say(t(key), true);
            else shell.failed(err);
          });
        });
      });
    }
    if (opts.create) opts.create.addEventListener('click', newCollection);

    save.addEventListener('click', function () {
      if (!current || !dirty) return;
      shell.busy(t('author.saving'));
      api.saveCollection({ key: current.key, labels: current.labels, rows: current.rows }).then(function () {
        setDirty(false);
        shell.say(t('author.saved'));
      }, shell.failed);
    });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

    return {
      render: function (next) {
        site = next;
        // a collection gone from the site (moved, removed in Drive) is left
        if (current && !(site.collections || []).some(function (c) { return c.key === current.key; })) { current = null; setDirty(false); }
        drawList();
        if (!dirty) draw();
        // opened from a component that shows a collection (#data/en/menu)
        var asked = /^#data\/(.+)$/.exec(location.hash);
        var wanted = asked ? asked[1].split('/').map(decodeURIComponent).join('/') : null;
        if (wanted && (!current || current.key !== wanted) && (site.collections || []).some(function (c) { return c.key === wanted; })) open(wanted);
      },
      dirty: function () { return dirty; },
    };
  }

  return { create: create };
})());
