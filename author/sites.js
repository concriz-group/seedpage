// The list of sites, where the author interface starts: each site opens its console (on its
// own address, let in by the service), with where it is kept (Drive, GitHub, this computer) and its live address beside it.
(function () {
  var api = self.SeedPageAuthorApi.createApi(function (url, options) { return fetch(url, options); });
  var shell = self.SeedPageAuthorShell.create({ api: api });
  var icons = self.SeedPageAuthorIcons;
  var t = shell.t;
  var node = shell.node;
  var $ = function (id) { return document.getElementById(id); };
  var sites = [];
  var removed = [];

  var outside = function (href, text) { return href ? node('a', { href: href, target: '_blank', rel: 'noopener', text: text }) : node('span', { className: 'muted', text: '—' }); };

  function render() {
    var body = $('site-list');
    body.textContent = '';
    sites.forEach(function (s) {
      var open = function () { location.href = s.open; };
      var row = node('tr', { tabindex: '0' }, [
        node('td', {}, [node('span', { className: 'tree-title' }, [icons.icon('globe'), node('span', { text: s.title })])]),
        node('td', {}, placeCell(s)),
        node('td', {}, [outside(s.url, s.url ? s.url.replace(/^https?:\/\//, '') : ''), s.host ? node('span', { className: 'hub__host', text: t('author.hub.host.' + s.host) }) : null]),
        node('td', { className: 'hub__actions' }, [removeButton(s)]),
      ]);
      row.addEventListener('click', function (e) { if (!e.target.closest('a, button')) open(); });
      row.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(); });
      body.appendChild(row);
    });
    $('no-sites').hidden = sites.length > 0;
    renderRemoved();
  }

  // where it is kept: this computer (with the way out), GitHub (private sources beside their public pages), Drive
  function placeCell(s) {
    if (s.storage === 'folder') return [node('span', { text: t('author.hub.thisComputer') }), moveButton(s)];
    if (s.storage === 'git' && s.private) {
      return [outside(s.folderUrl, t('author.hub.githubPrivate')), s.pagesUrl ? node('span', { className: 'muted', text: ' · ' }) : null, s.pagesUrl ? outside(s.pagesUrl, t('author.hub.pagesRepo')) : null];
    }
    return [outside(s.folderUrl, t(s.storage === 'git' ? 'author.hub.github' : 'author.hub.googleDrive'))];
  }

  // ---- a site only on this computer moved to GitHub (its history kept) or into Google Drive ----

  function moveButton(s) {
    if (!canRemove) return null;
    var button = node('button', { type: 'button', className: 'button button--quiet hub__move', text: t('author.hub.move') });
    button.addEventListener('click', function (e) {
      e.stopPropagation();
      var radio = function (name, value, label, hint, checked) {
        var input = node('input', { type: 'radio', name: name, value: value });
        input.checked = checked;
        return { input: input, el: node('label', { className: 'hub__choice' }, [input, node('span', {}, [node('strong', { text: label }), hint ? node('span', { className: 'field__hint', text: hint }) : null])]) };
      };
      var toGit = radio('move-to', 'git', t('author.hub.moveGit'), t('author.hub.moveGitHint'), true);
      var toDrive = radio('move-to', 'drive', t('author.hub.moveDrive'), t('author.hub.moveDriveHint'), false);
      var hidden = radio('move-visibility', 'private', t('author.hub.visibilityPrivate'), t('author.hub.visibilityPrivateHint'), true);
      var open = radio('move-visibility', 'public', t('author.hub.visibilityPublic'), t('author.hub.visibilityPublicHint'), false);
      var input = function () { return node('input', { type: 'text', className: 'field__input', maxlength: '100', autocomplete: 'off', spellcheck: 'false' }); };
      var owner = input();
      var sourcesRepo = input();
      var pagesRepo = input();
      var gitFields = node('div', { className: 'hub__move-git' }, [
        hidden.el, open.el,
        dialogs.field(t('author.hub.owner'), owner, t('author.hub.ownerHint')),
        dialogs.field(t('author.hub.sourcesRepo'), sourcesRepo, t('author.hub.repoAuto')),
        dialogs.field(t('author.hub.pagesRepoField'), pagesRepo, t('author.hub.pagesRepoHint')),
      ]);
      var pagesField = pagesRepo.parentNode;
      var shown = function () {
        gitFields.hidden = !toGit.input.checked;
        pagesField.hidden = !hidden.input.checked;
      };
      [toGit, toDrive, hidden, open].forEach(function (r) { r.input.addEventListener('change', shown); });
      shown();
      var collect = function () {
        if (toDrive.input.checked) return { to: 'drive' };
        var ask = { to: 'git', visibility: hidden.input.checked ? 'private' : 'public', owner: owner.value.trim(), sourcesRepo: sourcesRepo.value.trim() };
        if (ask.visibility === 'private') ask.pagesRepo = pagesRepo.value.trim();
        return ask;
      };
      dialogs.open(t('author.hub.moveTitle', { name: s.title }), [{ label: '', content: [toGit.el, gitFields, toDrive.el] }], collect, { small: true }).then(function (ask) {
        if (!ask) return null;
        // Drive asks Google's sign-in first, as the list does for a site kept there
        var signedIn = ask.to === 'drive' && accountInfo && !accountInfo.email && accountInfo.canSignIn
          ? api.login().then(function (started) { return follow(started.id); })
          : Promise.resolve();
        return signedIn.then(function () { return runJob('move', s.root, undefined, ask); }).then(function (out) {
          shell.say(t(ask.to === 'drive' ? 'author.hub.movedDrive' : 'author.hub.movedGit', { name: s.title }));
          return refresh(out.root, true, undefined, function (list) { return list.some(function (x) { return x.root === out.root && x.storage === out.storage; }); });
        });
      }).catch(shell.failed);
    });
    return button;
  }

  // ---- taking a site out: out of the list, or deleted (kept 30 days to restore), or deleted for good ----

  var storageText = function (s) { return t(s.storage === 'git' ? 'author.hub.github' : s.storage === 'folder' ? 'author.hub.thisComputer' : 'author.hub.googleDrive'); };

  // a site job of the wizard (remove, restore, purge, move), its steps in the status line until it ends
  function runJob(type, root, mode, extra) {
    shell.busy(t('author.hub.working'));
    // GitHub's code asks for what the job does: deleting a repository, or making the site's
    var stepKey = function (code) { return 'author.hub.step.' + (code === 'githubCode' && type === 'move' ? 'githubCodeMove' : code); };
    var follow = function (id) {
      return api.siteJobState(id).then(function (job) {
        var last = job.steps[job.steps.length - 1];
        if (last) shell.busy(t(stepKey(last.code), last.params || {}));
        if (job.status === 'running') return new Promise(function (resolve) { setTimeout(resolve, 1000); }).then(function () { return follow(id); });
        if (job.status === 'failed') throw Object.assign(new Error(job.error.message || job.error.code), { code: job.error.code, details: job.error });
        return job.result;
      });
    };
    return api.siteJob(type, root, mode, extra).then(function (started) { return follow(started.id); });
  }

  // the service starts again with the list changed: asked until it shows the change (in, or out)
  // shows: whether the list already has what changed, when it is more than the site being in it or out (a move)
  function refresh(root, inList, tries, shows) {
    var left = tries === undefined ? 10 : tries;
    return Promise.all([api.sites(), api.removed().catch(function () { return []; })]).then(function (out) {
      var there = shows ? shows(out[0]) : out[0].some(function (x) { return x.root === root; });
      if (there !== inList && left > 0) return new Promise(function (resolve) { setTimeout(resolve, 1500); }).then(function () { return refresh(root, inList, left - 1, shows); });
      sites = out[0];
      removed = out[1];
      render();
    }, function () { return left > 0 ? new Promise(function (resolve) { setTimeout(resolve, 1500); }).then(function () { return refresh(root, inList, left - 1, shows); }) : null; });
  }

  // offered where this copy of SeedPage can take sites out (its wizard answers for the deleted ones)
  var canRemove = false;
  function removeButton(s) {
    if (!canRemove) return null;
    var button = node('button', { type: 'button', className: 'icon-button', title: t('author.hub.remove'), 'aria-label': t('author.hub.remove') + ': ' + s.title }, [icons.icon('trash')]);
    button.addEventListener('click', function (e) {
      e.stopPropagation();
      var choice = function (value, label, hint, checked) {
        var input = node('input', { type: 'radio', name: 'remove-mode', value: value });
        input.checked = checked;
        return { input: input, el: node('label', { className: 'hub__choice' }, [input, node('span', {}, [node('strong', { text: label }), node('span', { className: 'field__hint', text: hint })])]) };
      };
      var list = choice('list', t('author.hub.removeList'), t('author.hub.removeListHint'), true);
      var gone = choice('delete', t('author.hub.removeDelete'), t('author.hub.removeDeleteHint.' + s.storage, { days: 30 }), false);
      dialogs.open(t('author.hub.removeTitle', { name: s.title }), [{ label: '', content: [list.el, gone.el] }], function () { return gone.input.checked ? 'delete' : 'list'; }, { small: true }).then(function (mode) {
        if (!mode) return;
        return runJob('remove', s.root, mode).then(function () {
          shell.say(t(mode === 'delete' ? 'author.hub.deleted' : 'author.hub.removed', { name: s.title }));
          return refresh(s.root, false);
        });
      }).catch(shell.failed);
    });
    return button;
  }

  function renderRemoved() {
    var box = $('removed-list');
    box.textContent = '';
    $('removed').hidden = removed.length === 0;
    removed.forEach(function (s) {
      var restore = node('button', { type: 'button', className: 'button button--quiet', text: t('author.hub.restore') });
      var purge = node('button', { type: 'button', className: 'button button--quiet hub__danger', text: t('author.hub.purge') });
      restore.addEventListener('click', function () {
        runJob('restore', s.root).then(function () {
          shell.say(t('author.hub.restored', { name: s.name }));
          return refresh(s.root, true);
        }).catch(shell.failed);
      });
      purge.addEventListener('click', function () {
        dialogs.confirm(t('author.hub.purgeTitle', { name: s.name }), t('author.hub.purgeText.' + s.storage), t('author.hub.purge')).then(function (yes) {
          if (!yes) return;
          return runJob('purge', s.root).then(function () {
            shell.say(t('author.hub.purged', { name: s.name }));
            return refresh(s.root, false);
          });
        }).catch(shell.failed);
      });
      box.appendChild(node('li', { className: 'hub__removed' }, [
        node('span', { className: 'hub__removed-name', text: s.name }),
        node('span', { className: 'muted', text: storageText(s) + ' · ' + t('author.hub.daysLeft', { count: s.daysLeft }) }),
        node('span', { className: 'hub__removed-actions' }, [restore, purge]),
      ]));
    });
  }

  // signing in to Google again: SeedPage opens Google's page in the browser, and the list waits for it
  var signedOut = /[?&]signed_out=1\b/.test(location.search);
  // a site kept in Google Drive needs the sign-in to open; GitHub and this computer's do not
  var accountInfo = null;
  function account(info) {
    accountInfo = info || accountInfo;
    if (!accountInfo) return;
    info = accountInfo;
    var box = $('account');
    var refused = signedOut || info.signedOut;
    box.hidden = !self.SeedPageAuthorModel.needsGoogle(sites) || !(info.canSignIn ? refused || !info.email : refused);
    $('account-text').textContent = t(info.canSignIn ? (info.email ? 'author.hub.signedOut' : 'author.hub.notSignedIn') : 'author.hub.signInElsewhere', { email: info.email || '' });
    $('sign-in').hidden = !info.canSignIn;
  }
  function follow(id) {
    return api.loginJob(id).then(function (job) {
      if (job.status === 'running') return new Promise(function (resolve) { setTimeout(resolve, 1000); }).then(function () { return follow(id); });
      if (job.status !== 'done') throw Object.assign(new Error('failed'), { code: 'failed' });
      return job.result;
    });
  }
  $('sign-in').addEventListener('click', function () {
    $('sign-in').disabled = true;
    shell.busy(t('author.hub.signingIn'));
    api.login().then(function (started) { return follow(started.id); }).then(function (result) {
      signedOut = false;
      history.replaceState(null, '', '/');
      $('account').hidden = true;
      shell.say(t('author.hub.signedIn', { email: result.email || '' }));
    }, function () {
      shell.say(t('author.hub.signInFailed'), true);
    }).then(function () { $('sign-in').disabled = false; });
  });

  // a site already in Drive, by its folder's link; the service starts again with it, so the list is asked until it shows
  var dialogs = self.SeedPageAuthorDialogs.create({ t: t, model: self.SeedPageAuthorModel });
  var wait = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };
  function until(name, tries) {
    return wait(1500).then(api.sites).then(function (list) {
      if (list.some(function (s) { return s.title === name; }) || !tries) return list;
      return until(name, tries - 1);
    }, function () { return tries ? until(name, tries - 1) : sites; });
  }
  $('add-site').addEventListener('click', function () {
    dialogs.ask(t('author.hub.add'), t('author.hub.addFolder'), t('author.hub.addHint')).then(function (link) {
      if (!link) return null;
      shell.busy(t('author.hub.adding'));
      return api.add(link).then(function (out) {
        return until(out.name, 10).then(function (list) {
          sites = list;
          render();
          shell.say(t('author.hub.added', { name: out.name }));
        });
      });
    }).catch(function (err) {
      if (err.code !== 'signed_out') return shell.failed(err);
      // here, not back to this list: it asks to sign in again
      signedOut = true;
      shell.idle();
      return api.account().then(account);
    });
  });

  $('shutdown').addEventListener('click', function () {
    if (!window.confirm(t('author.hub.shutdownConfirm'))) return;
    api.shutdown().then(function () {
      document.querySelector('.topbar__end').hidden = true;
      $('hub').hidden = true;
      $('stopped').hidden = false;
    }, shell.failed);
  });

  shell.start(function () { render(); }).then(function () {
    api.account().then(account, function () {});
    // started to run in the browser: SeedPage is on, and is turned off here (closing the tab leaves it on)
    api.canShutdown().then(function (out) {
      $('running').hidden = $('shutdown').hidden = !out.can;
    }, function () {});
    return api.sites();
  }).then(function (list) {
    sites = list;
    document.title = t('author.hub.title');
    render();
    account();
    api.removed().then(function (out) {
      canRemove = true;
      removed = out;
      render();
    }, function () {});
    api.adding().then(function () { $('add-site').hidden = false; }, function () {});
    // creating a site is offered where the service has the wizard (npm start)
    return api.creating().then(function (out) {
      $('create-site').setAttribute('href', out.url);
      $('create-site').hidden = false;
    }, function () {});
  }, shell.failed);
})();
