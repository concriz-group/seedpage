'use strict';

// The setup wizard page: sign in, pick a starter, make it yours, create it in Drive.
(function () {
  var key = new URLSearchParams(location.search).get('k') || '';
  var texts = {};
  var state = null;
  var choice = { starter: null, name: '', palette: null, language: null, also: [] };
  var current = null;
  var lastRequest = null;
  var lastError = null;
  var previewTimer = null;
  var previewSeq = 0;

  var $ = function (id) { return document.getElementById(id); };
  // inside the author interface's list of sites, which lists the sites and leads back to them
  var inList = location.pathname === '/create';
  function text(k, params) {
    return String(texts[k] || k).replace(/\{(\w+)\}/g, function (whole, name) { return params && name in params ? params[name] : whole; });
  }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (a) { if (a === 'text') node.textContent = attrs[a]; else node.setAttribute(a, attrs[a]); });
    (children || []).forEach(function (c) { node.appendChild(c); });
    return node;
  }
  function api(method, path, body) {
    return fetch(path, { method: method, headers: { 'x-wizard-key': key, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
      .then(function (r) { return r.json(); });
  }
  function show(id) {
    ['gallery', 'customize', 'progress', 'done', 'where', 'cloudflare', 'live'].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }
  function errorText(error) {
    return error ? text('wizard.error.' + error.code, Object.assign({}, error, { message: error.message || '', repo: error.repo || '', repos: (error.repos || []).join(', ') })) : '';
  }

  // a job runs on the computer; the page shows its steps until it ends
  function runJob(request, onStep) {
    // a refusal is not a job: after SeedPage starts again this page's key is no longer taken ("forbidden")
    var refusal = function (out) { return { code: out.error || 'failed', message: out.message || '' }; };
    return api('POST', '/api/jobs', request).then(function (started) {
      if (!started.id) throw refusal(started);
      return new Promise(function (resolve, reject) {
        (function poll() {
          api('GET', '/api/jobs/' + started.id).then(function (job) {
            if (!job.status) return reject(refusal(job));
            onStep(job.steps, job.status === 'running');
            if (job.status === 'running') return setTimeout(poll, 1000);
            if (job.status === 'done') resolve(job.result); else reject(job.error);
          }, function () { setTimeout(poll, 2000); });
        })();
      });
    });
  }

  function renderAccount() {
    $('account').textContent = state.account && state.account.email ? text('wizard.signedInAs', { email: state.account.email }) : '';
  }

  // a site in Drive needs the Google sign-in: asked when the site is created, then the site is made
  function signInThenCreate(req) {
    lastRequest = req;
    $('progress-title').textContent = text('wizard.progress.title');
    $('progress-error').textContent = '';
    $('progress-actions').hidden = true;
    var steps = $('steps');
    steps.textContent = '';
    steps.appendChild(el('li', { class: 'current' }, [el('span', { class: 'spinner', 'aria-hidden': 'true' }), el('span', { text: text('wizard.signIn.waiting') })]));
    show('progress');
    runJob({ type: 'login' }, function () {}).then(function (result) {
      state.account = { email: result.email };
      renderAccount();
      createWith(req);
    }, function (error) {
      lastError = error;
      $('progress-error').textContent = errorText(error);
      $('progress-actions').hidden = false;
    });
  }

  var thumbUrls = {};
  // the gallery's thumbnails, built one at a time as their cards come into view, once each
  var thumbs = (function () {
    var waiting = [];
    var busy = false;
    var next = function () {
      if (busy || !waiting.length) return;
      busy = true;
      waiting.shift()().then(done, done);
    };
    var done = function () { busy = false; next(); };
    var seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting || !e.target.cmsBuild) return;
        seen.unobserve(e.target);
        waiting.push(e.target.cmsBuild);
        e.target.cmsBuild = null;
        next();
      });
    }, { rootMargin: '200px' }) : null;
    return {
      watch: function (node, build) {
        if (!seen) { waiting.push(build); return next(); }
        node.cmsBuild = build;
        seen.observe(node);
      },
    };
  })();

  function gallery() {
    var sites = $('site-list');
    sites.textContent = '';
    state.sites.forEach(function (site) {
      var see = el('button', { type: 'button', text: text('wizard.sites.open') });
      see.addEventListener('click', function () { openSite(site); });
      var online = el('button', { type: 'button', text: text(site.url ? 'wizard.sites.republish' : 'wizard.sites.online') });
      // a site never online is asked where it goes first; one online is published where it is
      online.addEventListener('click', function () { if (site.url) putOnline(site, site.host || null); else chooseWhere(site, 'gallery'); });
      var links = [el('span', { text: site.name }), el('a', { href: site.folderUrl, target: '_blank', rel: 'noopener', text: text(site.folder ? 'wizard.sites.repository' : 'wizard.sites.folder') })];
      if (site.url) links.push(el('a', { href: site.url, target: '_blank', rel: 'noopener', text: text('wizard.sites.live') }));
      sites.appendChild(el('li', {}, links.concat([see, online])));
    });
    $('sites').hidden = inList || state.sites.length === 0;
    var cards = $('starters');
    cards.textContent = '';
    state.starters.forEach(function (starter) {
      var pick = el('button', { type: 'button', class: 'primary', text: text('wizard.gallery.pick') });
      pick.addEventListener('click', function () { customize(starter); });
      // the top of the starter's home page, small: its picture shipped with SeedPage, or else built when the card
      // comes into view (the card's button is the way in by keyboard; the picture is a shortcut for the mouse)
      var thumb;
      if (starter.thumb) {
        thumb = el('div', { class: 'thumb' }, [el('img', { src: starter.thumb, alt: '', width: '480', height: '300' })]);
      } else {
        var frame = el('iframe', { title: text('wizard.gallery.thumbnail', { name: starter.title }), tabindex: '-1', scrolling: 'no' });
        thumb = el('div', { class: 'thumb' }, [frame]);
        if (thumbUrls[starter.name]) frame.src = thumbUrls[starter.name];
        else thumbs.watch(thumb, function () { return api('POST', '/api/preview', { starter: starter.name, language: starter.language }).then(function (out) { if (out.url) frame.src = thumbUrls[starter.name] = out.url; }); });
      }
      thumb.addEventListener('click', function () { customize(starter); });
      // what kind of site it is first; its made-up name is only the example's
      cards.appendChild(el('li', {}, [thumb, el('h3', { text: starter.kind || starter.title }), el('span', { class: 'example', text: text('wizard.gallery.example', { name: starter.title }) }), el('p', { text: starter.description || '' }), pick]));
    });
    show('gallery');
  }

  // the languages SeedPage is translated into: a site's texts for visitors are there too
  function languageList() {
    return state.languages;
  }

  function mainLanguage() {
    return $('language').value;
  }

  function extraLanguages() {
    return Array.prototype.map.call(document.querySelectorAll('#also input:checked'), function (input) { return input.value; });
  }

  function renderLanguages() {
    var box = $('also');
    var ticked = choice.also;
    box.textContent = '';
    languageList().forEach(function (l) {
      if (l.tag === choice.language) return;
      var input = el('input', { type: 'checkbox', value: l.tag });
      input.checked = ticked.indexOf(l.tag) >= 0;
      input.addEventListener('change', languagesChanged);
      box.appendChild(el('label', {}, [input, el('span', { text: l.name })]));
    });
  }

  function languagesChanged() {
    choice.language = mainLanguage();
    choice.also = extraLanguages();
    schedulePreview();
  }

  function customize(starter) {
    current = starter;
    choice = { starter: starter.name, name: choice.starter === starter.name ? choice.name : starter.title, palette: null, language: starter.language, also: [], storage: choice.storage };
    var select = $('language');
    select.textContent = '';
    languageList().forEach(function (l) { select.appendChild(el('option', { value: l.tag, text: l.name })); });
    select.value = choice.language;
    renderLanguages();
    $('name').value = choice.name;
    $('choice-error').textContent = '';
    var palette = $('palette');
    palette.textContent = '';
    // the combinations designed for the starter's theme, the first its own; each drawn by its two colors
    (starter.palettes || []).forEach(function (p, i) {
      var input = el('input', { type: 'radio', name: 'palette', value: p.name, 'aria-label': p.label, title: p.label });
      input.style.setProperty('--swatch', p.swatch[0]);
      input.style.setProperty('--swatch-accent', p.swatch[1]);
      input.checked = i === 0;
      input.addEventListener('change', function () { choice.palette = p.name; $('palette-name').textContent = p.label; schedulePreview(); });
      palette.appendChild(input);
    });
    $('palette-name').textContent = starter.palettes && starter.palettes[0] ? starter.palettes[0].label : '';
    $('palette-row').hidden = !(starter.palettes && starter.palettes.length);
    renderStorage();
    show('customize');
    schedulePreview(0);
  }

  // where the site is kept, chosen here once: Drive asks for the Google sign-in and GitHub for a code when creating
  function renderStorage() {
    var offered = state.storages || ['drive'];
    $('storage').hidden = offered.length < 2;
    Array.prototype.forEach.call(document.querySelectorAll('#storage [data-storage]'), function (label) {
      label.hidden = offered.indexOf(label.getAttribute('data-storage')) < 0;
    });
    if (offered.indexOf(choice.storage) < 0) choice.storage = null;
    // nothing signed in: trying SeedPage on this computer asks no account
    if (!choice.storage) choice.storage = state.account ? 'drive' : offered[0];
    Array.prototype.forEach.call(document.querySelectorAll('input[name="storage"]'), function (input) {
      input.checked = input.value === choice.storage;
    });
    renderGit();
  }

  // on GitHub, private sources by default: two repositories, and why
  function visibility() {
    var picked = document.querySelector('#visibility input:checked');
    return picked ? picked.value : 'private';
  }

  function renderGit() {
    var hidden = visibility() === 'private';
    $('git-options').hidden = choice.storage !== 'git';
    $('why-two').hidden = !hidden;
    $('pages-row').hidden = !hidden;
    $('sources-label').textContent = text(hidden ? 'wizard.customize.sourcesRepo' : 'wizard.customize.repo');
  }

  function request() {
    var req = { starter: choice.starter, name: choice.name, palette: choice.palette, language: choice.language, also: choice.also, storage: choice.storage || 'drive', owner: $('owner').value.trim() };
    if (req.storage === 'git') {
      req.visibility = visibility();
      req.sourcesRepo = $('sources-repo').value.trim();
      if (req.visibility === 'private') req.pagesRepo = $('pages-repo').value.trim();
    }
    return req;
  }

  function schedulePreview(delay) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(updatePreview, delay === undefined ? 600 : delay);
  }

  function updatePreview() {
    var seq = ++previewSeq;
    $('previewing').hidden = false;
    api('POST', '/api/preview', request()).then(function (out) {
      if (seq !== previewSeq) return;
      $('previewing').hidden = true;
      if (out.url) {
        $('preview').src = out.url;
        $('choice-error').textContent = '';
      } else {
        $('choice-error').textContent = errorText({ code: out.error, message: out.message });
      }
    });
  }

  // running: the last step is under way (a spinner, and a bar when it counts n of total)
  function renderSteps(steps, running) {
    var list = $('steps');
    list.textContent = '';
    steps.forEach(function (step, i) {
      var item = el('li', { text: text('wizard.step.' + step.code, step.params) });
      // the code the person types on GitHub, large enough to copy
      if (step.code === 'githubCode') item.appendChild(el('span', { class: 'code', text: step.params.code }));
      if (i === steps.length - 1 && running) {
        item.className = 'current';
        item.insertBefore(el('span', { class: 'spinner', 'aria-hidden': 'true' }), item.firstChild);
        var n = step.params && step.params.n;
        var total = step.params && step.params.total;
        if (n && total) item.appendChild(el('progress', { max: String(total), value: String(n) }));
      }
      list.appendChild(item);
    });
    // before the first step arrives, the work has started all the same
    if (!steps.length && running) list.appendChild(el('li', { class: 'current' }, [el('span', { class: 'spinner', 'aria-hidden': 'true' })]));
  }

  var lastSite = null;

  function finish(result) {
    lastSite = { name: result.name, root: result.root, folderUrl: result.folderUrl, storage: result.storage };
    var onGitHub = /^https:\/\/github\.com\//.test(result.folderUrl || '');
    var here = result.storage === 'folder';
    $('folder').textContent = text(onGitHub ? 'wizard.done.repository' : 'wizard.done.folder');
    $('done-text').textContent = text(here ? 'wizard.done.textLocal' : onGitHub ? 'wizard.done.textGit' : 'wizard.done.text');
    // a site only here goes online once it is moved to GitHub or Drive, from the list of sites
    $('online').hidden = here;
    $('folder').href = result.folderUrl || '#';
    $('folder').hidden = !result.folderUrl;
    // the site opens in the browser, where it is edited and shared; the window keeps the wizard
    $('new-tab').href = result.url;
    // inside the list of sites, the site's edit mode opens the way the list opens it
    $('edit').href = '/seedpage/edit?root=' + encodeURIComponent(result.root || '');
    $('edit').hidden = !inList || !result.root;
    $('new-tab').classList.toggle('primary', $('edit').hidden);
    show('done');
  }

  function job(request, then, handled) {
    lastRequest = request;
    $('progress-title').textContent = text(request.type === 'online' ? 'wizard.progress.onlineTitle' : 'wizard.progress.title');
    renderSteps([], true);
    $('progress-error').textContent = '';
    $('progress-actions').hidden = true;
    show('progress');
    runJob(request, renderSteps).then(then, function (error) {
      if (handled && handled(error)) return;
      lastError = error;
      $('progress-error').textContent = errorText(error);
      $('progress-actions').hidden = false;
      api('GET', '/api/state').then(function (s) { state.sites = s.sites; });
    });
  }

  // again: the request of a creation that failed, tried once more
  function create(again) {
    var req = again || request();
    req.type = 'create';
    if (req.storage === 'drive' && !state.account) return signInThenCreate(req);
    createWith(req);
  }

  function createWith(req) {
    job(req, function (result) {
      state.sites = state.sites.filter(function (s) { return s.root !== result.root; }).concat([{ name: result.name, root: result.root, folderUrl: result.folderUrl, storage: result.storage }]);
      finish(result);
    });
  }

  function openSite(site) {
    job({ type: 'open', root: site.root }, function (result) { finish({ url: result.url, folderUrl: site.folderUrl, name: site.name, root: site.root, storage: site.storage }); });
  }

  // where the site is published: its own step, opened by "Put it online", both hosts offered and
  // what publishing on the chosen one makes; the choice is kept by publishing there
  var whereSite = null;
  var whereFrom = 'done';
  function chosenHost() {
    var input = document.querySelector('input[name="host"]:checked');
    return input ? input.value : null;
  }
  function describeWhere() {
    $('where-note').textContent = text('wizard.where.makes.' + (chosenHost() || 'github-pages'));
  }
  function chooseWhere(site, from) {
    whereSite = site;
    if (from) whereFrom = from;
    var host = site.host || 'github-pages';
    Array.prototype.forEach.call(document.querySelectorAll('input[name="host"]'), function (input) { input.checked = input.value === host; });
    describeWhere();
    show('where');
  }

  // Cloudflare is reached with a token the person makes once and pastes here; then the same publish
  var pending = null;
  var tokenAccount = null;
  function askToken(site, host, problem) {
    pending = { site: site, host: host };
    tokenAccount = null;
    $('token').value = '';
    $('token-accounts').hidden = true;
    $('token-error').textContent = problem ? errorText({ code: problem }) : '';
    show('cloudflare');
    $('token').focus();
  }

  function connectToken() {
    $('token-error').textContent = '';
    api('POST', '/api/cloudflare', { token: $('token').value, account: tokenAccount }).then(function (out) {
      if (out.error) {
        $('token-error').textContent = errorText({ code: out.error });
        return;
      }
      if (out.accounts) {
        var list = $('token-accounts');
        list.textContent = '';
        list.appendChild(el('p', { text: text('wizard.token.account') }));
        out.accounts.forEach(function (a, i) {
          var radio = el('input', { type: 'radio', name: 'token-account', value: a.id });
          if (i === 0) { radio.checked = true; tokenAccount = a.id; }
          radio.addEventListener('change', function () { tokenAccount = a.id; });
          list.appendChild(el('label', {}, [radio, el('span', { text: ' ' + a.name })]));
        });
        list.hidden = false;
        return;
      }
      state.cloudflare = { connected: true, account: out.account };
      putOnline(pending.site, pending.host);
    }, function () {
      $('token-error').textContent = errorText({ code: 'failed' });
    });
  }

  function putOnline(site, host) {
    if (host === 'cloudflare-pages' && !(state.cloudflare && state.cloudflare.connected)) return askToken(site, host);
    job({ type: 'online', root: site.root, host: host }, function (result) {
      state.sites = state.sites.map(function (s) { return s.root === result.root ? Object.assign({}, s, { url: result.url, host: result.host }) : s; });
      $('live-url').href = result.url;
      $('live-url').textContent = result.url;
      $('live-open').href = result.url;
      $('live-dns').hidden = !result.dnsNote;
      $('live-dns').textContent = result.dnsNote ? text('wizard.step.' + result.dnsNote.code, result.dnsNote.params) : '';
      $('live-left').hidden = !result.left;
      $('live-left-url').href = result.left || '';
      $('live-left-url').textContent = result.left || '';
      show('live');
    }, function (error) {
      // a token missing or no longer accepted: asked again, then the same publish
      if (error.code !== 'cloudflare_token_needed') return false;
      state.cloudflare = { connected: false };
      askToken(site, host, 'cloudflare_token_needed');
      return true;
    });
  }

  // a site already in Drive is finished, not made again
  function retry() {
    if (lastError && lastError.root) return openSite({ root: lastError.root, folderUrl: lastError.folderUrl });
    if (lastRequest.type === 'create') return create(lastRequest);
    job(lastRequest, function (result) { finish(result); });
  }

  function start() {
    Array.prototype.forEach.call(document.querySelectorAll('input[name="storage"]'), function (input) {
      input.addEventListener('change', function () { if (input.checked) choice.storage = input.value; renderGit(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="visibility"]'), function (input) {
      input.addEventListener('change', renderGit);
    });
    $('name').addEventListener('input', function () { choice.name = $('name').value; schedulePreview(); });
    $('language').addEventListener('change', function () {
      choice.language = mainLanguage();
      choice.also = choice.also.filter(function (tag) { return tag !== choice.language; });
      renderLanguages();
      schedulePreview(0);
    });
    $('back').addEventListener('click', gallery);
    $('choices').addEventListener('submit', function (e) { e.preventDefault(); create(); });
    $('retry').addEventListener('click', retry);
    $('progress-back').addEventListener('click', gallery);
    $('another').addEventListener('click', gallery);
    $('online').addEventListener('click', function () { if (lastSite) chooseWhere(lastSite, 'done'); });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="host"]'), function (input) { input.addEventListener('change', describeWhere); });
    $('where-publish').addEventListener('click', function () { if (whereSite) putOnline(whereSite, chosenHost()); });
    $('where-back').addEventListener('click', function () { if (whereFrom === 'done') show('done'); else gallery(); });
    $('token-connect').addEventListener('click', connectToken);
    $('token').addEventListener('keydown', function (e) { if (e.key === 'Enter') connectToken(); });
    $('token-back').addEventListener('click', function () { if (pending) chooseWhere(pending.site); else gallery(); });
    $('live-back').addEventListener('click', gallery);
    api('GET', '/api/state').then(function (s) {
      state = s;
      texts = s.texts;
      document.documentElement.lang = texts['wizard.lang'] || 'en';
      document.title = text('wizard.title');
      Array.prototype.forEach.call(document.querySelectorAll('[data-text]'), function (node) { node.textContent = text(node.getAttribute('data-text')); });
      $('all-sites').hidden = !inList;
      // translating SeedPage is a page of the list of sites, beside which the wizard runs
      $('translate-row').hidden = !inList;
      renderAccount();
      gallery();
    });
  }

  start();
})();
