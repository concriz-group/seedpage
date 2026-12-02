// The console's AI chat (ai-routes.js): the first time, the steps to get and paste the person's
// own key; then the conversation, the AI's answer as it comes, and each plan with Apply and
// Cancel. Nothing changes the site until the person applies a plan.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorChat = api;
})((function () {
  // tools whose step removes something: the plan says so
  var DELETES = ['remove_component', 'delete_page', 'delete_tag'];

  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var icons = opts.icons;
    var api = opts.api;
    var shell = opts.shell;
    var box = opts.box;
    var ai = null;
    var chat = { shown: [], plans: {}, usage: { cost: 0 } };
    var working = false;
    var draft = '';
    var replacing = false;

    var button = function (text, className, onClick, icon) {
      var b = node('button', { type: 'button', className: className || 'button' }, (icon ? [icons.icon(icon)] : []).concat([node('span', { text: text })]));
      b.addEventListener('click', onClick);
      return b;
    };
    var errorText = function (code) {
      var key = 'author.chat.error.' + code;
      var text = t(key);
      return text === key ? t('author.chat.error.failed') : text;
    };
    var money = function (cost) { return t('author.chat.spent', { cost: (cost || 0).toFixed(2) }); };

    // the provider being set up: the one in use, or the one picked in the list
    var chosen = null;

    // the key: which provider, what it is, where to make it, a field, and Test and save
    function setup() {
      var provider = ai.providers.filter(function (p) { return p.id === (chosen || ai.provider); })[0] || ai.providers[0];
      var picker = node('div', { className: 'chat__providers', role: 'radiogroup', 'aria-label': t('author.chat.provider') }, ai.providers.map(function (p) {
        var b = node('button', { type: 'button', role: 'radio', 'aria-checked': String(p.id === provider.id), className: 'chat__provider' + (p.id === provider.id ? ' is-current' : '') }, [
          node('strong', { text: p.label }),
          node('span', { className: 'muted', text: t('author.chat.providerHint.' + p.id) }),
        ]);
        b.addEventListener('click', function () { chosen = p.id; render(); });
        return b;
      }));
      var input = provider.needsKey ? node('input', { type: 'text', className: 'chat__key', autocomplete: 'off', spellcheck: 'false', 'data-1p-ignore': 'true', 'data-lpignore': 'true', 'aria-label': t('author.chat.keyLabel') }) : null;
      var message = node('p', { className: 'chat__error', role: 'alert' });
      var save = button(t(provider.needsKey ? 'author.chat.save' : 'author.chat.useSignin'), 'button', function () {
        message.textContent = '';
        save.disabled = true;
        shell.busy(t('author.chat.testing'));
        api.ai('save_key', { provider: provider.id, key: input ? input.value : '' }).then(function (next) {
          save.disabled = false;
          ai = next;
          if (!next.ok) {
            shell.idle();
            message.textContent = errorText(next.code);
            return;
          }
          replacing = false;
          chosen = null;
          shell.say(t('author.chat.keyWorks'));
          render();
        }, function (err) { save.disabled = false; shell.failed(err); });
      });
      if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') save.click(); });
      var link = node('a', { href: provider.keyPage, target: '_blank', rel: 'noopener', className: 'button button--quiet' }, [icons.icon('open'), node('span', { text: t(provider.needsKey ? 'author.chat.keyPageLink' : 'author.chat.signinLink') })]);
      var steps = provider.needsKey ? ['step1', 'step2', 'step3'].map(function (n) { return t('author.chat.steps.' + provider.id + '.' + n); }) : [t('author.chat.signin.step1'), t('author.chat.signin.step2')];
      var parts = [
        node('h2', { className: 'chat__heading', text: t('author.chat.setupTitle') }),
        node('p', { text: t('author.chat.setupIntro') }),
        picker,
        node('ol', { className: 'chat__steps' }, steps.map(function (text) { return node('li', { text: text }); })),
        link,
      ];
      if (input) parts.push(node('label', { className: 'chat__label', text: t('author.chat.keyLabel') }), node('div', { className: 'chat__keyrow' }, [input, save]));
      else parts.push(node('div', { className: 'chat__keyrow' }, [save]));
      parts.push(message, node('p', { className: 'muted', text: t('author.chat.cost') }), node('p', { className: 'muted', text: t('author.chat.keyNote') }));
      if (ai.key) parts.push(button(t('author.chat.keepKey'), 'button button--quiet', function () { replacing = false; chosen = null; render(); }));
      return node('div', { className: 'chat__setup' }, parts);
    }

    // the line above the conversation: provider, model, key, new conversation, spending
    function toolbar() {
      var labelOf = function (id) { return (ai.providers.filter(function (p) { return p.id === id; })[0] || { label: id }).label; };
      var providerSelect = node('select', { className: 'chat__model', 'aria-label': t('author.chat.provider') }, ai.saved.map(function (id) {
        var o = node('option', { value: id, text: labelOf(id) });
        if (id === ai.provider) o.selected = true;
        return o;
      }));
      providerSelect.addEventListener('change', function () { api.ai('use', { provider: providerSelect.value }).then(function (next) { ai = next; render(); }, shell.failed); });
      var select = node('select', { className: 'chat__model', 'aria-label': t('author.chat.model') }, ai.models.map(function (m) {
        var o = node('option', { value: m.id, text: m.label });
        if (m.id === ai.model) o.selected = true;
        return o;
      }));
      select.addEventListener('change', function () { api.ai('model', { model: select.value }).then(function (next) { ai = next; }, shell.failed); });
      var keyMenu = [
        node('span', { className: 'muted', text: ai.key.last4 ? t('author.chat.key', { last4: ai.key.last4 }) : t('author.chat.signedIn') }),
        button(t('author.chat.addProvider'), 'button button--quiet', function () { replacing = true; chosen = null; render(); }),
        button(t('author.chat.remove'), 'button button--quiet', function () {
          if (!window.confirm(t('author.chat.removeConfirm'))) return;
          api.ai('remove_key', { provider: ai.provider }).then(function (next) { ai = next; render(); }, shell.failed);
        }),
      ];
      var fresh = button(t('author.chat.newChat'), 'button button--quiet', function () {
        if (chat.shown.length && !window.confirm(t('author.chat.newChatConfirm'))) return;
        api.chatClear().then(function () { chat = { shown: [], plans: {}, usage: { cost: 0 } }; render(); }, shell.failed);
      }, 'plus');
      var spent = node('span', { className: 'chat__spent muted', id: 'chat-spent', text: chat.usage.cost ? money(chat.usage.cost) : '' });
      return node('div', { className: 'chat__toolbar' }, [node('label', { className: 'chat__label', text: t('author.chat.provider') }), providerSelect, node('label', { className: 'chat__label', text: t('author.chat.model') }), select].concat(keyMenu, [spent, fresh]));
    }

    // the AI's **bold** shown bold; everything else as plain text (never as markup)
    function rich(box, text) {
      box.textContent = '';
      String(text).split(/(\*\*[^*\n]+\*\*)/).forEach(function (part) {
        if (/^\*\*[^*\n]+\*\*$/.test(part)) box.appendChild(node('strong', { text: part.slice(2, -2) }));
        else if (part) box.appendChild(document.createTextNode(part));
      });
    }

    function bubble(role, text) {
      var body = node('div', { className: 'chat__text' });
      body.dataset.raw = text;
      rich(body, text);
      return node('div', { className: 'chat__message chat__message--' + role }, [node('span', { className: 'chat__who', text: t('author.chat.' + (role === 'person' ? 'you' : 'ai')) }), body]);
    }

    function stepLine(step, result) {
      var li = node('li', { className: 'chat__step' + (DELETES.indexOf(step.tool) >= 0 ? ' chat__step--deletes' : '') });
      if (DELETES.indexOf(step.tool) >= 0) li.appendChild(node('strong', { className: 'chat__deletes', text: t('author.chat.deletes') }));
      li.appendChild(node('span', { text: step.says }));
      if (result) {
        li.appendChild(node('span', { className: 'chat__result ' + (result.ok ? 'is-ok' : 'is-failed'), text: result.ok ? t('author.chat.stepOk') : t('author.chat.stepFailed') + ' ' + (result.error || '') }));
        // a link to what the step made or changed; a page it deleted is gone
        if (result.ok && result.address && result.address.indexOf('/') === 0 && DELETES.indexOf(step.tool) < 0) {
          var open = node('a', { href: self.SeedPageAuthorModel.editorUrl('page', result.address), className: 'chat__open', text: result.address });
          li.appendChild(open);
        }
      }
      return li;
    }

    function planCard(plan) {
      var steps = node('ol', { className: 'chat__plan-steps' }, plan.steps.map(function (step, i) { return stepLine(step, plan.results && plan.results[i]); }));
      var footer = node('div', { className: 'chat__plan-actions' });
      if (plan.state === 'proposed') {
        footer.appendChild(button(t('author.chat.cancel'), 'button button--quiet', function () {
          api.chatCancel(plan.id).then(load, shell.failed);
        }));
        footer.appendChild(button(t('author.chat.apply'), 'button', function () { applyPlan(plan, card); }, 'check'));
      } else footer.appendChild(node('span', { className: 'muted', text: t('author.chat.' + plan.state) }));
      var card = node('div', { className: 'chat__plan', 'data-plan': plan.id }, [node('span', { className: 'chat__who', text: t('author.chat.planTitle') }), node('p', { className: 'chat__plan-summary', text: plan.summary }), steps, footer]);
      return card;
    }

    function conversation() {
      var list = node('div', { className: 'chat__messages', id: 'chat-messages', 'aria-live': 'polite' });
      if (!chat.shown.length) list.appendChild(node('p', { className: 'chat__empty muted', text: t('author.chat.empty') }));
      chat.shown.forEach(function (m) {
        if (m.role === 'plan' && chat.plans[m.id]) list.appendChild(planCard(chat.plans[m.id]));
        else if (m.role === 'person' || m.role === 'ai') list.appendChild(bubble(m.role, m.text));
      });
      return list;
    }

    function composer() {
      var input = node('textarea', { className: 'chat__input', rows: '3', placeholder: t('author.chat.placeholder'), 'aria-label': t('author.chat.placeholder') });
      input.value = draft;
      input.disabled = working;
      input.addEventListener('input', function () { draft = input.value; });
      var send = button(t('author.chat.send'), 'button', function () {
        var text = input.value.trim();
        if (!text || working) return;
        draft = '';
        sendMessage(text);
      });
      send.disabled = working;
      // Enter sends, Shift+Enter makes a new line
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send.click(); } });
      return node('div', { className: 'chat__composer' }, [input, send]);
    }

    function render() {
      box.textContent = '';
      if (!ai) return;
      if (!ai.key || replacing) {
        box.appendChild(node('div', { className: 'chat' }, [setup()]));
        return;
      }
      box.appendChild(node('div', { className: 'chat' }, [toolbar(), conversation(), composer()]));
      var list = document.getElementById('chat-messages');
      if (list) list.scrollTop = list.scrollHeight;
    }

    // the AI's answer as it comes: its words, what it reads, a plan, steps, failures
    function live(onPlanChanged) {
      var list = document.getElementById('chat-messages');
      var empty = list.querySelector('.chat__empty');
      if (empty) empty.remove();
      var current = null;
      var status = node('p', { className: 'chat__status muted', text: t('author.chat.thinking') });
      list.appendChild(status);
      var scroll = function () { list.scrollTop = list.scrollHeight; };
      return function (event) {
        if (event.type === 'text') {
          if (!current) {
            current = bubble('ai', '');
            list.insertBefore(current, status);
          }
          var body = current.querySelector('.chat__text');
          body.dataset.raw += event.text;
          rich(body, body.dataset.raw);
        } else if (event.type === 'reading') {
          status.textContent = t('author.chat.reading', { what: (event.args && event.args.address) || (event.args && event.args.name) || t('author.chat.readingSite') });
        } else if (event.type === 'plan') {
          chat.plans[event.plan.id] = event.plan;
          list.insertBefore(planCard(event.plan), status);
          current = null;
        } else if (event.type === 'step' && onPlanChanged) {
          onPlanChanged(event);
        } else if (event.type === 'usage') {
          var spent = document.getElementById('chat-spent');
          if (spent && event.cost) spent.textContent = money(event.cost);
        } else if (event.type === 'error') {
          list.insertBefore(node('p', { className: 'chat__error', role: 'alert', text: errorText(event.code) }), status);
        } else if (event.type === 'done') {
          status.remove();
        }
        scroll();
      };
    }

    function finish() {
      working = false;
      return load();
    }

    function sendMessage(text) {
      working = true;
      render();
      var list = document.getElementById('chat-messages');
      list.appendChild(bubble('person', text));
      api.chatSend({ message: text, address: opts.openAddress() }, live(null)).then(finish, function (err) { working = false; shell.failed(err); render(); });
    }

    function applyPlan(plan, card) {
      working = true;
      card.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
      var steps = card.querySelectorAll('.chat__step');
      api.chatApply(plan.id, live(function (event) {
        var step = steps[event.index];
        if (step) step.replaceWith(stepLine(plan.steps[event.index], event));
        steps = card.querySelectorAll('.chat__step');
      })).then(function () {
        opts.onChanged();
        return finish();
      }, function (err) { working = false; shell.failed(err); });
    }

    function load() {
      return Promise.all([api.ai(), api.chatView()]).then(function (both) {
        ai = both[0];
        chat = both[1];
        render();
      }, shell.failed);
    }

    return {
      /** load(): reads the settings and the conversation and shows them */
      load: load,
    };
  }

  return { create: create };
})());
