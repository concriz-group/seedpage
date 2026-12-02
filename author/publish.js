// Publishing from the console and the page editor (publish-routes.js): a button in the top bar
// and its panel. The first time it asks where the site goes (GitHub Pages or Cloudflare Pages, one
// of them) and says what publishing makes; after that one press publishes, and the panel can switch
// the site to the other host. Cloudflare needs a token the person makes and pastes once, guided
// here. The steps show as they happen, GitHub's code too, then the live site's link or what went wrong.
(function (api) {
  if (typeof module === 'object' && module.exports) module.exports = api;
  else self.SeedPageAuthorPublish = api;
})((function () {
  var TOKEN_PAGE = 'https://dash.cloudflare.com/profile/api-tokens';

  function create(opts) {
    var t = opts.t;
    var node = opts.node;
    var icons = opts.icons;
    var api = opts.api;
    var slot = opts.slot;
    var url = null;
    var host = null;
    var hosts = ['github-pages', 'cloudflare-pages'];
    var connected = false;
    var running = false;

    var anchor = node('span', { className: 'anchor publish' });
    var open = node('button', { type: 'button', className: 'button publish__button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, [icons.icon('upload'), node('span', { text: t('author.publish.button'), 'data-text': 'author.publish.button' })]);
    var panel = node('div', { className: 'publish__panel', role: 'dialog', 'aria-label': t('author.publish.title') });
    panel.hidden = true;
    anchor.appendChild(open);
    anchor.appendChild(panel);
    slot.insertBefore(anchor, slot.firstChild);

    var button = function (text, className, onClick) {
      var b = node('button', { type: 'button', className: className, text: text });
      b.addEventListener('click', onClick);
      return b;
    };
    var link = function (href, text) { return node('a', { href: href, target: '_blank', rel: 'noopener', text: text || href }); };
    var hostName = function (h) { return t('author.publish.host.' + h); };
    var errorText = function (code, params) {
      var key = 'author.publish.error.' + code;
      var text = t(key, params || {});
      return text === key ? t('author.publish.error.failed') : text;
    };
    // a text with {url} shown as a link
    var withLink = function (key, params, href) {
      var line = node('p', {});
      var parts = t(key, Object.assign({}, params, { url: '\u0000' })).split('\u0000');
      line.appendChild(document.createTextNode(parts[0]));
      line.appendChild(link(href));
      line.appendChild(document.createTextNode(parts[1] || ''));
      return line;
    };
    var show = function (children) {
      panel.textContent = '';
      panel.appendChild(node('h2', { className: 'publish__title', text: t('author.publish.title') }));
      children.forEach(function (c) { if (c) panel.appendChild(c); });
    };
    var setOpen = function (yes) {
      panel.hidden = !yes;
      open.setAttribute('aria-expanded', String(yes));
    };
    var actions = function (list) { return node('div', { className: 'publish__actions' }, list); };
    var cancel = function () { return button(t('author.publish.cancel'), 'button button--quiet', function () { setOpen(false); }); };
    var where = function () {
      if (!url) return node('p', { text: t('author.publish.never') });
      return withLink('author.publish.liveOn', { host: hostName(host) }, url);
    };

    // where the site goes: both hosts offered, one chosen; another than the site's own switches it
    function ask() {
      var chosen = host || hosts[0];
      var note = node('p', { className: 'publish__note' });
      var describe = function () {
        if (url && chosen !== host) note.textContent = t('author.publish.switch', { from: hostName(host), to: hostName(chosen) });
        else if (url) note.textContent = t('author.publish.again');
        else note.textContent = t(chosen === 'cloudflare-pages' ? 'author.publish.firstCloudflare' : 'author.publish.first');
      };
      var choices = node('fieldset', { className: 'publish__hosts' }, [node('legend', { text: t('author.publish.where') })]);
      hosts.forEach(function (h) {
        var input = node('input', { type: 'radio', name: 'publish-host', value: h });
        input.checked = h === chosen;
        input.addEventListener('change', function () { chosen = h; describe(); });
        choices.appendChild(node('label', { className: 'publish__host' }, [input, node('span', {}, [node('strong', { text: hostName(h) }), node('span', { className: 'publish__note', text: t('author.publish.about.' + h) })])]));
      });
      describe();
      var forget = connected ? button(t('author.publish.forgetToken'), 'button button--quiet publish__forget', function () {
        api.cloudflareForget().then(function () { connected = false; ask(); });
      }) : null;
      show([
        where(),
        choices,
        note,
        actions([cancel(), button(t('author.publish.start'), 'button', function () { start(chosen); })]),
        forget,
      ]);
      setOpen(true);
    }

    function start(chosen) {
      if (chosen === 'cloudflare-pages' && !connected) return connect(function () { run(chosen); });
      run(chosen);
    }

    // the Cloudflare token: made by the person on Cloudflare with only the permission publishing needs
    function connect(then, problem) {
      var input = node('input', { type: 'password', className: 'publish__token', autocomplete: 'off', spellcheck: 'false', 'aria-label': t('author.publish.token.field') });
      var error = node('p', { className: 'publish__error', role: 'alert', text: problem ? errorText(problem) : '' });
      error.hidden = !problem;
      var steps = node('ol', { className: 'publish__steps' }, [
        node('li', {}, [withLink('author.publish.token.open', {}, TOKEN_PAGE)]),
        node('li', { text: t('author.publish.token.custom') }),
        node('li', { text: t('author.publish.token.permission') }),
        node('li', { text: t('author.publish.token.paste') }),
      ]);
      var accounts = node('div', { className: 'publish__accounts' });
      var account = null;
      var send = function () {
        error.hidden = true;
        api.cloudflareConnect(input.value, account).then(function (out) {
          if (out.accounts) {
            accounts.textContent = '';
            accounts.appendChild(node('p', { text: t('author.publish.token.account') }));
            out.accounts.forEach(function (a, i) {
              var radio = node('input', { type: 'radio', name: 'publish-account', value: a.id });
              radio.addEventListener('change', function () { account = a.id; });
              if (i === 0) { radio.checked = true; account = a.id; }
              accounts.appendChild(node('label', { className: 'publish__host' }, [radio, node('span', { text: a.name })]));
            });
            return;
          }
          connected = true;
          then();
        }).catch(function (err) {
          error.textContent = errorText(err.code);
          error.hidden = false;
        });
      };
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
      show([
        node('p', { className: 'publish__done', text: t('author.publish.token.title') }),
        node('p', { className: 'publish__note', text: t('author.publish.token.why') }),
        steps,
        node('label', { className: 'publish__field' }, [node('span', { text: t('author.publish.token.field') }), input]),
        accounts,
        error,
        actions([cancel(), button(t('author.publish.token.connect'), 'button', send)]),
      ]);
      setOpen(true);
      input.focus();
    }

    function run(chosen) {
      if (running) return;
      running = true;
      open.disabled = true;
      var hadToken = connected;
      var steps = node('ol', { className: 'publish__steps' });
      show([node('p', { className: 'publish__working', text: t('author.publish.working') }), steps]);
      setOpen(true);
      var finish = function (children) {
        running = false;
        open.disabled = false;
        show(children.concat([actions([button(t('author.publish.change'), 'button button--quiet', ask), button(t('author.publish.close'), 'button button--quiet', function () { setOpen(false); })])]));
      };
      var failedWith = function (c, params) {
        // a Cloudflare token missing, revoked or narrowed: asked again, then the same publish
        if (c === 'cloudflare_token_needed') {
          running = false;
          open.disabled = false;
          connected = false;
          return connect(function () { run(chosen); }, hadToken ? c : null);
        }
        finish([node('p', { className: 'publish__error', role: 'alert', text: errorText(c, params) }), actions([button(t('author.publish.retry'), 'button', function () { run(chosen); })])]);
      };
      var ended = false;
      // the DNS records of an own domain stay in sight once the publish ends
      var dns = null;
      api.publish(chosen, function (event) {
        if (event.type === 'step') {
          var key = 'author.publish.step.' + event.code;
          if (t(key) === key) return;
          if (event.code === 'dnsApex' || event.code === 'dnsSub') dns = t(key, event.params);
          Array.prototype.forEach.call(steps.children, function (li) { li.classList.add('is-done'); });
          var item = node('li', { text: t(key, event.params) });
          if (event.code === 'githubCode') item.appendChild(node('span', { className: 'publish__code' }, [node('strong', { text: event.params.code }), link(event.params.url)]));
          steps.appendChild(item);
        } else if (event.type === 'error') {
          ended = true;
          failedWith(event.code, event.params);
        } else if (event.type === 'done' && !ended) {
          ended = true;
          url = event.url || url;
          host = event.host || host;
          finish([
            node('p', { className: 'publish__done', text: t('author.publish.done') }),
            url ? node('p', {}, [link(url, t('author.publish.open'))]) : null,
            dns ? node('p', { className: 'publish__note', text: dns }) : null,
            event.left ? withLink('author.publish.left', {}, event.left) : null,
          ]);
        }
      }).catch(function (err) {
        if (!ended) failedWith(err.code || 'failed');
      });
    }

    open.addEventListener('click', function () {
      if (!panel.hidden && !running) return setOpen(false);
      // one press publishes a site that was published before, where it is; the first time asks where
      if (running) return setOpen(true);
      if (url) return run(host);
      ask();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !running) setOpen(false); });

    function load() {
      return api.publishState().then(function (state) {
        url = state.url;
        host = state.host || null;
        hosts = state.hosts || hosts;
        connected = Boolean(state.cloudflare && state.cloudflare.connected);
        open.title = url ? t('author.publish.liveOn', { url: url, host: hostName(host) }) : t('author.publish.never');
      }).catch(function () { anchor.hidden = true; });
    }
    load();
    // the settings' "Change where it is published": the panel opened on the host choice
    var choose = function () { return load().then(function () { if (!running) ask(); }); };
    return { load: load, choose: choose };
  }

  return { create: create };
})());
