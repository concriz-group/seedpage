// A level-at-a-time browser of the console, as the pages': in columns (each the children of what is open in the
// one before, the details of the selected one at the end) or as a list of the open level (the details beside it).
// A click on an item with items under it opens them; its box selects; a double click opens it. The crumbs go back up.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorBrowser = api;
})((function () {
  /**
   * create({ node, icons, box, crumbs, root, children, details, columns, titleLabel, empty, view, onSelect, onOpen })
   *   -> { render, here, setView, view, select, selected, reset }
   *   children(id) -> [{ id, title, meta, icon, thumb, more, className, cells }] under an item ('' the top);
   *   details(item) -> node shown beside the selected item; columns: [{ label, cell(item) }] of the list view
   */
  function create(opts) {
    var node = opts.node;
    var icons = opts.icons;
    var state = { path: [], selected: null, view: opts.view || 'columns' };
    var byId = {};

    var levelOf = function (id) {
      var list = opts.children(id) || [];
      list.forEach(function (item) { byId[item.id] = item; });
      return list;
    };
    var thumbOf = function (item) {
      return node('span', { className: 'column__thumb' }, [item.thumb ? node('img', { src: item.thumb, alt: '', loading: 'lazy' }) : icons.icon(item.icon || 'doc')]);
    };
    var pick = function (item) {
      state.selected = state.selected === item.id ? null : item.id;
      render();
      if (opts.onSelect) opts.onSelect(state.selected ? byId[state.selected] : null);
    };
    var enter = function (path) {
      state.path = path;
      state.selected = null;
      render();
      if (opts.onSelect) opts.onSelect(null);
    };
    var here = function () { return state.path.length ? state.path[state.path.length - 1] : ''; };
    var aside = function () {
      var item = state.selected && byId[state.selected];
      var shown = item && opts.details ? opts.details(item) : null;
      return shown ? node('aside', { className: 'column column--details' }, [shown]) : null;
    };

    function renderCrumbs() {
      var box = opts.crumbs;
      box.textContent = '';
      var root = node('button', { type: 'button', text: opts.root });
      root.addEventListener('click', function () { enter([]); });
      box.appendChild(root);
      state.path.forEach(function (id, i) {
        box.appendChild(icons.icon('chevronRight'));
        var b = node('button', { type: 'button', text: (byId[id] || {}).title || id });
        b.addEventListener('click', function () { enter(state.path.slice(0, i + 1)); });
        box.appendChild(b);
      });
    }

    function columnItem(item, depth) {
      var open = state.path[depth] === item.id;
      var b = node('button', { type: 'button', className: 'column__item' + (open ? ' is-open' : '') + (state.selected === item.id ? ' is-selected' : '') + (item.className ? ' ' + item.className : '') }, [
        node('span', { className: 'column__check', 'aria-hidden': 'true' }),
        thumbOf(item),
        node('span', { className: 'column__text' }, [node('span', { className: 'column__title', text: item.title }), node('span', { className: 'column__meta', text: item.meta || '' })]),
        node('span', { className: 'column__more' }, item.more ? [icons.icon('chevronRight')] : []),
      ]);
      b.addEventListener('click', function (e) {
        if (e.target.closest('.column__check')) return pick(item);
        if (item.more) state.path = state.path.slice(0, depth).concat([item.id]);
        else state.path = state.path.slice(0, depth);
        state.selected = item.id;
        render();
        if (opts.onSelect) opts.onSelect(item);
      });
      b.addEventListener('dblclick', function () { if (opts.onOpen) opts.onOpen(item); });
      return b;
    }

    function renderColumns() {
      var box = node('div', { className: 'columns' });
      [''].concat(state.path).forEach(function (id, depth) {
        var list = levelOf(id);
        if (!list.length && depth) return;
        box.appendChild(node('div', { className: 'column', role: 'listbox' }, list.length ? list.map(function (item) { return columnItem(item, depth); }) : [node('p', { className: 'column__empty muted', text: opts.empty || '' })]));
      });
      var side = aside();
      if (side) box.appendChild(side);
      return box;
    }

    function renderList() {
      var columns = opts.columns || [];
      var body = node('tbody');
      var list = levelOf(here());
      if (!list.length) body.appendChild(node('tr', {}, [node('td', { colSpan: columns.length + 2, className: 'muted', text: opts.empty || '' })]));
      list.forEach(function (item) {
        var title = node('span', { className: 'tree-title' }, [thumbOf(item), node('span', { text: item.title }), item.more ? node('span', { className: 'tree-title__more' }, [icons.icon('chevronRight')]) : null]);
        var row = node('tr', { tabindex: '0', className: (state.selected === item.id ? 'is-selected' : '') + (item.className ? ' ' + item.className : '') }, [
          node('td', { className: 'tree-table__check' }, [node('span', { className: 'column__check', 'aria-hidden': 'true' })]),
          node('td', {}, [title]),
        ].concat(columns.map(function (c) { return node('td', { className: 'muted', text: c.cell(item) || '' }); })));
        row.addEventListener('click', function (e) {
          if (e.target.closest('.tree-table__check') || !item.more) return pick(item);
          enter(state.path.concat([item.id]));
        });
        row.addEventListener('dblclick', function () { if (opts.onOpen) opts.onOpen(item); });
        row.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && opts.onOpen) opts.onOpen(item);
          if (e.key === 'ArrowRight' && item.more) enter(state.path.concat([item.id]));
          if (e.key === 'ArrowLeft' && state.path.length) enter(state.path.slice(0, -1));
        });
        body.appendChild(row);
      });
      var head = node('thead', {}, [node('tr', {}, [node('th', { className: 'tree-table__check' }), node('th', { text: opts.titleLabel || '' })].concat(columns.map(function (c) { return node('th', { text: c.label }); })))]);
      var side = aside();
      return node('div', { className: 'split' }, [node('div', { className: 'listview' }, [node('table', { className: 'tree-table' }, [head, body])]), side]);
    }

    function render() {
      var shown = state.view === 'list' ? renderList() : renderColumns();
      // the crumbs after the levels, whose titles they show
      renderCrumbs();
      opts.box.textContent = '';
      opts.box.appendChild(shown);
      if (state.view !== 'list') {
        var cols = opts.box.querySelector('.columns');
        cols.scrollLeft = cols.scrollWidth;
      }
    }

    return {
      render: render,
      /** here() -> the id of the open level ('' the top), where something new goes */
      here: here,
      view: function () { return state.view; },
      setView: function (view) { state.view = view; render(); },
      selected: function () { return state.selected ? byId[state.selected] || null : null; },
      /** select(id, path): an item selected, its level open (path: the ids above it) */
      select: function (id, path) { if (path) state.path = path; state.selected = id; render(); if (opts.onSelect) opts.onSelect(id ? byId[id] || null : null); },
      reset: function () { state.path = []; state.selected = null; render(); },
    };
  }

  return { create: create };
})());
