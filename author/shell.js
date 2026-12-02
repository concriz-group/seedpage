// What every screen of the author interface shares: its texts in the author's language,
// the status line, and the user menu (preferences: the interface's language, the advanced options).
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorShell = api;
})((function () {
  var LANG_KEY = 'seedpage-author-language';
  var ADVANCED_KEY = 'seedpage-author-advanced';

  function create(opts) {
    var api = opts.api;
    var state = { texts: {}, lang: 'en', languages: [{ tag: 'en', name: 'English' }] };
    var $ = function (id) { return document.getElementById(id); };

    var t = function (key, params) {
      var text = state.texts[key] === undefined ? key : state.texts[key];
      // a text with plural forms ({ one, other }) by the count it is given
      if (text && typeof text === 'object') text = text[new Intl.PluralRules(state.lang).select(Number(params && params.count))] || text.other;
      return String(text).replace(/\{(\w+)\}/g, function (whole, name) { return params && params[name] !== undefined ? params[name] : whole; });
    };

    var node = function (tag, attrs, children) {
      var n = document.createElement(tag);
      Object.keys(attrs || {}).forEach(function (k) {
        if (k === 'text') n.textContent = attrs[k];
        else if (k === 'className') n.className = attrs[k];
        else n.setAttribute(k, attrs[k]);
      });
      (children || []).forEach(function (c) { if (c) n.appendChild(c); });
      return n;
    };

    function stored() {
      try {
        return localStorage.getItem(LANG_KEY);
      } catch (e) {
        return null;
      }
    }

    // the advanced options (templates, the grid, the raw Doc and Sheet, external agents):
    // off by default, kept on this computer; html.is-advanced shows what carries data-advanced
    function advanced() {
      try {
        return localStorage.getItem(ADVANCED_KEY) === 'on';
      } catch (e) {
        return document.documentElement.classList.contains('is-advanced');
      }
    }
    function setAdvanced(on) {
      try {
        if (on) localStorage.setItem(ADVANCED_KEY, 'on');
        else localStorage.removeItem(ADVANCED_KEY);
      } catch (e) {
        // the choice is only kept for this visit
      }
      document.documentElement.classList.toggle('is-advanced', on);
    }
    document.documentElement.classList.toggle('is-advanced', advanced());

    function translate() {
      document.documentElement.lang = state.lang;
      // an element with an icon keeps it: its text goes in a span of its own
      Array.prototype.forEach.call(document.querySelectorAll('[data-text]'), function (n) {
        if (!n.hasAttribute('data-icon')) return (n.textContent = t(n.getAttribute('data-text')));
        var label = n.querySelector(':scope > .label') || n.appendChild(node('span', { className: 'label' }));
        label.textContent = t(n.getAttribute('data-text'));
        // its name on hover too, where only the icon shows (the side panel's tabs)
        n.title = label.textContent;
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-label]'), function (n) { n.setAttribute('aria-label', t(n.getAttribute('data-label'))); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-title]'), function (n) { n.setAttribute('title', t(n.getAttribute('data-title'))); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-placeholder]'), function (n) { n.setAttribute('placeholder', t(n.getAttribute('data-placeholder'))); });
    }

    function loadTexts(lang) {
      return api.texts(lang).then(function (texts) {
        state.texts = texts.messages;
        state.lang = texts.lang;
        // the languages SeedPage is translated into, from its catalogs
        if (texts.languages) state.languages = texts.languages;
        translate();
      });
    }

    var timer = null;
    function say(text, error) {
      var box = $('status');
      box.textContent = text;
      box.classList.remove('is-busy');
      document.body.removeAttribute('aria-busy');
      box.classList.toggle('is-error', Boolean(error));
      box.classList.add('is-shown');
      clearTimeout(timer);
      timer = setTimeout(function () { box.classList.remove('is-shown'); }, error ? 6000 : 2500);
    }
    // a message that stays until the work it names is done (loading through Drive takes a while)
    // turning, the actions held, the pointer waiting: the author sees the work is going on
    function busy(text) {
      say(text);
      clearTimeout(timer);
      $('status').classList.add('is-busy');
      document.body.setAttribute('aria-busy', 'true');
    }
    function idle() {
      $('status').classList.remove('is-shown', 'is-busy');
      document.body.removeAttribute('aria-busy');
    }
    function failed(err) {
      if (err.code === 'signed_out') {
        location.href = '/seedpage/sites?signed_out=1';
        return;
      }
      var key = 'author.error.' + (err.code || 'failed');
      say(t(key) === key ? t('author.error.failed') : t(key, err.details || {}), true);
    }

    /** A button that opens a menu under it; a click elsewhere closes it. */
    function dropdown(button, menu) {
      var close = function () {
        menu.hidden = true;
        button.setAttribute('aria-expanded', 'false');
      };
      button.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = menu.hidden;
        Array.prototype.forEach.call(document.querySelectorAll('.menu'), function (m) { m.hidden = true; });
        menu.hidden = !open;
        button.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      menu.addEventListener('click', function (e) { if (e.target.closest('.menu__item')) close(); });
      document.addEventListener('click', function (e) { if (!menu.contains(e.target)) close(); });
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || menu.hidden) return;
        close();
        button.focus();
      });
      return close;
    }

    /** menuItem(label, icon, onClick) -> a row of a menu */
    function menuItem(label, iconName, onClick) {
      var b = node('button', { type: 'button', className: 'menu__item', role: 'menuitem' });
      if (iconName && self.SeedPageAuthorIcons) b.appendChild(self.SeedPageAuthorIcons.icon(iconName));
      b.appendChild(node('span', { text: label }));
      b.addEventListener('click', onClick);
      return b;
    }

    /** The user menu in the top bar: preferences (the interface's language). onLanguage() runs after a change. */
    function userMenu(onLanguage) {
      var menu = $('user-menu');
      var picker = node('select', { id: 'language', className: 'menu__select' }, state.languages.map(function (l) {
        var o = node('option', { value: l.tag, text: l.name });
        o.selected = state.lang.toLowerCase().indexOf(l.tag.toLowerCase().slice(0, 2)) === 0;
        return o;
      }));
      menu.textContent = '';
      menu.appendChild(node('p', { className: 'menu__title', text: t('author.user.preferences') }));
      menu.appendChild(node('label', { className: 'menu__label', for: 'language', text: t('author.language') }));
      menu.appendChild(picker);
      var box = node('input', { type: 'checkbox', id: 'advanced' });
      box.checked = advanced();
      menu.appendChild(node('label', { className: 'menu__check', for: 'advanced' }, [box, node('span', { text: t('author.user.advanced') })]));
      box.addEventListener('click', function (e) { e.stopPropagation(); });
      box.addEventListener('change', function () {
        setAdvanced(box.checked);
        if (onLanguage) onLanguage();
      });
      picker.addEventListener('click', function (e) { e.stopPropagation(); });
      picker.addEventListener('change', function () {
        try {
          localStorage.setItem(LANG_KEY, picker.value);
        } catch (err) {
          // the choice is only kept for this visit
        }
        loadTexts(picker.value).then(function () {
          userMenu(onLanguage);
          if (onLanguage) onLanguage();
        });
      });
    }

    /** start() -> the texts in the author's language, then the user menu */
    function start(onLanguage) {
      if (self.SeedPageAuthorIcons) self.SeedPageAuthorIcons.paint();
      if ($('user')) dropdown($('user'), $('user-menu'));
      return loadTexts(stored() || navigator.language || 'en').then(function () { userMenu(onLanguage); });
    }

    // the interface's own places (console, editors) in this tab, as one site the browser goes back through;
    // with Cmd or Ctrl held, in a tab of their own
    function go(url) {
      var e = window.event;
      if (e && (e.metaKey || e.ctrlKey)) window.open(url, '_blank');
      else location.assign(url);
    }
    return { go: go, t: t, node: node, translate: translate, say: say, busy: busy, idle: idle, failed: failed, start: start, dropdown: dropdown, menuItem: menuItem, advanced: advanced, state: state };
  }

  return { create: create };
})());
