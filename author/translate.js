// Translating SeedPage into a language (docs/translating.md): its texts in rows, the languages it
// already speaks beside them, the language's own text typed in each row; saved as it is typed,
// installed in this copy when complete, downloaded to send to the project.
(function () {
  var api = self.SeedPageAuthorApi.createApi(function (url, options) { return fetch(url, options); });
  var shell = self.SeedPageAuthorShell.create({ api: api });
  var model = self.SeedPageAuthorModel;
  var t = shell.t;
  var node = shell.node;
  var $ = function (id) { return document.getElementById(id); };
  var GUIDE = 'https://github.com/concriz-group/seedpage/blob/main/docs/translating.md';
  var NEW = '';
  var PAGE = 150;

  var view = null;
  var shown = PAGE;
  var pending = {};
  var timer = null;

  function names(list) {
    return list.map(function (l) { return node('option', { value: l.tag, text: l.name + ' (' + l.tag + ')' }); });
  }

  function pickList(out) {
    var select = $('translate-language');
    select.textContent = '';
    var asked = new URLSearchParams(location.search).get('lang');
    names(out.shipped.filter(function (l) { return l.tag !== 'en'; }).concat(out.drafts)).forEach(function (o) { select.appendChild(o); });
    select.appendChild(node('option', { value: NEW, text: t('author.translate.new') }));
    var known = Array.prototype.some.call(select.options, function (o) { return o.value === asked; });
    select.value = known ? asked : NEW;
    if (asked && !known) $('code').value = asked;
    $('code-row').hidden = select.value !== NEW;
  }

  function progress() {
    $('progress').textContent = t('author.translate.progress', { done: view.done, total: view.total }) + (view.problems.length ? ' · ' + t('author.translate.problems', { count: view.problems.length }) : '');
    var complete = !view.missing.length && !view.problems.length;
    $('install').hidden = false;
    $('install').disabled = !complete;
    $('install').title = complete ? '' : t('author.translate.notComplete');
  }

  function filters() {
    return { area: $('area').value, text: $('find').value, missing: $('only-missing').checked, problems: $('only-problems').checked };
  }

  function cell(row) {
    var input = node('textarea', { className: 'text translate__input', rows: '1', 'aria-label': row.id, lang: view.tag });
    input.value = row.value;
    if (view.problems.indexOf(row.id) >= 0) input.classList.add('is-wrong');
    input.addEventListener('input', function () {
      row.value = input.value;
      pending[row.id] = input.value;
      clearTimeout(timer);
      timer = setTimeout(save, 800);
    });
    return input;
  }

  // the columns' widths, dragged by the edge of their heading and remembered on this computer
  var WIDTHS_KEY = 'seedpage-translate-widths';
  var widths = (function () {
    try {
      return JSON.parse(localStorage.getItem(WIDTHS_KEY)) || {};
    } catch (e) {
      return {};
    }
  })();
  function applyWidths() {
    var style = $('translate-widths') || document.head.appendChild(node('style', { id: 'translate-widths' }));
    style.textContent = Object.keys(widths).map(function (n) {
      var w = widths[n] + 'px';
      return '#rows td:nth-child(' + n + '), #head th:nth-child(' + n + ') { width: ' + w + '; min-width: ' + w + '; max-width: ' + w + '; }';
    }).join('\n');
  }
  function heading(text, n) {
    var grip = node('span', { className: 'translate__grip', 'aria-hidden': 'true' });
    var th = node('th', {}, [node('span', { text: text }), grip]);
    grip.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      var start = e.clientX;
      var from = th.getBoundingClientRect().width;
      var move = function (ev) {
        widths[n] = Math.max(60, Math.round(from + ev.clientX - start));
        applyWidths();
      };
      var up = function () {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        try { localStorage.setItem(WIDTHS_KEY, JSON.stringify(widths)); } catch (err) { /* kept for this visit only */ }
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
    return th;
  }

  // a cell's whole text copied, to paste into the language being typed
  function copyButton(text) {
    var b = node('button', { type: 'button', className: 'icon-button translate__copy', 'aria-label': t('author.translate.copy'), title: t('author.translate.copy') });
    if (self.SeedPageAuthorIcons) b.appendChild(self.SeedPageAuthorIcons.icon('copy'));
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(text).then(function () { shell.say(t('author.translate.copied')); }, function () { shell.say(t('author.translate.copyFailed'), true); });
    });
    return b;
  }

  function render() {
    var head = $('head');
    head.textContent = '';
    var titles = [t('author.translate.key')].concat(view.languages).concat([view.name + ' (' + view.tag + ')']);
    head.appendChild(node('tr', {}, titles.map(function (title, i) { return heading(title, i + 1); })));
    applyWidths();
    var rows = model.translationShown(view.rows, filters(), view.problems);
    var body = $('rows');
    body.textContent = '';
    rows.slice(0, shown).forEach(function (row) {
      var key = node('td', { className: 'translate__key', title: row.id }, [node('code', { text: row.id }), copyButton(row.id)]);
      if (row.optional) key.appendChild(node('span', { className: 'muted translate__optional', text: t('author.translate.optional') }));
      // a long text is cut in its column: whole on hover, and English's under the box being typed
      var sources = view.languages.map(function (l) { return node('td', { className: 'translate__source', lang: l, title: row.source[l] }, [node('span', { text: row.source[l] }), row.source[l] ? copyButton(row.source[l]) : null]); });
      var typing = node('td', {}, [cell(row), node('p', { className: 'translate__english', lang: 'en', text: row.source.en })]);
      body.appendChild(node('tr', {}, [key].concat(sources).concat([typing])));
    });
    $('more').hidden = rows.length <= shown;
  }

  function open(lang) {
    shell.busy(t('author.translate.loading'));
    return api.translation(lang).then(function (out) {
      view = out;
      shown = PAGE;
      history.replaceState(null, '', '/translate?lang=' + encodeURIComponent(view.tag));
      var area = $('area');
      area.textContent = '';
      area.appendChild(node('option', { value: '', text: t('author.translate.allParts') }));
      model.translationAreas(view.rows).forEach(function (a) { area.appendChild(node('option', { value: a, text: a })); });
      $('download').href = '/seedpage/api/translation/file?lang=' + encodeURIComponent(view.tag);
      $('download').hidden = false;
      $('work').hidden = false;
      progress();
      render();
      shell.idle();
    }).catch(failed);
  }

  function save() {
    var values = pending;
    pending = {};
    if (!view || !Object.keys(values).length) return Promise.resolve();
    return api.saveTranslation({ lang: view.tag, values: values }).then(function (out) {
      view.done = out.done;
      view.missing = out.missing;
      view.problems = out.problems;
      progress();
      shell.say(t('author.translate.saved'));
    }).catch(failed);
  }

  function failed(err) {
    if (err && err.code === 'invalid_language') return shell.say(t('author.translate.invalid'), true);
    if (err && err.code === 'incomplete') return shell.say(t('author.translate.notComplete'), true);
    shell.failed(err);
  }

  function install() {
    clearTimeout(timer);
    save().then(function () {
      return api.installTranslation(view.tag);
    }).then(function () {
      shell.say(t('author.translate.installed', { name: view.name }));
    }).catch(failed);
  }

  shell.start(function () { if (view) render(); }).then(function () {
    document.title = t('author.translate.title');
    $('guide').href = GUIDE;
    $('translate-language').addEventListener('change', function () { $('code-row').hidden = $('translate-language').value !== NEW; });
    $('pick').addEventListener('submit', function (e) {
      e.preventDefault();
      open($('translate-language').value === NEW ? $('code').value.trim() : $('translate-language').value);
    });
    ['area', 'only-missing', 'only-problems'].forEach(function (id) { $(id).addEventListener('change', function () { shown = PAGE; render(); }); });
    $('find').addEventListener('input', function () { shown = PAGE; render(); });
    $('more').addEventListener('click', function () { shown += PAGE; render(); });
    $('install').addEventListener('click', install);
    window.addEventListener('beforeunload', function () { if (Object.keys(pending).length) save(); });
    return api.translationLanguages().then(function (out) {
      pickList(out);
      var asked = new URLSearchParams(location.search).get('lang');
      if (asked) open(asked);
    });
  }).catch(failed);
})();
