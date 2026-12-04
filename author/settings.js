// The site's settings in the console: the keys of conf/site as a form, saved by what changed.
// Taking a language out of the site while it still has pages asks first: they stop being published.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorSettings = api;
})((function () {
  var MODES = ['simple', 'nested'];

  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var model = opts.model;
    var box = opts.box;
    var inputs = {};
    var languages = [];
    var site = null;

    var nameOf = function (tag) {
      try {
        var name = new Intl.DisplayNames([tag], { type: 'language' }).of(tag);
        return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
      } catch (e) {
        return tag;
      }
    };
    var uid = 0;
    var field = function (key, input, hint) {
      uid += 1;
      input.id = 'setting-' + uid;
      inputs[key] = input;
      return node('div', { className: 'field' }, [node('label', { className: 'field__label', for: input.id, text: t('author.settings.' + key) }), input, hint ? node('span', { className: 'field__hint', text: hint }) : null]);
    };
    // an empty key keeps its default, shown in the empty field
    var defaults = function () {
      var main = site.languages[0];
      return { name: site.name, title_template: '{title} · {site}', default_language: 'en', theme: 'base', home_page: site.languages.length > 1 ? main.prefix : '/' };
    };
    var text = function (key, type, hint) {
      var input = node('input', { type: type || 'text', value: site.settings.values[key] || '', placeholder: defaults()[key] || '' });
      return field(key, input, hint);
    };
    var group = function (title, fields) {
      return node('fieldset', { className: 'settings__group' }, [node('legend', { className: 'settings__legend', text: title })].concat(fields));
    };

    // the other languages: one row each, with its name; a tag added below
    function languageRows() {
      var list = node('ul', { className: 'settings__languages' });
      var draw = function () {
        list.textContent = '';
        languages.forEach(function (tag, i) {
          var remove = node('button', { type: 'button', className: 'icon-button', 'aria-label': t('author.settings.removeLanguage', { name: nameOf(tag) }) }, [opts.icons.icon('close')]);
          remove.addEventListener('click', function () { languages.splice(i, 1); draw(); });
          list.appendChild(node('li', { className: 'settings__language' }, [node('span', { text: nameOf(tag) }), node('span', { className: 'muted', text: tag }), remove]));
        });
      };
      var tag = node('input', { type: 'text', placeholder: 'es, fr, pt-BR', 'aria-label': t('author.settings.languageTag') });
      var add = node('button', { type: 'button', className: 'button button--quiet', text: t('author.settings.addLanguage') });
      var adding = function () {
        model.languageList(tag.value).forEach(function (x) { if (languages.indexOf(x) < 0) languages.push(x); });
        tag.value = '';
        draw();
      };
      add.addEventListener('click', adding);
      tag.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); adding(); } });
      draw();
      return node('div', { className: 'field' }, [node('span', { className: 'field__label', text: t('author.settings.other_languages') }), list, node('div', { className: 'settings__add' }, [tag, add]), node('span', { className: 'field__hint', text: t('author.settings.otherLanguagesHint') })]);
    }

    function read() {
      var out = {};
      Object.keys(inputs).forEach(function (key) { out[key] = inputs[key].value; });
      out.other_languages = languages.join(', ');
      return out;
    }

    // where the site is published, or that it is not online yet; the button opens the Publish panel
    // on the host choice, where the choice is made and kept by publishing. Hidden, as the Publish
    // button is, where this service does not publish.
    function publishingGroup() {
      var publishing = opts.publishing;
      var line = node('p', { className: 'settings__publishing', text: '' });
      var buttons = node('div', { className: 'settings__add' });
      var fill = function () {
        publishing.state().then(function (state) {
          var shown = model.publishingLine(state);
          var params = Object.assign({}, shown.params, shown.params.host ? { host: t('author.publish.host.' + shown.params.host) } : {});
          line.textContent = t(shown.key, params);
          buttons.textContent = '';
          var choose = node('button', { type: 'button', className: 'button button--quiet', text: t(shown.action) });
          choose.addEventListener('click', publishing.choose);
          buttons.appendChild(choose);
          if (state.cloudflare && state.cloudflare.connected) {
            var forget = node('button', { type: 'button', className: 'button button--quiet', text: t('author.publish.forgetToken') });
            forget.addEventListener('click', function () { publishing.forget().then(fill); });
            buttons.appendChild(forget);
          }
        }).catch(function () { section.hidden = true; });
      };
      var section = group(t('author.settings.publishing'), [line, buttons]);
      fill();
      return section;
    }

    var advancedOnly = function (el) { el.setAttribute('data-advanced', ''); return el; };

    function render(current) {
      site = current;
      inputs = {};
      languages = model.languageList(site.settings.values.other_languages);
      var mode = node('select', {}, MODES.map(function (m) {
        var o = node('option', { value: m, text: t('author.settings.mode.' + m) });
        o.selected = m === (site.settings.values.container_mode || 'simple').toLowerCase();
        return o;
      }));
      // empty is the default, yes: an unchanged form changes nothing
      function yesNo(key) {
        var said = ['no', 'off', 'false', '0'].indexOf((site.settings.values[key] || '').toLowerCase()) >= 0 ? 'no' : '';
        return node('select', {}, ['', 'no'].map(function (v) {
          var o = node('option', { value: v, text: t('author.settings.yesNo.' + (v || 'yes')) });
          o.selected = v === said;
          return o;
        }));
      }
      box.textContent = '';
      box.appendChild(node('form', { className: 'settings' }, [
        group(t('author.settings.general'), [text('name'), text('domain', 'url', t('author.settings.domainHint')), text('title_template', 'text', t('author.settings.titleTemplateHint'))]),
        opts.publishing ? publishingGroup() : null,
        group(t('author.settings.languages'), [text('default_language', 'text', t('author.settings.defaultLanguageHint')), languageRows(), text('home_page', 'text', t('author.settings.homePageHint'))]),
        group(t('author.settings.searchEngines'), [field('generator', yesNo('generator'), t('author.settings.generatorHint')), field('llms_txt', yesNo('llms_txt'), t('author.settings.llmsTxtHint')), text('nofollow_links', 'text', t('author.settings.nofollowLinksHint')), text('sponsored_links', 'text', t('author.settings.sponsoredLinksHint'))]),
        group(t('author.settings.look'), [text('theme'), text('logo', 'text', t('author.settings.logoHint')), text('default_og_image', 'text', t('author.settings.ogImageHint'))]),
        advancedOnly(group(t('author.settings.advanced'), [field('container_mode', mode, t('author.settings.containerModeHint'))])),
      ]));
    }

    /** save() -> promise: what changed, written, after asking when a language with pages leaves */
    function save() {
      var after = read();
      var changes = model.settingsChanges(site.settings.values, after);
      if (!Object.keys(changes).length) return Promise.resolve(false);
      var leaving = model.languagesLeaving(site.settings.values, after, site.pages);
      var asked = leaving.length
        ? opts.dialogs.confirm(t('author.settings.title'), leaving.map(function (l) { return t('author.settings.languageLeaving', { name: nameOf(l.tag), count: l.pages }); }).join(' '), t('author.settings.save'))
        : Promise.resolve(true);
      return asked.then(function (yes) {
        if (!yes) return false;
        return opts.api.siteSettings({ values: changes }).then(function () { return true; });
      });
    }

    return { render: render, save: save };
  }

  return { create: create };
})());
