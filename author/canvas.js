// The page under edit: the marked render (data-seedpage-*) in an iframe of the same
// address, sized to the emulated device, with the author's boxes, toolbar, drop
// places and resize handles drawn over it.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorCanvas = api;
})((function () {
  var DRAG_TYPE = 'application/x-seedpage-component';

  function create(opts) {
    var frame = opts.frame;
    var overlay = opts.overlay;
    var stage = opts.stage;
    var toolbar = opts.toolbar;
    var model = opts.model;
    var t = opts.t;
    var state = { mode: 'edit', selected: null, breakpoint: 'base', breakpoints: [], layouts: {}, dragging: null };
    // a template is composed: its containers, fragments and locked components are what the author moves
    var template = Boolean(opts.template);
    var insideFragment = function (el) { return Boolean(el.parentElement && el.parentElement.closest('[data-seedpage-type="fragment"]')); };

    var fragmentAround = function (el) {
      var outer = el.parentElement && el.parentElement.closest('[data-seedpage-type="fragment"]');
      return outer ? info(outer) : null;
    };

    var doc = function () { return frame.contentDocument; };
    var all = function (selector) { var d = doc(); return d ? Array.prototype.slice.call(d.querySelectorAll(selector)) : []; };
    var info = function (el) {
      return {
        id: el.getAttribute('data-seedpage-id'),
        type: el.getAttribute('data-seedpage-type'),
        locked: template ? insideFragment(el) : el.getAttribute('data-seedpage-locked') === 'yes' || Boolean(el.closest('[data-seedpage-type="fragment"]') && el.getAttribute('data-seedpage-type') !== 'fragment'),
        container: el.getAttribute('data-seedpage-in'),
        editable: el.getAttribute('data-seedpage-editable') === 'yes',
        variants: (el.getAttribute('data-seedpage-variants') || '').split(',').filter(Boolean),
        // the fragment a component is part of, which is where it is changed
        fragment: el.getAttribute('data-seedpage-type') === 'fragment' ? null : fragmentAround(el),
      };
    };
    var droppable = function (el) {
      var i = info(el);
      if (template) return i.type === 'container' && !i.locked;
      return i.type === 'container' && !i.locked ? true : i.type === 'container' && i.editable;
    };
    var childColumns = function (containerEl) {
      var row = containerEl.querySelector(':scope > * > .row, :scope > * > .grid');
      return row ? Array.prototype.slice.call(row.children).filter(function (c) { return c.hasAttribute('data-seedpage-type'); }) : [];
    };
    // what a component draws: its own box and its parts' (a hero the theme stretches to the screen's
    // edges is wider than its column), up to the page's own width
    var DEPTH = 3;
    var rectOf = function (el) {
      var r = el.getBoundingClientRect();
      var box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      (function grow(parent, depth) {
        if (depth > DEPTH) return;
        Array.prototype.forEach.call(parent.children, function (child) {
          if (child.hasAttribute('data-seedpage-type')) return;
          var c = child.getBoundingClientRect();
          if (c.width && c.height) {
            box.left = Math.min(box.left, c.left);
            box.right = Math.max(box.right, c.right);
            box.top = Math.min(box.top, c.top);
            box.bottom = Math.max(box.bottom, c.bottom);
          }
          grow(child, depth + 1);
        });
      })(el, 1);
      var width = doc() ? doc().documentElement.clientWidth : box.right;
      box.left = Math.max(0, box.left);
      box.right = Math.min(width, box.right);
      return { left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top };
    };
    var place = function (node, r) {
      node.style.left = r.left + 'px';
      node.style.top = r.top + 'px';
      node.style.width = r.width + 'px';
      node.style.height = r.height + 'px';
    };
    var make = function (tag, cls, text) {
      var node = document.createElement(tag);
      node.className = cls;
      if (text) node.textContent = text;
      return node;
    };

    // the page as tall as its content: where its last part ends, not the document's scroll height,
    // which never falls below the frame's own height and so would only grow
    function fitFrame() {
      var d = doc();
      if (!d || !d.body) return;
      var scroll = d.defaultView ? d.defaultView.scrollY : 0;
      var end = 0;
      Array.prototype.forEach.call(d.body.children, function (child) {
        var r = child.getBoundingClientRect();
        if (r.height) end = Math.max(end, r.bottom + scroll + (parseFloat(d.defaultView.getComputedStyle(child).marginBottom) || 0));
      });
      if (!end) {
        frame.style.height = d.documentElement.scrollHeight + 'px';
        return;
      }
      var body = d.defaultView.getComputedStyle(d.body);
      frame.style.height = Math.ceil(end + (parseFloat(body.paddingBottom) || 0) + (parseFloat(body.marginBottom) || 0)) + 'px';
    }

    function addPlaceholders() {
      all('[data-seedpage-type="container"]').filter(droppable).forEach(function (el) {
        var row = el.querySelector(':scope > * > .row, :scope > * > .grid');
        if (!row || row.querySelector(':scope > .seedpage-drop')) return;
        var zone = doc().createElement('div');
        zone.className = 'seedpage-drop col-12 col-span-12';
        zone.setAttribute('data-seedpage-drop', info(el).id);
        zone.textContent = t('author.drop.here');
        row.appendChild(zone);
      });
    }

    function frameStyles() {
      var d = doc();
      if (!d || d.getElementById('seedpage-author-frame')) return;
      var link = d.createElement('link');
      link.id = 'seedpage-author-frame';
      link.rel = 'stylesheet';
      link.href = '/seedpage/frame.css';
      d.head.appendChild(link);
    }

    function draw() {
      overlay.textContent = '';
      toolbar.hidden = true;
      if (!doc()) return;
      fitFrame();
      if (state.mode === 'preview') return;
      if (template) rootBox();
      all('[data-seedpage-type]').forEach(function (el) {
        var i = info(el);
        var structure = i.type === 'container' || i.type === 'fragment';
        // a page draws its own containers (a band, a piece edge to edge), not its template's
        var own = !template && i.type === 'container' && !i.locked && Boolean(i.id);
        if (template ? i.locked || !i.id : structure && !own) return;
        var box = make('div', 'box ' + (structure ? 'box--structure box--' + i.type + (own ? ' box--own' : '') : 'box--component') + (!template && i.locked ? ' is-locked' : '') + (state.selected && state.selected.id === i.id && i.id ? ' is-selected' : ''));
        place(box, rectOf(el));
        box.appendChild(make('span', 'box__label', label(i)));
        // a container of a template: open to pages (unlocked) or the same on all of them (locked)
        if (template && i.type === 'container' && state.mode === 'edit') {
          var lock = make('button', 'lock' + (i.editable ? ' is-open' : ''));
          if (self.SeedPageAuthorIcons) lock.appendChild(self.SeedPageAuthorIcons.icon(i.editable ? 'lockOpen' : 'lockClosed'));
          lock.type = 'button';
          lock.title = i.editable ? t('author.template.unlocked') : t('author.template.locked');
          lock.setAttribute('aria-label', lock.title);
          lock.addEventListener('click', function (e) {
            e.stopPropagation();
            opts.onLock(i);
          });
          box.appendChild(lock);
        }
        if (state.mode === 'edit') {
          box.addEventListener('click', function (e) {
            e.stopPropagation();
            select(el);
          });
          // text is moved in Docs: its paragraphs cannot be carried over through the API as they are
          if ((template || !i.locked) && i.id && i.type !== 'text') {
            box.draggable = true;
            box.addEventListener('dragstart', function (e) {
              e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ move: i.id }));
              e.dataTransfer.effectAllowed = 'move';
              state.dragging = { move: i.id };
            });
          }
        }
        if (state.mode === 'layout' && (template || !i.locked) && i.id) layoutControls(box, el, i);
        overlay.appendChild(box);
      });
    }

    function label(i) {
      if (template && i.type === 'container') return t('author.template.container') + ' · ' + i.id;
      if (template && i.type === 'fragment') return t('author.template.fragment') + ' · ' + i.id;
      var name = t('component.' + i.type + '.name');
      var base = name === 'component.' + i.type + '.name' ? i.type : name;
      return i.locked ? base + ' · ' + t('author.locked') : base;
    }

    function select(el) {
      state.selected = info(el);
      draw();
      var r = rectOf(el);
      toolbar.textContent = '';
      var actions = opts.actionsFor(state.selected);
      toolbar.appendChild(make('span', 'toolbar__name', label(state.selected)));
      actions.forEach(function (a) {
        if (a.note) return toolbar.appendChild(make('span', 'toolbar__note', a.note));
        // an icon named on hover, as long as there is one; else the action's name
        var b = a.icon && self.SeedPageAuthorIcons ? make('button', 'icon-button' + (a.danger ? ' is-danger' : '')) : make('button', 'button' + (a.danger ? ' button--danger' : ' button--quiet'), a.label);
        if (a.icon && self.SeedPageAuthorIcons) {
          b.appendChild(self.SeedPageAuthorIcons.icon(a.icon));
          b.title = a.label;
          b.setAttribute('aria-label', a.label);
        }
        b.type = 'button';
        b.addEventListener('click', function () { opts.onAction(a.action, state.selected); });
        toolbar.appendChild(b);
      });
      toolbar.hidden = false;
      toolbar.style.left = Math.max(0, stage.offsetLeft + r.left) + 'px';
      toolbar.style.top = Math.max(0, stage.offsetTop + r.top - toolbar.offsetHeight - 6) + 'px';
    }

    function layoutControls(box, el, i) {
      var row = el.parentElement;
      var handle = make('div', 'handle');
      var r = rectOf(el);
      place(handle, { left: r.width - 6, top: r.height / 2 - 18, width: 10, height: 36 });
      handle.title = t('author.layout.resize');
      var shiftText = function (n) { return n ? ' · +' + n : ''; };
      var badge = make('span', 'span-badge', model.spanAt(state.layouts[i.id], state.breakpoint, state.breakpoints) + '/12' + shiftText(model.offsetAt(state.layouts[i.id], state.breakpoint, state.breakpoints)));
      badge.style.right = '4px';
      badge.style.top = '4px';
      var layout = state.layouts[i.id] || { spans: {}, hidden: [] };
      var hidden = (layout.hidden || []).indexOf(state.breakpoint) >= 0;
      if (hidden) box.classList.add('is-hidden');
      var toggle = make('button', 'hide-toggle', hidden ? t('author.layout.show') : t('author.layout.hide'));
      toggle.type = 'button';
      toggle.style.left = '4px';
      toggle.style.top = '4px';
      toggle.addEventListener('click', function (e) {
        e.stopPropagation();
        opts.onLayout(i, model.toggledHidden(layout, state.breakpoint));
      });
      handle.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        var rowRect = rectOf(row.closest('.row, .grid') || row);
        var grid = make('div', 'grid-columns');
        for (var c = 0; c < model.COLUMNS; c += 1) grid.appendChild(document.createElement('span'));
        place(grid, rowRect);
        overlay.appendChild(grid);
        var span = model.spanAt(layout, state.breakpoint, state.breakpoints);
        var move = function (ev) {
          var width = ev.clientX - stage.getBoundingClientRect().left - r.left;
          span = model.spanFor(width, rowRect.width);
          badge.textContent = span + '/12';
          box.style.width = (rowRect.width / model.COLUMNS) * span + 'px';
        };
        var up = function () {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', up);
          grid.remove();
          opts.onLayout(i, model.withSpan(layout, state.breakpoint, span));
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
      });
      // the left edge moves the component along the row: empty columns before it
      var shift = make('div', 'handle handle--offset');
      place(shift, { left: -4, top: r.height / 2 - 18, width: 10, height: 36 });
      shift.title = t('author.layout.offset');
      shift.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        shift.setPointerCapture(e.pointerId);
        var rowRect = rectOf(row.closest('.row, .grid') || row);
        var grid = make('div', 'grid-columns');
        for (var c = 0; c < model.COLUMNS; c += 1) grid.appendChild(document.createElement('span'));
        place(grid, rowRect);
        overlay.appendChild(grid);
        var span = model.spanAt(layout, state.breakpoint, state.breakpoints);
        var column = rowRect.width / model.COLUMNS;
        var offset = model.offsetAt(layout, state.breakpoint, state.breakpoints);
        var move = function (ev) {
          var x = ev.clientX - stage.getBoundingClientRect().left - rowRect.left;
          offset = Math.max(0, Math.min(Math.round(x / column), model.COLUMNS - span));
          badge.textContent = span + '/12' + shiftText(offset);
          box.style.left = rowRect.left + column * offset + 'px';
        };
        var up = function () {
          shift.removeEventListener('pointermove', move);
          shift.removeEventListener('pointerup', up);
          grid.remove();
          opts.onLayout(i, model.withOffset(layout, state.breakpoint, offset, state.breakpoints));
        };
        shift.addEventListener('pointermove', move);
        shift.addEventListener('pointerup', up);
      });
      box.appendChild(handle);
      box.appendChild(shift);
      box.appendChild(badge);
      box.appendChild(toggle);
      // a container's or fragment's width, on every screen: the reading width, a band, edge to edge (feature 036)
      if (i.type === 'container' || i.type === 'fragment') {
        var width = make('select', 'width-choice');
        width.setAttribute('aria-label', t('author.layout.width'));
        ['', 'content', 'band', 'full'].forEach(function (w) {
          var option = make('option', '', t('author.layout.width.' + (w || 'auto')));
          option.value = w;
          width.appendChild(option);
        });
        width.value = layout.width || '';
        width.style.right = '4px';
        width.style.top = '28px';
        ['click', 'pointerdown', 'mousedown'].forEach(function (ev) { width.addEventListener(ev, function (e) { e.stopPropagation(); }); });
        width.addEventListener('change', function () { opts.onLayout(i, Object.assign({}, layout, { width: width.value })); });
        box.appendChild(width);
      }
    }

    // a template's root container: the whole page, always there; it cannot be removed or moved
    function rootBox() {
      var page = doc().querySelector('[data-seedpage-root]');
      if (!page) return;
      var box = make('div', 'box box--root');
      place(box, rectOf(page));
      box.appendChild(make('span', 'box__label box__label--root', t('author.template.root')));
      overlay.appendChild(box);
    }

    // a component dragged from the panel (or a box) over the page: where it would go.
    // Events over the author's boxes come from this page, so their position is made the frame's.
    function target(e) {
      var d = doc();
      var from = e.view === frame.contentWindow ? { left: 0, top: 0 } : overlay.getBoundingClientRect();
      var x = e.clientX - from.left;
      var y = e.clientY - from.top;
      var el = d.elementFromPoint(x, y);
      var container = el && el.closest('[data-seedpage-type="container"]');
      while (container && !droppable(container)) container = container.parentElement && container.parentElement.closest('[data-seedpage-type="container"]');
      // in a template, the page itself takes pieces too
      if (!container && template) {
        var root = d.querySelector('.page-root > .row, .page-root > .grid');
        if (!root) return null;
        var top = Array.prototype.slice.call(root.children).filter(function (c) { return c.hasAttribute('data-seedpage-type'); });
        return { container: null, index: model.dropIndex(y, top.map(rectOf)), children: top, el: root };
      }
      if (!container) return null;
      var children = childColumns(container);
      var index = model.dropIndex(y, children.map(rectOf));
      return { container: info(container).id, index: index, children: children, el: container };
    }

    function showLine(where) {
      var old = overlay.querySelector('.dropline');
      if (old) old.remove();
      if (!where) return;
      var ref = where.children[where.index] || where.children[where.children.length - 1];
      var box = rectOf(where.el);
      var line = make('div', 'dropline');
      var y = ref ? (where.children[where.index] ? rectOf(ref).top : rectOf(ref).top + rectOf(ref).height) : box.top + 4;
      place(line, { left: box.left, top: y - 1, width: box.width, height: 3 });
      overlay.appendChild(line);
    }

    function over(e) {
      if (state.mode !== 'edit') return;
      var where = target(e);
      if (!where) return showLine(null);
      e.preventDefault();
      showLine(where);
    }

    function dropped(e) {
      var where = target(e);
      showLine(null);
      if (!where) return;
      e.preventDefault();
      var raw = e.dataTransfer.getData(DRAG_TYPE) || (state.dragging && JSON.stringify(state.dragging));
      state.dragging = null;
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data.move) opts.onMove({ id: data.move, container: where.container, index: where.index });
      else if (data.asset && opts.onAsset) opts.onAsset({ asset: data.asset, container: where.container, index: where.index });
      else opts.onDrop({ type: data.type, container: where.container, index: where.index });
    }

    overlay.addEventListener('dragover', over);
    overlay.addEventListener('drop', dropped);

    function listenForDrops() {
      var d = doc();
      d.addEventListener('dragover', over);
      d.addEventListener('dragleave', function (e) {
        if (!e.relatedTarget) showLine(null);
      });
      d.addEventListener('drop', dropped);
      new frame.contentWindow.ResizeObserver(function () { draw(); }).observe(d.body);
    }

    // a link does nothing while editing; in Preview, one to the site opens that page's editor
    // (the frame shows only renders) and one elsewhere a new tab
    function followLinks() {
      doc().addEventListener('click', function (e) {
        if (state.mode !== 'preview') return e.preventDefault();
        var a = e.target.closest && e.target.closest('a[href]');
        if (!a || a.target === '_blank') return;
        e.preventDefault();
        var url = new URL(a.href, frame.contentWindow.location.href);
        if (url.origin !== location.origin) return window.open(url.href, '_blank', 'noopener');
        if (opts.onNavigate) opts.onNavigate(url.pathname);
      }, true);
    }

    frame.addEventListener('load', function () {
      followLinks();
      if (state.mode !== 'preview') {
        frameStyles();
        addPlaceholders();
        listenForDrops();
      }
      draw();
      if (opts.onLoad) opts.onLoad();
    });
    window.addEventListener('resize', draw);
    overlay.addEventListener('click', function () {
      state.selected = null;
      draw();
    });

    return {
      DRAG_TYPE: DRAG_TYPE,
      load: function (url) {
        state.selected = null;
        frame.src = url;
      },
      setMode: function (mode) {
        state.mode = mode;
        state.selected = null;
        overlay.classList.toggle('is-active', mode !== 'preview');
        draw();
      },
      setDevice: function (width, bp, breakpoints) {
        state.breakpoint = bp;
        state.breakpoints = breakpoints;
        stage.style.width = width ? width + 'px' : '100%';
        setTimeout(draw, 250);
      },
      setLayouts: function (layouts) {
        state.layouts = layouts || {};
        draw();
      },
      // what is dragged from the side panel: a component's type, or { asset } for a file of the site
      dragStart: function (what) {
        state.dragging = typeof what === 'string' ? { type: what } : what;
      },
      /** Selects the component with this id (from the content tree), scrolled into view. */
      selectId: function (id) {
        var d = frame.contentDocument;
        var el = d && d.querySelector('[data-seedpage-id="' + String(id).replace(/["\\]/g, '') + '"]');
        if (!el || state.mode === 'preview') return false;
        el.scrollIntoView({ block: 'center' });
        setTimeout(function () { select(el); }, 50);
        return true;
      },
      redraw: draw,
    };
  }

  return { create: create };
})());
