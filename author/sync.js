// A Git site's sync with GitHub (site-sync.js, sync-routes.js): a button in the top bar that
// says whether everything was sent, and a panel to send now and to settle what two people
// changed in one component: both versions field by field, and the one to keep.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorSync = api;
})((function () {
  var EVERY_MS = 10000;

  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var icons = opts.icons;
    var api = opts.api;
    var model = opts.model;
    var onChanged = opts.onChanged || function () {};
    var state = null;
    var working = false;

    var anchor = node('span', { className: 'anchor sync' });
    var label = node('span', {});
    var open = node('button', { type: 'button', className: 'button button--quiet sync__button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, [icons.icon('sync'), label]);
    var panel = node('div', { className: 'sync__panel', role: 'dialog', 'aria-label': t('author.sync.title') });
    panel.hidden = true;
    anchor.hidden = true;
    anchor.appendChild(open);
    anchor.appendChild(panel);
    opts.slot.insertBefore(anchor, opts.slot.firstChild);

    var button = function (text, className, onClick) {
      var b = node('button', { type: 'button', className: className, text: text });
      b.addEventListener('click', onClick);
      return b;
    };
    var setOpen = function (yes) {
      panel.hidden = !yes;
      open.setAttribute('aria-expanded', String(yes));
      if (yes) render();
    };

    function showState(next) {
      state = next;
      var view = model.syncView(state);
      anchor.hidden = !view;
      if (!view) return;
      label.textContent = t(view.key, view.params);
      open.setAttribute('data-tone', view.tone);
    }

    function conflictView(conflict) {
      var fields = model.conflictFields(conflict);
      var side = function (text) { return node('td', { className: text === null ? 'sync__removed' : '', text: text === null ? t('author.sync.removed') : text }); };
      var table = node('table', { className: 'sync__fields' }, [
        node('thead', {}, [node('tr', {}, [node('th', {}), node('th', { text: t('author.sync.ours') }), node('th', { text: t('author.sync.theirs') })])]),
        node('tbody', {}, fields.map(function (f) { return node('tr', {}, [node('th', { text: t(f.key, f.params) }), side(f.ours), side(f.theirs)]); })),
      ]);
      var keep = function (which) {
        return function () {
          working = true;
          api.syncResolve(conflict, which).then(function (out) { working = false; showState(out.state); onChanged(); render(); }, failed);
        };
      };
      return node('li', { className: 'sync__conflict' }, [
        node('p', { className: 'sync__file', text: conflict.file }),
        table,
        node('div', { className: 'sync__actions' }, [button(t('author.sync.keepOurs'), 'button button--quiet', keep('ours')), button(t('author.sync.keepTheirs'), 'button button--quiet', keep('theirs'))]),
      ]);
    }

    function failed(err) {
      working = false;
      panel.appendChild(node('p', { className: 'sync__error', role: 'alert', text: t('author.sync.failed') }));
      return err;
    }

    function render() {
      var view = model.syncView(state);
      panel.textContent = '';
      panel.appendChild(node('h2', { className: 'sync__title', text: t('author.sync.title') }));
      if (view) panel.appendChild(node('p', { text: t(view.key + 'Long', view.params) }));
      if (state && state.at) panel.appendChild(node('p', { className: 'sync__note', text: t('author.sync.last', { time: new Date(state.at).toLocaleTimeString() }) }));
      panel.appendChild(node('div', { className: 'sync__actions' }, [button(t('author.sync.now'), 'button', syncNow)]));
      if (!state || !state.conflicts) return;
      var list = node('ul', { className: 'sync__conflicts' });
      panel.appendChild(node('p', { className: 'sync__note', text: t('author.sync.conflictsHint') }));
      panel.appendChild(list);
      api.syncConflicts().then(function (out) { out.conflicts.forEach(function (c) { list.appendChild(conflictView(c)); }); });
    }

    function syncNow() {
      if (working) return;
      working = true;
      label.textContent = t('author.sync.sending');
      api.syncNow().then(function (out) { working = false; showState(out.state); onChanged(); if (!panel.hidden) render(); }, failed);
    }

    open.addEventListener('click', function () { setOpen(panel.hidden); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

    function load() {
      if (working) return Promise.resolve();
      return api.syncState().then(function (out) { showState(out.state); }).catch(function () { anchor.hidden = true; });
    }
    load();
    setInterval(load, EVERY_MS);
    return { load: load };
  }

  return { create: create };
})());
