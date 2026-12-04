// The author interface's dialogs: a component's fields and variations, a page's
// properties, a new page. Each opens the shared <dialog> and resolves with what
// the author chose, or null when they cancel.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorDialogs = api;
})((function () {
  function create(opts) {
    var t = opts.t;
    var model = opts.model;
    // where a person opens a file of the site itself, when its store has such a place (null: no button)
    var openUrl = opts.openUrl || function () { return null; };
    var el = {
      dialog: document.getElementById('dialog'),
      form: document.getElementById('dialog-form'),
      title: document.getElementById('dialog-title'),
      tabs: document.getElementById('dialog-tabs'),
      body: document.getElementById('dialog-body'),
      close: document.getElementById('dialog-close'),
      cancel: document.getElementById('dialog-cancel'),
    };
    var node = function (tag, attrs, children) {
      var n = document.createElement(tag);
      Object.keys(attrs || {}).forEach(function (k) {
        if (k === 'text') n.textContent = attrs[k];
        else if (k === 'className') n.className = attrs[k];
        else if (k in n && typeof attrs[k] !== 'string') n[k] = attrs[k];
        else n.setAttribute(k, attrs[k]);
      });
      (children || []).forEach(function (c) { if (c) n.appendChild(c); });
      return n;
    };
    var uid = 0;
    var field = function (label, input, hint) {
      uid += 1;
      input.id = input.id || 'f' + uid;
      return node('div', { className: 'field' }, [node('label', { className: 'field__label', for: input.id, text: label }), input, hint ? node('span', { className: 'field__hint', text: hint }) : null]);
    };
    // the heading levels a text inside a component offers (the page's title is the text between components')
    var TEXT_LEVELS = [2, 3, 4];
    // a link to a page of the site, chosen in its window
    var pageLink = {
      // read when shown: the language's texts may load after the dialogs are made
      get label() { return t('author.choose.pageButton'); },
      pick: function (link) {
        return choosePage(t('author.choose.page'), /^\//.test(link.href) ? link.href : null).then(function (p) { return p ? { text: p.title, href: p.address } : null; });
      },
    };
    var checkbox = function (label, checked) {
      var input = node('input', { type: 'checkbox' });
      input.checked = Boolean(checked);
      uid += 1;
      input.id = 'f' + uid;
      return { input: input, el: node('div', { className: 'field field--inline' }, [input, node('label', { for: input.id, text: label })]) };
    };

    // opens the dialog with its sections (one per tab) and resolves with collect() on Done
    // a short dialog (a question, a name) takes the height of what it asks
    // what a dialog's collect() gives back to stay open: a field to fix, shown where it is
    var KEEP_OPEN = {};

    /** required(editor): a field's label says it must be filled */
    function markRequired(editor) {
      var label = editor.el.querySelector('.field__label');
      if (label) label.appendChild(node('span', { className: 'field__required', text: t('author.component.required') }));
    }

    /**
     * refuseEmpty(editors) -> true when some must be filled: each gets its message, its tab is shown
     * and the first is focused; earlier messages go first
     */
    function refuseEmpty(editors) {
      Array.prototype.forEach.call(el.body.querySelectorAll('.field__error--required'), function (e) { e.remove(); });
      editors.forEach(function (editor) {
        editor.el.appendChild(node('span', { className: 'field__error field__error--required', role: 'alert', text: t('author.content.error.required') }));
      });
      if (!editors.length) return false;
      var first = editors[0].el;
      var panel = first.closest('.dialog__panel');
      var at = Array.prototype.indexOf.call(el.body.children, panel);
      if (panel && panel.hidden && el.tabs.children[at]) el.tabs.children[at].click();
      var focus = first.querySelector('input, textarea, select, [contenteditable], button');
      if (focus) focus.focus();
      return true;
    }

    function open(title, sections, collect, options) {
      el.dialog.classList.toggle('dialog--small', Boolean(options && options.small));
      el.title.textContent = title;
      el.tabs.textContent = '';
      el.body.textContent = '';
      sections.forEach(function (section, i) {
        var panel = node('div', { className: 'dialog__panel' }, section.content);
        panel.hidden = i > 0;
        el.body.appendChild(panel);
        if (sections.length > 1) {
          var tab = node('button', { type: 'button', className: 'tab', role: 'tab', text: section.label });
          tab.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
          tab.addEventListener('click', function () {
            Array.prototype.forEach.call(el.tabs.children, function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
            Array.prototype.forEach.call(el.body.children, function (p, k) { p.hidden = k !== i; });
          });
          el.tabs.appendChild(tab);
        }
      });
      return new Promise(function (resolve) {
        var done = function (value) {
          el.form.onsubmit = null;
          el.close.onclick = null;
          el.cancel.onclick = null;
          el.dialog.onclose = null;
          if (el.dialog.open) el.dialog.close();
          resolve(value);
        };
        el.form.onsubmit = function (e) {
          e.preventDefault();
          var value = collect();
          // a form with something to fix stays open (collect said where)
          if (value !== KEEP_OPEN) done(value);
        };
        el.close.onclick = function () { done(null); };
        el.cancel.onclick = function () { done(null); };
        el.dialog.onclose = function () { done(null); };
        el.dialog.showModal();
        var first = el.body.querySelector('input, textarea, select');
        if (first) first.focus();
      });
    }

    var assetSrc = function (id) { return '/seedpage/api/asset?id=' + id; };

    // the image a field holds now and where it comes from (an asset, a web address, the Doc itself),
    // with the ways to set it when empty or to replace it
    function imageEditor(value, label) {
      var current = value;
      var preview = node('div', { className: 'image-field__preview' });
      var origin = node('span', { className: 'image-field__origin' });
      var caption = node('span', { className: 'image-field__name' });
      var open = node('a', { className: 'button button--quiet', target: '_blank', rel: 'noopener', text: t('author.image.open') });
      var remove = node('button', { type: 'button', className: 'button button--quiet', text: t('author.image.remove') });
      var choose = node('button', { type: 'button', className: 'button button--quiet' });
      var web = node('button', { type: 'button', className: 'button button--quiet', text: t('author.image.useAddress') });
      var address = node('input', { type: 'url', placeholder: 'https://' });
      var apply = node('button', { type: 'button', className: 'button', text: t('author.image.apply') });
      var back = node('button', { type: 'button', className: 'button button--quiet', text: t('author.dialog.cancel') });
      var addressField = field(t('author.image.address'), address);
      // the description screen readers say and search engines read: the image's alt
      var alt = node('input', { type: 'text', id: 'image-alt-' + Math.random().toString(36).slice(2) });
      var altField = field(t('author.image.alt'), alt, ' ');
      var altHint = altField.querySelector('.field__hint');
      var typed = null;
      var addressRow = node('div', { className: 'image-field__address' }, [addressField, node('div', { className: 'image-field__actions' }, [apply, back])]);
      var actions = node('div', { className: 'image-field__actions' }, [choose, web, open, remove]);
      var assetOf = function (id) { return (opts.assets ? opts.assets() : []).filter(function (a) { return a.fileId === id; })[0] || null; };
      var editing = false;
      var drawn = function () {
        var source = model.imageSource(current);
        preview.textContent = '';
        var src = source.kind === 'asset' ? assetSrc(source.id) : source.kind === 'external' ? source.href : source.kind === 'doc' ? '/seedpage/api/image?url=' + encodeURIComponent(source.src) : null;
        if (src) preview.appendChild(node('img', { src: src, alt: '' }));
        else preview.appendChild(node('span', { className: 'image-field__empty', text: t('author.component.noImage') }));
        var asset = source.kind === 'asset' ? assetOf(source.id) : null;
        origin.textContent = t('author.image.from.' + source.kind);
        caption.textContent = source.kind === 'asset' ? (asset ? asset.path : source.name) : source.kind === 'external' ? source.href : '';
        caption.hidden = !caption.textContent;
        choose.textContent = t(source.kind === 'none' ? 'author.assets.choose' : 'author.image.replace');
        open.hidden = !src;
        if (src) open.href = source.kind === 'asset' ? openUrl('asset', source.id) || src : src;
        remove.hidden = source.kind === 'none';
        actions.hidden = editing;
        addressRow.hidden = !editing;
        var described = model.imageAlt(current);
        altField.hidden = source.kind === 'none';
        alt.disabled = !described.editable;
        alt.value = typed !== null && described.editable ? typed : described.text;
        altHint.textContent = t(described.editable ? 'author.image.altHint' : 'author.image.altInDocs');
      };
      alt.addEventListener('input', function () { typed = alt.value; });
      choose.addEventListener('click', function () {
        var source = model.imageSource(current);
        var asset = source.kind === 'asset' ? assetOf(source.id) : null;
        pickAsset(asset ? asset.path.split('/').slice(0, -1).join('/') : '').then(function (picked) {
          if (!picked) return;
          current = model.assetValue(picked);
          drawn();
        });
      });
      web.addEventListener('click', function () {
        var source = model.imageSource(current);
        address.value = source.kind === 'external' ? source.href : '';
        editing = true;
        drawn();
        address.focus();
      });
      var useAddress = function () {
        var href = address.value.trim();
        if (!/^https:\/\/\S+$/.test(href)) { address.setCustomValidity(t('author.image.addressInvalid')); address.reportValidity(); return; }
        address.setCustomValidity('');
        current = { kind: 'link', text: '', href: href };
        editing = false;
        drawn();
      };
      apply.addEventListener('click', useAddress);
      address.addEventListener('input', function () { address.setCustomValidity(''); });
      address.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); useAddress(); } });
      back.addEventListener('click', function () { editing = false; drawn(); });
      remove.addEventListener('click', function () {
        current = model.emptyValue();
        typed = null;
        drawn();
      });
      drawn();
      var box = node('div', { className: 'image-field' }, [preview, node('div', { className: 'image-field__side' }, [origin, caption, actions, addressRow])]);
      var read = function () { return typed === null ? current : model.withImageAlt(current, typed); };
      return { el: node('div', { className: 'field' }, [node('span', { className: 'field__label', text: label }), box, altField]), read: read };
    }

    // the site's assets in a window of their own: folders to walk, a filter across all of them, an image to pick
    function pickAsset(start) {
      return new Promise(function (resolve) {
        var assets = opts.assets ? opts.assets() : [];
        var folders = opts.assetFolders ? opts.assetFolders() : [];
        var here = start || '';
        var picked = null;
        var filter = node('input', { type: 'search', className: 'filter', placeholder: t('author.assets.filter') });
        var crumbs = node('div', { className: 'crumbs' });
        var grid = node('div', { className: 'asset-grid asset-grid--picker' });
        var select = node('button', { type: 'button', className: 'button', text: t('author.image.select') });
        var cancel = node('button', { type: 'button', className: 'button button--quiet', text: t('author.dialog.cancel') });
        var close = node('button', { type: 'button', className: 'icon-button', title: t('author.dialog.close'), text: '×' });
        var picker = node('dialog', { className: 'dialog dialog--picker' }, [node('div', { className: 'dialog__form' }, [
          node('header', { className: 'dialog__header' }, [node('h2', { className: 'dialog__title', text: t('author.image.chooseTitle') }), close]),
          node('div', { className: 'picker__bar' }, [crumbs, filter]),
          node('div', { className: 'dialog__body' }, [grid]),
          node('footer', { className: 'dialog__footer' }, [cancel, select]),
        ])]);
        var draw = function () {
          crumbs.textContent = '';
          var top = node('button', { type: 'button', text: t('author.assets.title') });
          top.addEventListener('click', function () { here = ''; draw(); });
          crumbs.appendChild(top);
          model.trailOf(here, folders).forEach(function (f) {
            crumbs.appendChild(node('span', { text: '›' }));
            var b = node('button', { type: 'button', text: f.name });
            b.addEventListener('click', function () { here = f.path; draw(); });
            crumbs.appendChild(b);
          });
          var shown = model.assetsIn(assets.filter(function (a) { return a.image; }), folders, here, filter.value);
          grid.textContent = '';
          if (!shown.folders.length && !shown.files.length) grid.appendChild(node('p', { className: 'field__hint', text: t('author.assets.empty') }));
          shown.folders.forEach(function (f) {
            var tile = node('button', { type: 'button', className: 'asset-tile asset-tile--folder', title: f.path }, [node('span', { className: 'asset-tile__file' }, [self.SeedPageAuthorIcons ? self.SeedPageAuthorIcons.icon('folder') : null]), node('span', { text: f.name })]);
            tile.addEventListener('click', function () { here = f.path; draw(); });
            grid.appendChild(tile);
          });
          shown.files.forEach(function (a) {
            var tile = node('button', { type: 'button', className: 'asset-tile' + (picked === a ? ' is-picked' : ''), title: a.path }, [node('img', { src: assetSrc(a.fileId), alt: '', loading: 'lazy' }), node('span', { text: a.name })]);
            tile.addEventListener('click', function () { picked = a; select.disabled = false; draw(); });
            tile.addEventListener('dblclick', function () { finish(a); });
            grid.appendChild(tile);
          });
        };
        var finish = function (asset) {
          picker.close();
          picker.remove();
          resolve(asset);
        };
        select.disabled = true;
        select.addEventListener('click', function () { finish(picked); });
        cancel.addEventListener('click', function () { finish(null); });
        close.addEventListener('click', function () { finish(null); });
        picker.addEventListener('cancel', function (e) { e.preventDefault(); finish(null); });
        filter.addEventListener('input', draw);
        document.body.appendChild(picker);
        draw();
        picker.showModal();
        filter.focus();
      });
    }

    /**
     * choose({ title, root, level(id), all(), canPick(item), at: { id, path } }) -> the item picked | null: a window
     * of its own that walks a tree a level at a time (SeedPageAuthorBrowser), with a filter across all of it.
     * level(id) / all() -> [{ id, title, meta, icon, more }]; `at` the item picked now, its level open.
     */
    function choose(o) {
      return new Promise(function (resolve) {
        var picked = null;
        var filter = node('input', { type: 'search', className: 'filter', placeholder: t('author.choose.filter') });
        var crumbs = node('div', { className: 'crumbs' });
        var box = node('div', { className: 'browser browser--picker' });
        var select = node('button', { type: 'button', className: 'button', text: t('author.choose.select') });
        var cancel = node('button', { type: 'button', className: 'button button--quiet', text: t('author.dialog.cancel') });
        var close = node('button', { type: 'button', className: 'icon-button', title: t('author.dialog.close'), text: '\u00d7' });
        var window_ = node('dialog', { className: 'dialog dialog--picker' }, [node('div', { className: 'dialog__form' }, [
          node('header', { className: 'dialog__header' }, [node('h2', { className: 'dialog__title', text: o.title }), close]),
          node('div', { className: 'picker__bar' }, [crumbs, filter]),
          node('div', { className: 'dialog__body dialog__body--browser' }, [box]),
          node('footer', { className: 'dialog__footer' }, [cancel, select]),
        ])]);
        var can = function (item) { return Boolean(item) && (!o.canPick || o.canPick(item)); };
        var finish = function (item) {
          window_.close();
          window_.remove();
          resolve(item);
        };
        var browser = self.SeedPageAuthorBrowser.create({
          node: node,
          icons: self.SeedPageAuthorIcons,
          box: box,
          crumbs: crumbs,
          root: o.root,
          empty: t('author.choose.none'),
          view: 'columns',
          // typed in the filter: what matches anywhere, as one level
          children: function (id) {
            var typed = filter.value.trim();
            if (!typed) return o.level(id);
            return id ? [] : o.all().filter(function (i) { return model.matches(typed, [i.title, i.meta]); }).map(function (i) { return Object.assign({}, i, { more: false }); });
          },
          onSelect: function (item) {
            picked = can(item) ? item : null;
            select.disabled = !picked;
          },
          onOpen: function (item) { if (can(item)) finish(item); },
        });
        select.disabled = true;
        select.addEventListener('click', function () { finish(picked); });
        cancel.addEventListener('click', function () { finish(null); });
        close.addEventListener('click', function () { finish(null); });
        window_.addEventListener('cancel', function (e) { e.preventDefault(); finish(null); });
        filter.addEventListener('input', function () { browser.reset(); });
        document.body.appendChild(window_);
        if (o.at && o.at.id) browser.select(o.at.id, o.at.path || []);
        else browser.render();
        window_.showModal();
        filter.focus();
      });
    }

    // the site's pages as choose() walks them: a page with pages under it opens them, and is picked itself too
    var pageItem = function (p, count) { return { id: p.address, title: p.title || p.address, meta: p.address, icon: count ? 'folder' : 'doc', more: count > 0, page: p }; };
    var pagesTo = function (pages, address) {
      var path = [];
      var walk = function (here) {
        var hit = model.pageLevel(pages, here).filter(function (x) { return address.indexOf(x.page.address) === 0; })[0];
        if (!hit || hit.page.address === address) return;
        path.push(hit.page.address);
        walk(hit.page.address);
      };
      walk('');
      return path;
    };
    /** choosePage(title, current, pages) -> the page picked { address, title, ... } | null (pages: the site's, by default) */
    function choosePage(title, current, list) {
      var pages = list || (opts.pages ? opts.pages() : []);
      return choose({
        title: title,
        root: t('author.console.pages'),
        level: function (id) { return model.pageLevel(pages, id).map(function (x) { return pageItem(x.page, x.count); }); },
        all: function () { return pages.map(function (p) { return pageItem(p, 0); }); },
        at: current ? { id: current, path: pagesTo(pages, current) } : null,
      }).then(function (item) { return item ? item.page : null; });
    }

    /**
     * chooseFragment(title, current, site) -> the fragment's key picked | null; site: { keys, folders, languages }
     * (a template's: the names without the language folder)
     */
    function chooseFragment(title, current, site) {
      var item = function (f) {
        return f.kind === 'folder'
          ? { id: 'd:' + f.path, title: f.name, meta: t('author.fragments.count', { count: f.count }), icon: 'folder', more: true }
          : { id: 'f:' + f.key, title: f.name, meta: f.key, icon: 'fragment', key: f.key };
      };
      var parts = current ? current.split('/') : [];
      return choose({
        title: title,
        root: t('author.console.fragments'),
        level: function (id) { return model.fragmentLevel(site.keys, site.folders, id ? id.slice(2) : '', site.languages).map(item); },
        all: function () { return site.keys.map(function (k) { return { id: 'f:' + k, title: k.split('/').pop(), meta: k, icon: 'fragment', key: k }; }); },
        canPick: function (i) { return Boolean(i.key); },
        at: current ? { id: 'f:' + current, path: parts.slice(0, -1).map(function (_, i) { return 'd:' + parts.slice(0, i + 1).join('/'); }) } : null,
      }).then(function (i) { return i ? i.key : null; });
    }

    /**
     * chosen(label, shown, pick, hint) -> { el, read }: a field picked in a window: what it is now and a button
     * that opens pick(current) -> Promise<{ value, label } | null>
     */
    function chosen(label, start, pick, hint) {
      var current = start;
      var name = node('span', { className: 'chosen__name' });
      var button = node('button', { type: 'button', className: 'button button--quiet', text: t('author.choose.button') });
      var show = function () {
        name.textContent = current && current.value ? current.label || current.value : t('author.choose.nothing');
        name.classList.toggle('muted', !(current && current.value));
      };
      button.addEventListener('click', function () {
        pick(current && current.value).then(function (out) { if (out) { current = out; show(); } });
      });
      show();
      uid += 1;
      button.id = 'f' + uid;
      return {
        el: node('div', { className: 'field' }, [node('label', { className: 'field__label', for: button.id, text: label }), node('div', { className: 'chosen' }, [name, button]), hint ? node('span', { className: 'field__hint', text: hint }) : null]),
        read: function () { return current ? current.value : ''; },
      };
    }

    /**
     * picker(list, picked, empty) -> a select of [{ value, label, depth }], the first row saying what
     * nothing picked means; a value no longer among them stays, marked
     */
    function picker(list, picked, empty) {
      var select = node('select', {}, [node('option', { value: '', text: empty })].concat(list.map(function (c) {
        return node('option', { value: c.value, text: new Array((c.depth || 0) + 1).join('\u2003') + c.label });
      })));
      var known = list.some(function (c) { return c.value.toLowerCase() === picked.toLowerCase(); });
      if (picked && !known) select.appendChild(node('option', { value: picked, text: t('author.component.notListed', { value: picked }) }));
      select.value = known ? list.filter(function (c) { return c.value.toLowerCase() === picked.toLowerCase(); })[0].value : picked;
      return select;
    }

    /**
     * richEditor(value, label, { levels, chooseLink, shownOf, pages }) -> { el, read }: a rich text field as
     * it will look (Tiptap, author/tiptap.js): bold, italic and links on any words, headings of the
     * given levels, bulleted lists. A page of the site is linked as that page (cms-ref), shown by its
     * address. read() gives the paragraphs back, the same value when nothing was changed; onChange()
     * is called on each change.
     */
    function richEditor(value, label, options) {
      var T = self.SeedPageTiptap;
      var levels = options.levels || [];
      var shownOf = options.shownOf || function (href) { return href; };
      var paragraphs = (value && value.paragraphs) || [];
      // a heading level already in the text stays offered, so the text never changes by being opened
      paragraphs.forEach(function (p) {
        var level = /^HEADING_([1-6])$/.exec(p.style || '');
        if (level && levels.indexOf(Number(level[1])) < 0) levels = levels.concat([Number(level[1])]).sort();
      });
      uid += 1;
      var labelId = 'rt' + uid;
      var changed = false;
      var area = node('div', { className: 'rich-text__area' });
      var editor = new T.Editor({
        element: area,
        extensions: [
          T.Document, T.Paragraph, T.Text, T.Bold, T.Italic, T.BulletList, T.ListItem, T.UndoRedo,
          T.Heading.configure({ levels: [1, 2, 3, 4, 5, 6] }),
          T.Link.configure({ openOnClick: false, autolink: false, linkOnPaste: true, HTMLAttributes: { target: null, rel: null }, isAllowedUri: function (url) { return model.allowedHref(url); } }),
        ],
        content: model.paragraphsToDoc(paragraphs),
        editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-labelledby': labelId, spellcheck: 'true' } },
        onUpdate: function () { changed = true; if (options.onChange) options.onChange(); },
      });

      var button = function (name, key, onClick) {
        var b = node('button', { type: 'button', className: 'rich-text__button rich-text__button--' + name, title: t(key), 'aria-label': t(key), 'aria-pressed': 'false' });
        b.textContent = t(key + 'Short');
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', onClick);
        return b;
      };
      var chain = function () { return editor.chain().focus(); };
      var bold = button('bold', 'author.richText.bold', function () { chain().toggleBold().run(); });
      var italic = button('italic', 'author.richText.italic', function () { chain().toggleItalic().run(); });
      var list = button('list', 'author.richText.list', function () { chain().toggleBulletList().run(); });
      var link = button('link', 'author.richText.link', function () { openLink(); });
      var kind = node('select', { className: 'rich-text__kind', 'aria-label': t('author.richText.kind') }, [node('option', { value: '0', text: t('author.richText.paragraph') })].concat(levels.map(function (l) {
        return node('option', { value: String(l), text: t('author.richText.heading', { level: l }) });
      })));
      kind.addEventListener('change', function () {
        var level = Number(kind.value);
        if (level) chain().setHeading({ level: level }).run();
        else chain().setParagraph().run();
      });
      if (!levels.length) kind.hidden = true;

      // where a link goes: typed, or a page chosen in the site's window; refused when not a page, the web, an e-mail or a phone
      var address = node('input', { type: 'text', className: 'rich-text__address', placeholder: t('author.richText.addressHint') });
      uid += 1;
      address.id = 'f' + uid;
      var problem = node('span', { className: 'rich-text__problem', role: 'alert' });
      var apply = node('button', { type: 'button', className: 'button', text: t('author.richText.apply') });
      var remove = node('button', { type: 'button', className: 'button button--quiet', text: t('author.richText.remove') });
      var pick = options.chooseLink ? node('button', { type: 'button', className: 'button button--quiet', text: options.chooseLink.label }) : null;
      var form = node('div', { className: 'rich-text__link' }, [node('label', { for: address.id, className: 'rich-text__label', text: t('author.richText.address') }), address, pick, apply, remove, problem]);
      form.hidden = true;
      var kept = null;
      var hrefOf = function (typed) { return kept && typed === kept.shown ? kept.href : model.hrefFor(typed, value, shownOf, options.pages ? options.pages() : []); };
      function openLink() {
        var href = editor.getAttributes('link').href || '';
        kept = href ? { href: href, shown: shownOf(href) } : null;
        address.value = kept ? kept.shown : '';
        remove.hidden = !href;
        problem.textContent = '';
        form.hidden = false;
        address.focus();
      }
      var closeLink = function () { form.hidden = true; editor.commands.focus(); };
      var applyLink = function () {
        var typed = address.value.trim();
        if (!typed) return closeLink();
        var href = hrefOf(typed);
        if (!model.allowedHref(href)) {
          problem.textContent = t('author.richText.badAddress');
          return address.focus();
        }
        chain().extendMarkRange('link').setLink({ href: href }).run();
        form.hidden = true;
      };
      apply.addEventListener('click', applyLink);
      remove.addEventListener('click', function () { chain().extendMarkRange('link').unsetLink().run(); form.hidden = true; });
      address.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeLink(); }
      });
      if (pick) pick.addEventListener('click', function () {
        options.chooseLink.pick({ text: '', href: hrefOf(address.value.trim()) }).then(function (out) {
          if (!out) return;
          kept = { href: model.hrefFor(out.href, value, shownOf, options.pages ? options.pages() : []), shown: out.href };
          address.value = kept.shown;
          applyLink();
        });
      });
      area.addEventListener('keydown', function (e) {
        if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openLink(); }
      });

      // the toolbar says what is on where the cursor is
      var show = function () {
        bold.setAttribute('aria-pressed', String(editor.isActive('bold')));
        italic.setAttribute('aria-pressed', String(editor.isActive('italic')));
        list.setAttribute('aria-pressed', String(editor.isActive('bulletList')));
        link.setAttribute('aria-pressed', String(editor.isActive('link')));
        var at = levels.filter(function (l) { return editor.isActive('heading', { level: l }); })[0];
        kind.value = String(at || 0);
      };
      editor.on('selectionUpdate', show);
      editor.on('transaction', show);
      show();

      var toolbar = node('div', { className: 'rich-text__toolbar', role: 'toolbar', 'aria-label': t('author.richText.toolbar') }, [kind, bold, italic, list, link]);
      var el = node('div', { className: 'field rich-text' }, [node('span', { className: 'field__label', id: labelId, text: label }), toolbar, form, area, node('span', { className: 'field__hint', text: t('author.richText.keys') })]);
      return {
        el: el,
        editor: editor,
        read: function () { return { kind: 'text', paragraphs: changed ? model.docToParagraphs(editor.getJSON()) : paragraphs }; },
      };
    }

    // a field's editor by its kind: text and rich text as lines, a link as text and address, an image as it is in Docs;
    // choices: { list, empty } when the field is picked from a list (its own, or the site's);
    // chooseLink(link) -> Promise<{ text, href } | null>: where a link may go, picked in a window (a page, a fragment)
    function editorFor(f, value, label, choiceLabel, choices, chooseLink) {
      var v = value || model.emptyValue();
      // a text with its marks written (## a heading, - a bullet, [text](address) a link), read back by them
      var pagesNow = function () { return opts.pages ? opts.pages() : []; };
      var shownOf = function (written) { return model.linkShown(written, pagesNow(), opts.fragments ? opts.fragments().files : {}); };
      var marked = function (before, text, list) { return model.markedParagraphs(text, function (typed) { return model.hrefFor(typed, before, shownOf, pagesNow()); }, { list: list }); };
      if (f.kind === 'image' || v.kind === 'image') return imageEditor(v, label);
      if (choices && v.kind === 'text') {
        var chosen = picker(choices.list, model.textOf(v).trim(), choices.empty);
        return { el: field(label, chosen), read: function () { return { kind: 'text', paragraphs: model.valueToCell(v, chosen.value ? [chosen.value] : []) }; } };
      }
      if (f.kind === 'choice') {
        var picked = model.textOf(v).trim().toLowerCase();
        var select = node('select', {}, [node('option', { value: '', text: t('author.component.choose') })].concat(f.choices.map(function (c) {
          return node('option', { value: c, text: choiceLabel ? choiceLabel(f, c) : c });
        })));
        if (picked && f.choices.indexOf(picked) < 0) select.appendChild(node('option', { value: picked, text: picked }));
        select.value = picked;
        return { el: field(label, select), read: function () { return { kind: 'text', paragraphs: model.valueToCell(v, select.value ? [select.value] : []) }; } };
      }
      if (f.kind === 'link' || v.kind === 'link') {
        var link = v.kind === 'link' ? v : { text: model.textOf(v), href: '' };
        var text = node('input', { type: 'text', value: link.text, placeholder: t('author.component.linkTextHint') });
        // a page or fragment of the site shows by its address; left as it is, its link is kept as written
        var shown = function (written) { return model.linkShown(written, opts.pages ? opts.pages() : [], opts.fragments ? opts.fragments().files : {}); };
        var kept = { href: link.href, shown: shown(link.href) };
        var href = node('input', { type: 'text', value: kept.shown, placeholder: t('author.component.linkAddressHint') });
        var written = function () { var typed = href.value.trim(); return typed === kept.shown ? kept.href : model.hrefFor(typed, null, shown, pagesNow()); };
        var part = function (name, input) {
          uid += 1;
          input.id = 'f' + uid;
          return node('div', { className: 'link-fields__part' }, [node('label', { className: 'link-fields__label', for: input.id, text: t(name) }), input]);
        };
        // where it leads, opened apart (a Doc or the web in the browser; the application keeps only its own windows)
        var go = node('button', { type: 'button', className: 'button button--quiet link-fields__open', text: t('author.component.openLink') });
        var canGo = function () { go.disabled = !/^https?:\/\//.test(href.value.trim()); };
        go.addEventListener('click', function () { window.open(href.value.trim(), '_blank', 'noopener'); });
        href.addEventListener('input', canGo);
        canGo();
        var pick = chooseLink ? node('button', { type: 'button', className: 'button button--quiet link-fields__open', text: chooseLink.label }) : null;
        if (pick) pick.addEventListener('click', function () {
          chooseLink.pick({ text: text.value, href: written() }).then(function (out) {
            if (!out) return;
            kept = { href: out.href, shown: shown(out.href) };
            href.value = kept.shown;
            if (!text.value.trim() || chooseLink.retitle) text.value = out.text;
            canGo();
          });
        });
        return { el: node('fieldset', { className: 'field field--group' }, [node('legend', { className: 'field__label', text: label }), node('div', { className: 'link-fields' }, [part('author.component.linkText', text), part('author.component.linkAddress', href), pick, go])]), read: function () { return { kind: 'link', text: text.value, href: written() }; } };
      }
      // a text whose first line is its title (field.title: true, or the heading level): the two apart
      var rich = function (body) { return richEditor(body, label, { levels: TEXT_LEVELS, chooseLink: chooseLink && !chooseLink.retitle ? chooseLink : null, shownOf: shownOf, pages: pagesNow }); };
      if (f.kind === 'richtext' && f.title && v.kind === 'text') {
        var parts = model.titleParts(v);
        var heading = node('input', { type: 'text', value: parts.title ? parts.title.text : '' });
        var body = rich(parts.body);
        var level = typeof f.title === 'number' ? f.title : null;
        return {
          el: node('div', { className: 'title-fields' }, [field(t('author.component.titlePart'), heading), body.el]),
          read: function () { return { kind: 'text', paragraphs: model.withTitle(parts, heading.value, body.read().paragraphs, level) }; },
        };
      }
      if (f.kind === 'richtext' && v.kind === 'text') return rich(v);
      if (f.kind === 'richtext' || f.kind === 'list') {
        var area = node('textarea', { rows: '3' });
        area.value = model.markedText(v, shownOf);
        var hint = node('span', { className: 'field__hint', text: t(f.kind === 'list' ? 'author.component.listMarks' : 'author.component.textMarks') });
        return { el: node('div', {}, [field(label, area), hint]), read: function () { return { kind: 'text', paragraphs: marked(v, area.value, f.kind === 'list') }; } };
      }
      // code is kept as written: one paragraph a line, its spaces and marks untouched
      if (f.kind === 'code') {
        var code = node('textarea', { rows: '6', className: 'field__code', spellcheck: 'false' });
        code.value = model.textOf(v);
        return { el: field(label, code), read: function () { return { kind: 'text', paragraphs: model.valueToCell(v, code.value.split('\n')) }; } };
      }
      var input = node('input', { type: 'text' });
      input.value = model.textOf(v);
      return { el: field(label, input), read: function () { return { kind: 'text', paragraphs: model.valueToCell(v, input.value === '' ? [] : input.value.split('\n')) }; } };
    }

    var previewOf = function (src) {
      var file = /^cms-ref:/.test(String(src)) ? model.fileIdOf(src) : (String(src).match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]+)/) || [])[1];
      return file ? assetSrc(file) : '/seedpage/api/image?url=' + encodeURIComponent(src);
    };

    /**
     * linkedFields(entry, values, content, make) -> { el, taken() }: a component whose fields left empty show the
     * linked page's (teaser) says which it does: from the page (shown, not editable) or written here (the fields,
     * filled with the page's to start from). taken(): the fields left to the page, written empty.
     */
    function linkedFields(entry, values, content, make) {
      var names = Object.keys(entry.linked.fields);
      var by = values.filter(function (v) { return v.name === entry.linked.by; })[0];
      var filled = values.filter(function (v) { return names.indexOf(v.name) >= 0; });
      var pageOf = function () { return by && opts.linkedPage ? opts.linkedPage(by.editor.read()) : null; };
      var page = pageOf();
      var mode = model.linkMode(entry, content.values, page);
      uid += 1;
      var group = 'linked-' + uid;
      var choice = function (value, text) {
        var input = node('input', { type: 'radio', name: group, value: value });
        return { input: input, el: node('label', { className: 'linked__choice' }, [input, node('span', { text: text })]) };
      };
      var fromPage = choice('linked', t('author.linked.fromPage'));
      var own = choice('own', t('author.linked.own'));
      var card = node('div', { className: 'linked__card' });
      // where the link leads, opened apart: the page in its editor (a window of the application) and its Doc,
      // or an outside address (the browser)
      var go = node('div', { className: 'linked__go' });
      var opener = function (label, url, name) {
        var b = node('button', { type: 'button', className: 'button button--quiet', text: label });
        b.addEventListener('click', function () { window.open(url, name || '_blank', name ? '' : 'noopener'); });
        return b;
      };
      var drawGo = function () {
        go.textContent = '';
        var href = by ? String(by.editor.read().href || '').trim() : '';
        if (page) {
          go.appendChild(opener(t('author.linked.edit'), model.editorUrl('page', page.address), 'page:' + page.address));
          if (openUrl('page', page.fileId)) go.appendChild(opener(t('author.linked.openDoc'), openUrl('page', page.fileId)));
        } else if (/^https?:\/\//.test(href)) go.appendChild(opener(t('author.linked.openLink'), href));
      };
      var draw = function () {
        fromPage.input.checked = mode === 'linked';
        own.input.checked = mode === 'own';
        fromPage.input.disabled = !page;
        filled.forEach(function (v) { v.editor.el.hidden = mode === 'linked'; });
        card.textContent = '';
        drawGo();
        if (!page) { card.appendChild(node('p', { className: 'field__hint', text: t('author.linked.noPage') })); return; }
        if (mode !== 'linked') { card.appendChild(node('p', { className: 'field__hint', text: t('author.linked.ownHint', { title: page.title }) })); return; }
        var from = linkedOf();
        card.appendChild(node('div', { className: 'linked__preview' }, [
          from.image ? node('img', { src: previewOf(from.image.src), alt: '' }) : node('span', { className: 'image-field__empty', text: t('author.component.noImage') }),
          node('div', { className: 'linked__text' }, [
            node('strong', { text: page.title }),
            node('p', { text: page.description || t('author.linked.noDescription') }),
            node('span', { className: 'field__hint', text: t('author.linked.source', { address: page.address }) }),
          ]),
        ]));
      };
      var linkedOf = function () { return model.linkedValues(entry, page); };
      // written here: each empty text field starts with the page's value, to change; an image is the
      // other Doc's, so it stays empty (and still shows the page's) until one is chosen
      var toOwn = function () {
        var from = page ? linkedOf() : {};
        filled.forEach(function (v) {
          var current = v.editor.read();
          if (!model.isEmpty(current) || !from[v.name] || from[v.name].kind === 'image') return;
          var f = model.contentFields(entry).filter(function (x) { return x.name === v.name; })[0];
          var editor = make(f, from[v.name]);
          v.editor.el.replaceWith(editor.el);
          v.editor = editor;
        });
      };
      fromPage.input.addEventListener('change', function () { mode = 'linked'; draw(); });
      own.input.addEventListener('change', function () { mode = 'own'; toOwn(); draw(); });
      if (by) by.editor.el.addEventListener('change', function () {
        page = pageOf();
        if (!page && mode === 'linked') mode = 'own';
        draw();
      });
      draw();
      var el = node('fieldset', { className: 'field field--group linked' }, [node('legend', { className: 'field__label', text: t('author.linked.legend') }), node('div', { className: 'linked__choices' }, [fromPage.el, own.el]), card, go]);
      return { el: el, taken: function () { return mode === 'linked' ? names : []; } };
    }

    /** component(block, entry) -> { rows, variants } | null */
    function component(block, entry) {
      entry = entry || { form: 'row', fields: [], variants: [] };
      var labelOf = function (name) {
        var key = 'component.field.' + name;
        return t(key) === key ? name : t(key);
      };
      var choiceLabel = function (f, value) {
        var key = 'component.' + (entry.base || entry.name) + '.' + f.name + '.' + value;
        return t(key) === key ? value : t(key);
      };
      var content = model.contentOf(block, entry);
      // a field's help, when the component has one: component.<name>.<field>.hint
      var hintOf = function (f) {
        var key = 'component.' + (entry.base || entry.name) + '.' + f.name + '.hint';
        return t(key) === key ? null : t(key);
      };
      // a field picked from a list: the component's own choices, or what the site has (opts.sources)
      var choicesOf = function (f) {
        var list = f.source && opts.sources && opts.sources[f.source] ? opts.sources[f.source]() : f.kind === 'option' && f.choices ? f.choices.map(function (c) { return { value: c, label: choiceLabel(f, c) }; }) : null;
        if (!list) return null;
        var key = 'component.' + (entry.base || entry.name) + '.' + f.name + '.empty';
        return { list: list, empty: t(key) === key ? t('author.component.choose') : t(key) };
      };
      // a link picked in a window: a fragment component's, its fragment's Doc; any other, a page of the site
      var linkTo = (entry.base || entry.name) === 'fragment' ? {
        label: t('author.choose.fragmentButton'),
        retitle: true,
        pick: function (link) {
          var site = opts.fragments ? opts.fragments() : { keys: [], folders: [], files: {} };
          var now = model.fragmentKeyOf({ ref: model.fileIdOf(link.href) }, site.files, '/');
          return chooseFragment(t('author.choose.fragment'), now, site).then(function (key) {
            return key ? { text: key.split('/').pop(), href: model.refUrl(site.files[key]) } : null;
          });
        },
      } : {
        label: t('author.choose.pageButton'),
        pick: function (link) {
          return choosePage(t('author.choose.page'), /^\//.test(link.href) ? link.href : null).then(function (p) { return p ? { text: p.title, href: p.address } : null; });
        },
      };
      var values = model.contentFields(entry).filter(function () { return entry.form === 'row' || entry.form === 'keyed'; }).map(function (f) {
        var editor = editorFor(f, content.values[f.name], labelOf(f.name), choiceLabel, choicesOf(f), linkTo);
        if (hintOf(f)) editor.el.appendChild(node('span', { className: 'field__hint', text: hintOf(f) }));
        if (f.required) markRequired(editor);
        return { name: f.name, editor: editor, required: Boolean(f.required) };
      });
      var sections = [];
      var linked = entry.linked ? linkedFields(entry, values, content, function (f, value) { return editorFor(f, value, labelOf(f.name), choiceLabel, choicesOf(f), linkTo); }) : null;
      var main = (linked ? [linked.el] : []).concat(values.map(function (v) { return v.editor.el; }));

      // a list of items (accordion, tabs, cards...), each with its fields
      var itemFields = model.itemFields(entry);
      var items = [];
      // a list filled from a collection of the site (its `source` option): which one, and where it is changed
      var source = content.options && content.options.source;
      if (itemFields.length && source && !content.items.length) {
        var key = opts.collectionOf ? opts.collectionOf(source) : null;
        main = main.concat([
          node('h3', { className: 'items__title', text: t('author.component.items') }),
          node('p', { className: 'field__hint', text: t(key ? 'author.component.fromCollection' : 'author.component.collectionMissing', { name: source }) }),
          key ? node('a', { className: 'button button--quiet', href: '/#data/' + key.split('/').map(encodeURIComponent).join('/'), text: t('author.component.openData') }) : null,
        ].filter(Boolean));
        itemFields = [];
      }
      if (itemFields.length) {
        var list = node('div', { className: 'items' });
        var redraw = function () {
          items.forEach(function (it, i) {
            it.up.disabled = i === 0;
            it.down.disabled = i === items.length - 1;
            it.title.textContent = t('author.component.item', { n: i + 1 });
          });
        };
        var addItem = function (row) {
          var editors = itemFields.map(function (f, c) {
            var editor = editorFor(f, row[c], labelOf(f.name), choiceLabel, null, linkTo);
            if (f.required) markRequired(editor);
            return editor;
          });
          var up = node('button', { type: 'button', className: 'icon-button', text: '↑', 'aria-label': t('author.component.up') });
          var down = node('button', { type: 'button', className: 'icon-button', text: '↓', 'aria-label': t('author.component.down') });
          var remove = node('button', { type: 'button', className: 'icon-button', text: '✕', 'aria-label': t('author.component.removeItem') });
          var title = node('span', {});
          var box = node('div', { className: 'item' }, [node('div', { className: 'item__head' }, [title, node('span', { className: 'item__actions' }, [up, down, remove])])].concat(editors.map(function (e) { return e.el; })));
          var it = { editors: editors, box: box, up: up, down: down, remove: remove, title: title };
          up.addEventListener('click', function () { var i = items.indexOf(it); items.splice(i, 1); items.splice(i - 1, 0, it); list.insertBefore(box, items[i].box); redraw(); });
          down.addEventListener('click', function () { var i = items.indexOf(it); items.splice(i, 1); items.splice(i + 1, 0, it); list.insertBefore(items[i].box, box); redraw(); });
          remove.addEventListener('click', function () { items.splice(items.indexOf(it), 1); box.remove(); redraw(); });
          items.push(it);
          list.appendChild(box);
          redraw();
        };
        content.items.forEach(addItem);
        var add = node('button', { type: 'button', className: 'button button--quiet', text: t('author.component.addItem') });
        add.addEventListener('click', function () { addItem([]); });
        // what an empty list shows, when the component says: component.<name>.items.hint
        var itemsHint = 'component.' + (entry.base || entry.name) + '.items.hint';
        main = main.concat([node('h3', { className: 'items__title', text: t('author.component.items') }), t(itemsHint) === itemsHint ? null : node('p', { className: 'field__hint', text: t(itemsHint) }), list, add].filter(Boolean));
      }
      // a list's pages and items chosen by hand, in their order (list-pages): picked under their parent page
      var picks = entry.picks ? pickedList(content.picked) : null;
      if (picks) main = main.concat(picks.el);
      if (main.length) sections.push({ label: t('author.component.content'), content: main });

      var options = model.optionsOf(entry).map(function (f) {
        var choices = choicesOf(f);
        var input = choices ? picker(choices.list, content.options[f.name] || '', choices.empty) : node('input', { type: 'text', value: content.options[f.name] || '' });
        return { name: f.name, input: input, el: field(labelOf(f.name), input) };
      });
      if (options.length) sections.push({ label: t('author.component.options'), content: options.map(function (o) { return o.el; }) });

      var variants = (entry.variants || []).map(function (v) {
        return { name: v, box: checkbox(model.variantLabel(t, entry.base || entry.name, v), block.variants.indexOf(v) >= 0) };
      });
      if (variants.length) sections.push({ label: t('author.component.styles'), content: [node('div', { className: 'variants' }, variants.map(function (v) { return v.box.el; }))] });
      // nothing to fill: what makes it, when the component says (component.<name>.auto)
      var auto = 'component.' + (entry.base || entry.name) + '.auto';
      if (!sections.length) sections.push({ label: t('author.component.content'), content: [node('p', { className: 'field__hint', text: t(auto) === auto ? t('author.component.nothing') : t(auto) })] });

      return open(componentName(block.type, entry.base), sections, function () {
        var read = {};
        values.forEach(function (v) { read[v.name] = v.editor.read(); });
        // a field the linked page fills is not missing
        var taken = linked ? linked.taken() : [];
        var rows = items.map(function (it) { return it.editors.map(function (e) { return e.read(); }); });
        var byName = function (list) { var out = {}; list.forEach(function (x) { out[x.name] = x; }); return out; };
        var missing = model.missingRequired(values.filter(function (v) { return taken.indexOf(v.name) < 0; }), read).map(function (name) { return byName(values)[name].editor; });
        rows.forEach(function (row, i) {
          var named = {};
          itemFields.forEach(function (f, c) { named[f.name] = row[c]; });
          model.missingRequired(itemFields, named).forEach(function (name) { missing.push(items[i].editors[itemFields.map(function (f) { return f.name; }).indexOf(name)]); });
        });
        if (refuseEmpty(missing)) return KEEP_OPEN;
        values.forEach(function (v) { content.values[v.name] = read[v.name]; });
        taken.forEach(function (name) { content.values[name] = model.emptyValue(); });
        content.items = rows;
        options.forEach(function (o) { content.options[o.name] = o.input.value.trim(); });
        if (picks) content.picked = picks.read();
        return {
          rows: model.rowsOf(content, entry),
          variants: variants.filter(function (v) { return v.box.input.checked; }).map(function (v) { return v.name; }),
        };
      });
    }

    /**
     * pickedList(links) -> { el, read() }: pages and content items chosen one by one, each a link to its
     * address, moved up and down or taken out; items show under their parent page in the window
     */
    function pickedList(links) {
      var picked = links.slice();
      var box = node('div', { className: 'items' });
      var pages = function () { return (opts.pages ? opts.pages() : []).concat(opts.itemPages ? opts.itemPages() : []); };
      var titleOf = function (link) {
        var page = pages().filter(function (p) { return p.address === link.href; })[0];
        return page ? (page.title || page.address) : link.text || link.href;
      };
      var draw = function () {
        box.textContent = '';
        if (!picked.length) box.appendChild(node('p', { className: 'field__hint', text: t('author.component.pickedNone') }));
        picked.forEach(function (link, i) {
          var up = node('button', { type: 'button', className: 'icon-button', text: '↑', 'aria-label': t('author.component.up') });
          var down = node('button', { type: 'button', className: 'icon-button', text: '↓', 'aria-label': t('author.component.down') });
          var remove = node('button', { type: 'button', className: 'icon-button', text: '✕', 'aria-label': t('author.component.removeItem') });
          up.disabled = i === 0;
          down.disabled = i === picked.length - 1;
          up.addEventListener('click', function () { picked.splice(i - 1, 0, picked.splice(i, 1)[0]); draw(); });
          down.addEventListener('click', function () { picked.splice(i + 1, 0, picked.splice(i, 1)[0]); draw(); });
          remove.addEventListener('click', function () { picked.splice(i, 1); draw(); });
          box.appendChild(node('div', { className: 'item__head' }, [node('span', {}, [node('strong', { text: titleOf(link) }), node('span', { className: 'muted', text: ' ' + (/^\//.test(link.href) ? link.href : '') })]), node('span', { className: 'item__actions' }, [up, down, remove])]));
        });
      };
      var add = node('button', { type: 'button', className: 'button button--quiet', text: t('author.component.pickedAdd') });
      add.addEventListener('click', function () {
        choosePage(t('author.component.pickedTitle'), null, pages()).then(function (p) {
          if (!p) return;
          picked.push(model.cellToValue({ kind: 'link', text: p.title || p.address, href: p.address }));
          draw();
        });
      });
      draw();
      return {
        el: [node('h3', { className: 'items__title', text: t('author.component.picked') }), node('p', { className: 'field__hint', text: t('author.component.pickedHint') }), box, add],
        read: function () { return picked; },
      };
    }

    var componentName = function (type, base) {
      var key = 'component.' + type + '.name';
      if (t(key) !== key) return t(key);
      return base && base !== type ? componentName(base) : type;
    };

    /**
     * tagBrowser(written, language) -> { el, read() }: the site's tags as a tree with a filter, each one a box to tick,
     * titled in the page's language; a tag the page has that the site does not stays, marked. read(): the slugs, then
     * those, comma separated. A site without tags keeps the text field.
     */
    function tagBrowser(written, language) {
      var tags = (opts.siteTags ? opts.siteTags() : []).slice().sort(function (a, b) { return a.key < b.key ? -1 : 1; });
      if (!tags.length) {
        var text = node('input', { type: 'text', value: written.join(', ') });
        return { el: field(t('author.properties.tags'), text, t('author.properties.tagsHint') + ' ' + t('author.tags.noneYet')), read: function () { return text.value.trim(); } };
      }
      var picked = {};
      var loose = [];
      written.forEach(function (w) {
        var tag = model.tagOf(tags, w);
        if (tag) picked[tag.key] = true;
        else if (w.trim()) loose.push({ value: w.trim(), kept: true });
      });
      var filter = node('input', { type: 'search', className: 'filter', placeholder: t('author.tags.filter'), 'aria-label': t('author.tags.filter') });
      var list = node('ul', { className: 'tag-browser' });
      var box = function (checked, onChange, label, note, depth) {
        var input = node('input', { type: 'checkbox' });
        input.checked = checked;
        input.addEventListener('change', function () { onChange(input.checked); });
        var item = node('li', { className: 'tag-browser__item' }, [node('label', {}, [input, node('span', { text: label }), note ? node('span', { className: 'muted', text: note }) : null])]);
        item.style.paddingLeft = (depth || 0) * 18 + 'px';
        return item;
      };
      var draw = function () {
        var q = filter.value.trim().toLowerCase();
        list.textContent = '';
        tags.forEach(function (tag) {
          var title = model.tagTitle(tag, language);
          if (q && title.toLowerCase().indexOf(q) < 0 && tag.key.indexOf(q) < 0) return;
          list.appendChild(box(Boolean(picked[tag.key]), function (on) { picked[tag.key] = on; }, title, tag.key, tag.key.split('/').length - 1));
        });
        loose.forEach(function (l) {
          list.appendChild(box(l.kept, function (on) { l.kept = on; }, l.value, t('author.tags.notListed')));
        });
      };
      filter.addEventListener('input', draw);
      draw();
      return {
        el: node('div', { className: 'field' }, [node('span', { className: 'field__label', text: t('author.properties.tags') }), filter, list, node('span', { className: 'field__hint', text: t('author.tags.pickHint') })]),
        read: function () {
          return Object.keys(picked).filter(function (k) { return picked[k]; }).concat(loose.filter(function (l) { return l.kept; }).map(function (l) { return l.value; })).join(', ');
        },
      };
    }

    /** properties(properties, templates, current, language) -> { key: value } | null; language: the page's, for its tags' titles */
    function properties(props, templates, current, language) {
      var template = node('select', {}, templates.map(function (tpl) { var o = node('option', { value: tpl.name, text: tpl.label }); o.selected = tpl.name === current; return o; }));
      var description = node('textarea', { rows: '3' });
      description.value = props.description || '';
      var date = node('input', { type: 'date', value: props.date || '' });
      var tags = tagBrowser(props.tags || [], language);
      var hidden = checkbox(t('author.properties.hideInNavigation'), props.hideInNavigation);
      var noindex = checkbox(t('author.properties.noindex'), props.noindex);
      var ogImage = node('input', { type: 'text', value: props.ogImage || '' });
      var canonical = node('input', { type: 'url', value: props.canonical || '' });
      return open(t('author.page.properties'), [
        { label: t('author.properties.basic'), content: [field(t('author.properties.template'), template), field(t('author.properties.description'), description, t('author.properties.descriptionHint')), field(t('author.properties.date'), date, t('author.properties.dateHint')), hidden.el, noindex.el] },
        { label: t('author.properties.tags'), content: [tags.el] },
        { label: t('author.properties.social'), content: [field(t('author.properties.ogImage'), ogImage, t('author.properties.ogImageHint')), field(t('author.properties.canonical'), canonical, t('author.properties.canonicalHint'))] },
      ], function () {
        return {
          template: template.value,
          description: description.value.trim(),
          date: date.value,
          tags: tags.read(),
          hide_in_navigation: hidden.input.checked ? 'yes' : '',
          noindex: noindex.input.checked ? 'yes' : '',
          og_image: ogImage.value.trim(),
          canonical: canonical.value.trim(),
        };
      });
    }

    /**
     * tag(tag, languages, parent) -> { key, title, titles } | null: a tag of the site, its slug written once (fixed
     * after), its title and a title for each language of the site; parent: the tag a new one goes under
     */
    function tag(current, languages, parent) {
      var made = Boolean(current);
      var value = current || { key: '', title: '', titles: {} };
      var key = node('input', { type: 'text', required: true, value: value.key, pattern: parent ? '[a-z0-9]+(?:-[a-z0-9]+)*' : '[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*' });
      key.disabled = made;
      var title = node('input', { type: 'text', required: true, value: value.title });
      title.addEventListener('input', function () { if (!made && !key.dataset.edited) key.value = model.tagSlug(title.value); });
      key.addEventListener('input', function () { key.dataset.edited = 'yes'; });
      var titles = languages.map(function (l) {
        var input = node('input', { type: 'text', value: value.titles[l.tag] || '', placeholder: title.value });
        title.addEventListener('input', function () { input.placeholder = title.value; });
        return { tag: l.tag, input: input, el: field(l.name + ' · ' + l.tag, input) };
      });
      return open(made ? t('author.tags.edit') : parent ? t('author.tags.newUnder') : t('author.tags.new'), [{ label: '', content: [
        field(t('author.tags.title'), title, t('author.tags.titleHint')),
        field(t('author.tags.slug'), key, made ? t('author.tags.slugFixed') : parent ? t('author.tags.under', { parent: parent }) : t('author.tags.slugHint')),
        node('h3', { className: 'items__title', text: t('author.tags.perLanguage') }),
      ].concat(titles.map(function (x) { return x.el; })) }], function () {
        var out = {};
        titles.forEach(function (x) { if (x.input.value.trim()) out[x.tag] = x.input.value.trim(); });
        return { key: made ? value.key : (parent ? parent + '/' : '') + model.tagSlug(key.value), title: title.value.trim(), titles: out };
      }, { small: true });
    }

    // the page a new (moved, copied) one goes under, picked in a window
    var parentField = function (pages, parent) {
      var label = function (address) { var p = pages.filter(function (x) { return x.address === address; })[0]; return p ? p.title + ' \u2014 ' + p.address : address; };
      return chosen(t('author.newPage.parent'), parent ? { value: parent, label: label(parent) } : null, function (current) {
        return choosePage(t('author.newPage.parent'), current, pages).then(function (p) { return p ? { value: p.address, label: label(p.address) } : null; });
      });
    };

    /** newPage(pages, templates, parent) -> { parent, name, title, template } | null */
    function newPage(pages, templates, parent) {
      var under = parentField(pages, parent);
      var title = node('input', { type: 'text', required: true });
      var name = node('input', { type: 'text', required: true, pattern: '[A-Za-z0-9À-ÿ][A-Za-z0-9À-ÿ \\-]*' });
      var template = node('select', {}, templates.map(function (tpl) { return node('option', { value: tpl.name, text: tpl.label }); }));
      title.addEventListener('input', function () {
        if (!name.dataset.edited) name.value = title.value;
      });
      name.addEventListener('input', function () { name.dataset.edited = 'yes'; });
      return open(t('author.page.new'), [{ label: '', content: [under.el, field(t('author.newPage.title'), title), field(t('author.newPage.name'), name, t('author.newPage.nameHint')), field(t('author.newPage.template'), template)] }], function () {
        return { parent: under.read(), title: title.value.trim(), name: name.value.trim(), template: template.value };
      }, { small: true });
    }

    /** pageTarget(title, pages, parent, name, done) -> { parent, name } | null: where a page goes, and by what name */
    function pageTarget(title, pages, parent, name, doneLabel) {
      var under = parentField(pages, parent);
      var named = node('input', { type: 'text', required: true, value: name || '' });
      el.form.querySelector('#dialog-done').textContent = doneLabel || t('author.dialog.done');
      return open(title, [{ label: '', content: [under.el, field(t('author.newPage.name'), named, t('author.newPage.nameHint'))] }], function () {
        return { parent: under.read(), name: named.value.trim() };
      }, { small: true }).then(function (out) {
        el.form.querySelector('#dialog-done').textContent = t('author.dialog.done');
        return out;
      });
    }

    /**
     * text(block) -> the paragraphs of a run of text between components, edited as its title (a first
     * heading) and its lines, each line keeping its look | null
     */
    function text(block) {
      var value = model.cellToValue({ kind: 'richtext', html: block.html || '' });
      // the text between components may hold the page's title (a first-level heading)
      var editor = richEditor(value, t('author.tree.text'), { levels: [1].concat(TEXT_LEVELS), chooseLink: pageLink, shownOf: function (href) { return model.linkShown(href, opts.pages ? opts.pages() : [], opts.fragments ? opts.fragments().files : {}); }, pages: function () { return opts.pages ? opts.pages() : []; } });
      return open(t('author.tree.text'), [{ label: t('author.component.content'), content: [editor.el] }], function () { return editor.read().paragraphs; });
    }

    /**
     * richText(paragraphs, label, { pages, onChange }) -> { el, read }: a rich text field outside a dialog
     * (an item's), with the component fields' headings and links to the given pages.
     */
    function richText(paragraphs, label, options) {
      var pages = options.pages || function () { return []; };
      var shownOf = function (href) { return model.linkShown(href, pages(), {}); };
      var pick = { label: pageLink.label, pick: function (link) { return choosePage(t('author.choose.page'), /^\//.test(link.href) ? link.href : null, pages()).then(function (p) { return p ? { text: p.title, href: p.address } : null; }); } };
      return richEditor({ kind: 'text', paragraphs: paragraphs || [] }, label, { levels: TEXT_LEVELS, chooseLink: pick, shownOf: shownOf, pages: pages, onChange: options.onChange });
    }

    /** confirm(title, message, doneLabel) -> true | null */
    function confirm(title, message, doneLabel) {
      el.form.querySelector('#dialog-done').textContent = doneLabel;
      return open(title, [{ label: '', content: [node('p', { text: message })] }], function () { return true; }, { small: true }).then(function (out) {
        el.form.querySelector('#dialog-done').textContent = t('author.dialog.done');
        return out;
      });
    }

    /** ask(title, label, hint) -> the text the author typed | null */
    function ask(title, label, hint) {
      var input = node('input', { type: 'text', required: true });
      return open(title, [{ label: '', content: [field(label, input, hint)] }], function () { return input.value.trim(); }, { small: true });
    }

    return { text: text, richText: richText, choose: choose, choosePage: choosePage, chooseFragment: chooseFragment, chosen: chosen, tag: tag, component: component, properties: properties, newPage: newPage, pageTarget: pageTarget, confirm: confirm, ask: ask, open: open, node: node, field: field };
  }

  return { create: create };
})());
