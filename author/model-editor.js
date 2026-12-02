// A content model edited in the console (specs/037-content-types): its name and labels, the
// template of its pages, its fields with their types, and its channels (the pages its items
// hang under). Saving says first what it does to the items written already.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorModelEditor = api;
})((function () {
  var TYPES = ['text', 'richtext', 'image', 'link', 'date', 'datetime', 'number', 'boolean', 'option', 'tags', 'item'];
  var ROLES = ['title', 'description', 'image', 'date', 'tags'];

  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var api = opts.api;
    var model = opts.model;
    var shell = opts.shell;
    var dialogs = opts.dialogs;
    var box = opts.editor;
    var site = null;
    var form = null;
    var dirty = false;
    var closed = function () {};

    var touch = function () { dirty = true; };
    // the site's languages, each with the label a model or field shows in it; the main one's is also its label in any other
    var tags = function () { return (site.languages || []).map(function (l) { return l.tag.toLowerCase(); }); };
    var labelOf = function (thing) { return thing.labels[tags()[0]] || thing.label || ''; };

    function labelled(text, input, hint) {
      return node('label', { className: 'field' }, [node('span', { className: 'field__label', text: text }), input, hint ? node('span', { className: 'field__hint', text: hint }) : null]);
    }
    function textInput(value, onInput, attrs) {
      var input = node('input', Object.assign({ type: 'text' }, attrs || {}));
      input.value = value || '';
      input.addEventListener('input', function () { onInput(input.value); touch(); });
      return input;
    }
    function select(choices, value, onChange) {
      var s = node('select');
      choices.forEach(function (c) { s.appendChild(node('option', { value: c[0], text: c[1] })); });
      s.value = value === null || value === undefined ? '' : String(value);
      s.addEventListener('change', function () { onChange(s.value); touch(); });
      return s;
    }
    function button(text, onClick, className) {
      var b = node('button', { type: 'button', className: className || 'button button--quiet', text: text });
      b.addEventListener('click', onClick);
      return b;
    }
    /** labelInputs(thing, text, onMain) -> an input per language; onMain(value) when the main language's changes */
    function labelInputs(thing, text, onMain) {
      var all = tags();
      return all.map(function (tag, i) {
        var input = textInput(i === 0 ? labelOf(thing) : thing.labels[tag], function (v) {
          if (v) thing.labels[tag] = v;
          else delete thing.labels[tag];
          if (i === 0) {
            thing.label = v;
            if (onMain) onMain(v);
          }
        }, i ? { placeholder: labelOf(thing) } : {});
        return labelled(all.length > 1 ? t('author.model.labelIn', { language: tag }) : text, input);
      });
    }
    var check = function (input, text) { return node('label', { className: 'model__check' }, [input, node('span', { text: text })]); };

    // ---- the parts of the form ----

    function general() {
      var parts = [];
      var name = null;
      if (form.created) {
        name = textInput(form.name, function (v) { form.name = v.trim().toLowerCase(); form.named = true; }, { id: 'model-name', pattern: '[a-z][a-z0-9-]*' });
        parts.push(labelled(t('author.model.name'), name, t('author.model.nameHint')));
      }
      parts = parts.concat(labelInputs(form, t('author.model.label'), function (v) {
        // a new model's name follows its label until it is written by hand
        if (form.created && !form.named && name) {
          form.name = model.fieldName(v).replace(/_/g, '-');
          name.value = form.name;
        }
      }));
      var templates = (site.templates || []).map(function (tp) { return [tp.name, tp.label || tp.name]; });
      // a new type gets a template of its own that shows its fields, unless another is chosen
      var none = form.created ? [['', t('author.model.ownTemplate')]] : [['', '—']];
      parts.push(labelled(t('author.model.template'), select(none.concat(templates), form.template, function (v) { form.template = v; }), t(form.created ? 'author.model.ownTemplateHint' : 'author.model.templateHint')));
      return node('fieldset', { className: 'model__part' }, [node('legend', { text: t('author.model.general') })].concat(parts));
    }

    function fieldRow(field, i) {
      var name = textInput(field.name, function (v) { field.name = v.trim().toLowerCase(); field.named = true; }, { 'aria-label': t('author.model.fieldName') });
      var labels = labelInputs(field, t('author.model.fieldLabel'), function (v) {
        // a new field's name follows its label until it is written by hand
        if (!field.from && !field.named) {
          field.name = model.fieldName(v);
          name.value = field.name;
        }
      });
      var options = textInput((field.options || []).join(', '), function (v) { field.options = v.split(',').map(function (o) { return o.trim(); }).filter(Boolean); }, { placeholder: t('author.model.optionsHint') });
      var optionsBox = labelled(t('author.model.options'), options);
      optionsBox.hidden = field.type !== 'option';
      // an item field names the model of the items it points at (this one's too)
      var targets = (site.models || []).map(function (m) { return [m.name, m.label]; });
      if (form.created) targets.push([form.name, labelOf(form) || form.name]);
      var target = select([['', '—']].concat(targets), field.type === 'item' ? field.options[0] : '', function (v) { field.options = v ? [v] : []; });
      var targetBox = labelled(t('author.model.target'), target);
      targetBox.hidden = field.type !== 'item';
      var type = select(TYPES.map(function (k) { return [k, t('author.model.type.' + k)]; }), field.type, function (v) {
        field.type = v;
        optionsBox.hidden = v !== 'option';
        targetBox.hidden = v !== 'item';
        field.options = v === 'item' ? (target.value ? [target.value] : []) : v === 'option' ? options.value.split(',').map(function (o) { return o.trim(); }).filter(Boolean) : [];
      });
      var required = node('input', { type: 'checkbox' });
      required.checked = Boolean(field.required);
      required.addEventListener('change', function () { field.required = required.checked; touch(); });
      var translated = select([['', t('author.model.translatedDefault')], ['yes', t('author.content.yes')], ['no', t('author.content.no')]], field.translated === null || field.translated === undefined ? '' : field.translated ? 'yes' : 'no', function (v) { field.translated = v === '' ? null : v === 'yes'; });
      var moves = node('div', { className: 'model__moves' }, [
        button('↑', function () { move(i, -1); }),
        button('↓', function () { move(i, 1); }),
        button(t('author.model.removeField'), function () { form.fields.splice(i, 1); touch(); draw(); }),
      ]);
      moves.children[0].disabled = i === 0;
      moves.children[1].disabled = i === form.fields.length - 1;
      moves.children[0].setAttribute('aria-label', t('author.model.up'));
      moves.children[1].setAttribute('aria-label', t('author.model.down'));
      return node('div', { className: 'model__field' }, [
        node('div', { className: 'model__row' }, [labels[0], labelled(t('author.model.fieldName'), name, field.from && field.from !== field.name ? t('author.model.renamed', { from: field.from }) : ''), labelled(t('author.model.fieldType'), type)]),
        labels.length > 1 ? node('div', { className: 'model__row' }, labels.slice(1)) : null,
        node('div', { className: 'model__row' }, [check(required, t('author.model.required')), labels.length > 1 ? labelled(t('author.model.translated'), translated) : null, optionsBox, targetBox]),
        moves,
      ]);
    }

    function move(i, by) {
      var to = i + by;
      if (to < 0 || to >= form.fields.length) return;
      var f = form.fields.splice(i, 1)[0];
      form.fields.splice(to, 0, f);
      touch();
      draw();
    }

    function fields() {
      var add = button(t('author.model.addField'), function () {
        form.fields.push({ name: '', from: null, type: 'text', label: '', labels: {}, required: false, translated: null, options: [] });
        touch();
        draw();
      });
      return node('fieldset', { className: 'model__part' }, [node('legend', { text: t('author.model.fields') })].concat(form.fields.map(fieldRow), [add]));
    }

    function roles() {
      var choices = [['', '—']].concat(form.fields.filter(function (f) { return f.name; }).map(function (f) { return [f.name, f.label || f.name]; }));
      var parts = ROLES.map(function (role) {
        return labelled(t('author.model.role.' + role), select(choices, form.roles[role], function (v) { form.roles[role] = v || null; }));
      });
      return node('fieldset', { className: 'model__part' }, [node('legend', { text: t('author.model.roles') }), node('p', { className: 'field__hint', text: t('author.model.rolesHint') })].concat(parts));
    }

    function channels() {
      var main = (site.languages || [])[0];
      var pages = (site.pages || []).filter(function (p) { return !main || p.language === main.tag; }).map(function (p) {
        var local = String(p.local || p.address).replace(/^\/+|\/+$/g, '');
        return [local, (p.title || p.name) + ' (' + p.address + ')'];
      });
      var rows = form.channels.map(function (c, i) {
        var canonical = node('input', { type: 'radio', name: 'model-canonical' });
        canonical.checked = Boolean(c.canonical);
        canonical.addEventListener('change', function () { form.channels.forEach(function (d) { d.canonical = d === c; }); touch(); });
        var parent = c.site ? textInput(c.parent, function (v) { c.parent = v; }, { placeholder: t('author.model.parentPath') }) : select([['', '—']].concat(pages), c.parent, function (v) { c.parent = v; });
        return node('div', { className: 'model__row model__channel' }, [
          labelled(t('author.model.site'), textInput(c.site, function (v) { var was = Boolean(c.site); c.site = v.trim(); if (was !== Boolean(c.site)) draw(); }, { placeholder: t('author.model.thisSite') })),
          labelled(t('author.model.parent'), parent),
          check(canonical, t('author.model.canonical')),
          button(t('author.model.removeChannel'), function () { form.channels.splice(i, 1); touch(); draw(); }),
        ]);
      });
      var add = button(t('author.model.addChannel'), function () {
        form.channels.push({ site: '', parent: '', canonical: !form.channels.length });
        touch();
        draw();
      });
      return node('fieldset', { className: 'model__part' }, [node('legend', { text: t('author.model.channels') }), node('p', { className: 'field__hint', text: t('author.model.channelsHint') })].concat(rows, [add]));
    }

    function draw() {
      box.textContent = '';
      var title = form.created ? t('author.model.new') : t('author.model.edit', { model: labelOf(form) || form.name });
      var actions = [button(t('author.model.save'), save, 'button'), button(t('author.model.cancel'), cancel)];
      if (!form.created) actions.push(button(t('author.model.delete'), remove));
      box.appendChild(node('div', { className: 'data__head' }, [node('h2', { className: 'data__title', text: title })]));
      box.appendChild(node('form', { className: 'content__form model' }, [general(), fields(), roles(), channels(), node('div', { className: 'model__actions' }, actions)]));
    }

    // ---- saving ----

    function payload() {
      return {
        label: labelOf(form),
        labels: form.labels,
        template: form.template,
        roles: form.roles,
        fields: form.fields.map(function (f) { return { name: f.name, from: f.from, type: f.type, label: labelOf(f), labels: f.labels, required: f.required, translated: f.translated, options: f.options }; }),
        channels: form.channels.map(function (c) { return { site: c.site, parent: c.parent, canonical: c.canonical }; }),
      };
    }

    // what the save does to the items written already, said before it is done
    function agreed(body) {
      if (form.created) return Promise.resolve(true);
      return api.modelImpact(form.name, body).then(function (impact) {
        var lines = model.modelChanges(impact);
        if (!lines.length) return true;
        var text = lines.map(function (l) { return t('author.model.impact.' + l[0], { field: l[1], count: l[2] }); }).join(' ');
        return dialogs.confirm(t('author.model.impactTitle'), text, t('author.model.save'));
      });
    }

    function save() {
      var body = payload();
      agreed(body).then(function (yes) {
        if (!yes) return;
        shell.busy(t('author.saving'));
        return api.saveModel({ name: form.name, created: form.created, model: body, newTemplate: Boolean(form.created && !form.template) }).then(function (done) {
          dirty = false;
          shell.say(done.allowed && done.allowed.length ? t('author.model.savedAllowed', { templates: done.allowed.join(', ') }) : form.created && !form.template ? t('author.model.savedOwnTemplate', { template: done.template }) : t('author.saved'));
          closed(done.name, true);
        });
      }).catch(function (err) {
        var d = err.details || {};
        if (t('author.model.error.' + err.code) !== 'author.model.error.' + err.code) shell.say(t('author.model.error.' + err.code, d), true);
        else shell.failed(err);
      });
    }

    function cancel() {
      leave().then(function (yes) {
        if (!yes) return;
        dirty = false;
        closed(form.created ? null : form.name, false);
      });
    }

    function remove() {
      dialogs.confirm(t('author.model.deleteTitle'), t('author.model.deleteText', { model: labelOf(form) || form.name }), t('author.model.delete')).then(function (yes) {
        if (!yes) return;
        shell.busy(t('author.saving'));
        api.deleteModel({ name: form.name }).then(function () {
          dirty = false;
          shell.say(t('author.saved'));
          closed(null, true);
        }, function (err) {
          if (err.code === 'model_has_items') shell.say(t('author.model.error.model_has_items', err.details || {}), true);
          else shell.failed(err);
        });
      });
    }

    function leave() {
      if (!dirty) return Promise.resolve(true);
      return dialogs.confirm(t('author.data.unsavedTitle'), t('author.model.unsaved'), t('author.data.discard'));
    }

    return {
      /** open(site, info | null, onClose(name, saved)): the form of a model, or of a new one */
      open: function (current, info, onClose) {
        site = current;
        closed = onClose;
        form = model.modelForm(info, '');
        dirty = Boolean(form.created);
        draw();
      },
      dirty: function () { return dirty; },
      leave: leave,
    };
  }

  return { create: create, TYPES: TYPES };
})());
