// AI agents in the console: whether they may use SeedPage's MCP server, its key, and what to paste
// in each agent to connect it (model.agentSetups). The person's own agent does the work; SeedPage
// only offers it the console's operations.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorAgents = api;
})((function () {
  var AGENTS = ['claude-code', 'claude-desktop', 'codex', 'gemini', 'antigravity', 'http'];

  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var icons = opts.icons;
    var api = opts.api;
    var model = opts.model;
    var shell = opts.shell;
    var box = opts.box;
    var state = null;
    var chosen = AGENTS[0];
    var keyShown = false;

    var copy = function (text) {
      var b = node('button', { type: 'button', className: 'button button--quiet' }, [icons.icon('copy'), node('span', { text: t('author.agents.copy') })]);
      b.addEventListener('click', function () {
        navigator.clipboard.writeText(text).then(function () { shell.say(t('author.agents.copied')); }, shell.failed);
      });
      return b;
    };
    var act = function (action) {
      shell.busy(t('author.saving'));
      api.agents(action).then(function (next) { state = next; render(); shell.say(t('author.saved')); }, shell.failed);
    };

    function switchRow() {
      var toggle = node('button', { type: 'button', className: state.on ? 'button button--quiet' : 'button' }, [icons.icon('power'), node('span', { text: t(state.on ? 'author.agents.turnOff' : 'author.agents.turnOn') })]);
      toggle.addEventListener('click', function () { act(state.on ? 'off' : 'on'); });
      return node('div', { className: 'agents__switch' }, [
        node('span', { className: 'agents__state' + (state.on ? ' is-on' : '') }, [node('span', { className: 'agents__dot', 'aria-hidden': 'true' }), node('strong', { text: t(state.on ? 'author.agents.on' : 'author.agents.off') })]),
        toggle,
      ]);
    }

    function keyRow() {
      var shownKey = keyShown ? state.key : state.key.replace(/./g, '•');
      var show = node('button', { type: 'button', className: 'button button--quiet' }, [icons.icon('eye'), node('span', { text: t(keyShown ? 'author.agents.hide' : 'author.agents.show') })]);
      show.addEventListener('click', function () { keyShown = !keyShown; render(); });
      var renew = node('button', { type: 'button', className: 'button button--quiet' }, [node('span', { text: t('author.agents.newKey') })]);
      renew.addEventListener('click', function () { if (window.confirm(t('author.agents.newKeyConfirm'))) act('new_key'); });
      return node('div', { className: 'agents__key' }, [
        node('span', { className: 'agents__label', text: t('author.agents.key') }),
        node('code', { text: shownKey }),
        show,
        copy(state.key),
        renew,
      ]);
    }

    function setups() {
      var texts = {};
      model.agentSetups(state).forEach(function (s) { texts[s.id] = s.text; });
      var tabs = node('div', { className: 'agents__tabs', role: 'tablist' }, AGENTS.map(function (id) {
        var b = node('button', { type: 'button', role: 'tab', className: 'agents__tab' + (id === chosen ? ' is-current' : ''), 'aria-selected': String(id === chosen), text: t('author.agents.agent.' + id) });
        b.addEventListener('click', function () { chosen = id; render(); });
        return b;
      }));
      return node('div', { className: 'agents__setup' }, [
        tabs,
        node('p', { className: 'agents__hint', text: t('author.agents.how.' + chosen) }),
        node('pre', { className: 'agents__code' }, [node('code', { text: texts[chosen] })]),
        copy(texts[chosen]),
      ]);
    }

    function render() {
      box.textContent = '';
      if (!state) return;
      var parts = [node('p', { className: 'agents__intro', text: t('author.agents.intro') }), node('p', { className: 'agents__intro', text: t('author.agents.what') }), switchRow()];
      if (state.on && state.key) {
        parts.push(keyRow(), node('h2', { className: 'agents__heading', text: t('author.agents.connect') }), setups());
        parts.push(node('p', { className: 'agents__try', text: t('author.agents.try') }));
      }
      parts.push(node('p', { className: 'agents__note muted', text: t('author.agents.note') }));
      box.appendChild(node('div', { className: 'agents' }, parts));
    }

    return {
      /** load(): reads the access and shows it */
      load: function () {
        return api.agents().then(function (next) { state = next; render(); }, shell.failed);
      },
    };
  }

  return { create: create };
})());
