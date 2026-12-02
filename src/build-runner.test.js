'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const { createBuildRunner } = require('./build-runner');

const SITE = {
  name: 'senda',
  root: 'R1',
  images: { enabled: false },
  targets: { live: { repo: 'https://github.com/org/senda-site.git', branch: 'main', url: 'https://l' } },
};
const REQUESTS = [{ requester: { email: 'ana@example.com', kind: 'editor' }, path: '/magazine/ski/' }];

function fakeWorkspace(initial = {}) {
  const sites = {};
  return {
    sites,
    forSite(name) {
      const site = (sites[name] = sites[name] || { state: null, release: null, applied: [], ...initial });
      return {
        releaseDir: `/ws/${name}/release`,
        readState: async () => site.state,
        release: async () => site.release,
        releaseTextFiles: async () => [{ path: '/index.html', content: '<a href="/magazine/">M</a>' }],
        applyRelease: async ({ files, removed, state, meta, full }) => {
          site.applied.push({ paths: files.map((f) => f.path), removed, ...(full ? { full } : {}) });
          site.state = state;
          site.release = meta;
        },
      };
    },
  };
}

function harness({ report = { pages: [{ path: '/' }], warnings: [{ code: 'broken_link' }], removed: [] }, failOn = null, cloneMissing = false, workspace = fakeWorkspace() } = {}) {
  const git = [];
  const removed = [];
  const builds = [];
  const copies = [];
  const written = [];
  let ids = 0;
  const runner = createBuildRunner({
    exec: async (cmd, args, options) => {
      git.push({ args, env: options.env, cwd: options.cwd });
      if (failOn && args[0] === failOn) throw new Error(`${failOn} failed`);
      if (args[0] === 'clone' && cloneMissing) throw new Error('fatal: Remote branch main not found in upstream origin');
      if (args[0] === 'status') return { stdout: failOn === 'clean' ? '' : ' M docs/index.html\n' };
      if (args[0] === 'rev-parse' && args[1] === 'HEAD') return { stdout: 'abc123\n' };
      return { stdout: '' };
    },
    build: async (options) => {
      builds.push(options);
      if (failOn === 'build') throw new Error('theme broken');
      return { files: [{ path: '/index.html', content: 'x' }], report, state: { built: builds.length } };
    },
    makeStore: async (site) => `store:${site.name}`,
    workspace,
    copyDir: async (from, to) => copies.push([from, to]),
    writeFiles: async (files, dir) => written.push({ dir, paths: files.map((f) => f.path) }),
    makeTempDir: async () => '/tmp/run1',
    removeDir: async (dir) => removed.push(dir),
    deployToken: 'ghp_secret',
    gitEnv: { PATH: '/usr/bin' },
    clock: () => new Date('2026-10-12T10:00:00Z'),
    newId: () => `r${(ids += 1)}`,
  });
  return { runner, git, removed, builds, copies, written, workspace };
}

const RELEASE = { id: 'r1', builtAt: '2026-10-12T10:00:00.000Z', requester: 'ana@example.com', basePath: '' };

test('preview: builds incrementally into the workspace, with no git and no noindex build', async () => {
  const h = harness({ workspace: fakeWorkspace({ state: { previous: true } }) });
  const result = await h.runner.run(SITE, 'preview', REQUESTS);
  assert.deepStrictEqual(result, { status: 'published', pages: 1, warnings: [{ code: 'broken_link' }], commit: null, release: RELEASE });
  assert.deepStrictEqual(h.builds[0], {
    store: 'store:senda',
    previousState: { previous: true },
    images: { enabled: false },
    applyBasePath: false,
    forcePaths: ['/magazine/ski/'],
    codeVersion: null,
  });
  assert.deepStrictEqual(h.workspace.sites.senda.applied, [{ paths: ['/index.html'], removed: [] }]);
  assert.deepStrictEqual(h.workspace.sites.senda.state, { built: 1 });
  assert.deepStrictEqual(h.git, []);
});

test('preview: nothing rebuilt keeps the current release; removed pages still make a new one', async () => {
  const quiet = harness({ report: { pages: [], warnings: [], removed: [] }, workspace: fakeWorkspace({ release: RELEASE }) });
  assert.deepStrictEqual(await quiet.runner.run(SITE, 'preview', REQUESTS), { status: 'unchanged', pages: 0, warnings: [], commit: null, release: RELEASE });
  assert.deepStrictEqual(quiet.workspace.sites.senda.applied, []);
  const gone = harness({ report: { pages: [], warnings: [], removed: ['/old/'] }, workspace: fakeWorkspace({ release: RELEASE }) });
  assert.strictEqual((await gone.runner.run(SITE, 'preview', REQUESTS)).status, 'published');
  assert.deepStrictEqual(gone.workspace.sites.senda.applied, [{ paths: ['/index.html'], removed: ['/old/'] }]);
  const full = harness({ report: { pages: [{ path: '/' }], warnings: [], removed: [], full: true } });
  await full.runner.run(SITE, 'preview', REQUESTS);
  assert.deepStrictEqual(full.workspace.sites.senda.applied, [{ paths: ['/index.html'], removed: [], full: true }], 'a full build replaces the whole release');
});

test('publish: sends the current release as docs/ with .nojekyll, reads nothing from Drive, commits as the requester', async () => {
  const h = harness({ workspace: fakeWorkspace({ release: RELEASE }) });
  const result = await h.runner.run(SITE, 'live', REQUESTS);
  assert.deepStrictEqual(result, { status: 'published', pages: 0, warnings: [], release: RELEASE, commit: 'abc123' });
  assert.deepStrictEqual(h.builds, [], 'Drive is not read');
  assert.deepStrictEqual(h.git[0].args, ['clone', '--depth', '1', '--branch', 'main', '--single-branch', 'https://github.com/org/senda-site.git', '/tmp/run1']);
  assert.ok(h.git.some((c) => c.args.join(' ') === 'rm -r -q --ignore-unmatch docs'));
  assert.deepStrictEqual(h.copies, [['/ws/senda/release', path.join('/tmp/run1', 'docs')]]);
  assert.deepStrictEqual(h.written, [{ dir: path.join('/tmp/run1', 'docs'), paths: ['/.nojekyll'] }]);
  const commit = h.git.find((c) => c.args[0] === 'commit');
  assert.deepStrictEqual(commit.args, ['commit', '-m', 'Publish senda live']);
  assert.strictEqual(commit.env.GIT_AUTHOR_EMAIL, 'ana@example.com');
  assert.ok(h.git.some((c) => c.args.join(' ') === 'push origin main'));
  assert.deepStrictEqual(h.removed, [path.join('/tmp/run1', 'docs'), '/tmp/run1']);
});

test('publish: with no release yet, a preview is built first and that release goes live', async () => {
  const h = harness();
  const result = await h.runner.run(SITE, 'live', REQUESTS);
  assert.strictEqual(h.builds.length, 1);
  assert.deepStrictEqual([result.status, result.pages, result.release], ['published', 1, RELEASE]);
});

test('publish: the deploy token travels only in the git environment, never in arguments', async () => {
  const h = harness({ workspace: fakeWorkspace({ release: RELEASE }) });
  await h.runner.run(SITE, 'live', REQUESTS);
  for (const call of h.git) {
    assert.doesNotMatch(call.args.join(' '), /ghp_secret/);
    assert.strictEqual(call.env.GIT_CONFIG_KEY_0, 'http.extraHeader');
    assert.strictEqual(call.env.GIT_CONFIG_VALUE_0, `Authorization: Basic ${Buffer.from('x-access-token:ghp_secret').toString('base64')}`);
    assert.strictEqual(call.env.GIT_TERMINAL_PROMPT, '0');
    assert.strictEqual(call.env.PATH, '/usr/bin');
  }
});

test('publish: a first publish starts the branch; an unchanged tree commits nothing; system requests commit as SeedPage', async () => {
  const fresh = harness({ cloneMissing: true, workspace: fakeWorkspace({ release: RELEASE }) });
  await fresh.runner.run(SITE, 'live', REQUESTS);
  assert.deepStrictEqual(fresh.git.slice(1, 4).map((c) => c.args.join(' ')), ['init -q /tmp/run1', 'checkout -q --orphan main', 'remote add origin https://github.com/org/senda-site.git']);

  const clean = harness({ failOn: 'clean', workspace: fakeWorkspace({ release: RELEASE }) });
  const result = await clean.runner.run(SITE, 'live', [{ requester: { email: null, kind: 'system', trigger: 'drive' } }]);
  assert.deepStrictEqual([result.status, result.commit], ['unchanged', null]);
  assert.ok(!clean.git.some((c) => c.args[0] === 'push'));
  assert.strictEqual(clean.git[0].env.GIT_AUTHOR_EMAIL, 'seedpage@localhost');
});

test('failures carry their code, push nothing, and always clean up', async () => {
  const b = harness({ failOn: 'build' });
  await assert.rejects(b.runner.run(SITE, 'preview', REQUESTS), (err) => err.code === 'build_failed');
  await assert.rejects(b.runner.run(SITE, 'live', REQUESTS), (err) => err.code === 'build_failed');
  assert.ok(!b.git.some((c) => c.args[0] === 'push'));

  const p = harness({ failOn: 'push', workspace: fakeWorkspace({ release: RELEASE }) });
  await assert.rejects(p.runner.run(SITE, 'live', REQUESTS), (err) => err.code === 'publish_failed');
  assert.ok(p.removed.includes('/tmp/run1'));

  const c = harness({ failOn: 'clone', workspace: fakeWorkspace({ release: RELEASE }) });
  await assert.rejects(c.runner.run(SITE, 'live', REQUESTS), (err) => err.code === 'publish_failed');
});

test('run: a preview and a publish of one site never overlap; other sites run alongside', async () => {
  const events = [];
  let release = null;
  const gate = () => new Promise((r) => setImmediate(r));
  const runner = createBuildRunner({
    exec: async (cmd, args) => {
      if (args[0] === 'push') events.push('push');
      await gate();
      return { stdout: args[0] === 'status' ? ' M x\n' : '' };
    },
    build: async ({ store: rootFolderId }) => {
      events.push(`build ${rootFolderId} start`);
      await gate();
      await gate();
      events.push(`build ${rootFolderId} end`);
      return { files: [], report: { pages: [{ path: '/' }], warnings: [], removed: [] }, state: {} };
    },
    makeStore: async (site) => site.root,
    workspace: {
      forSite: () => ({
        releaseDir: '/ws',
        readState: async () => null,
        release: async () => release,
        applyRelease: async ({ meta }) => {
          release = meta;
        },
      }),
    },
    copyDir: async () => {},
    writeFiles: async () => {},
    makeTempDir: async () => '/tmp/x',
    removeDir: async () => {},
    deployToken: 't',
  });
  const other = { ...SITE, name: 'loja', root: 'R2' };
  await Promise.all([runner.run(SITE, 'preview', REQUESTS), runner.run(SITE, 'live', REQUESTS), runner.run(other, 'preview', REQUESTS)]);
  const senda = events.filter((e) => !e.includes('R2'));
  assert.deepStrictEqual(senda, ['build R1 start', 'build R1 end', 'push'], 'the publish waited for the preview and reused its release');
  assert.ok(events.indexOf('build R2 start') < events.indexOf('build R1 end'), 'another site is not held up');
});

test('publish: the live base path is applied to the copied release, and only then', async () => {
  const under = harness({ workspace: fakeWorkspace({ release: { ...RELEASE, basePath: '/senda-site' } }) });
  await under.runner.run(SITE, 'live', REQUESTS);
  assert.deepStrictEqual(under.written[0], { dir: path.join('/tmp/run1', 'docs'), paths: ['/index.html'] });
  const root = harness({ workspace: fakeWorkspace({ release: RELEASE }) });
  await root.runner.run(SITE, 'live', REQUESTS);
  assert.deepStrictEqual(root.written.map((w) => w.paths), [['/.nojekyll']]);
});

test('preview: the site theme sources reach the build as its theme loader', async () => {
  const builds = [];
  const loader = () => ({});
  const runner = createBuildRunner({
    exec: async () => ({ stdout: '' }),
    build: async (options) => {
      builds.push(options);
      return { files: [], report: { pages: [{ path: '/' }], warnings: [], removed: [] }, state: {} };
    },
    makeStore: async () => 'store',
    workspace: fakeWorkspace(),
    copyDir: async () => {},
    writeFiles: async () => {},
    makeTempDir: async () => '/tmp/x',
    removeDir: async () => {},
    deployToken: 't',
    themeLoaderFor: async (site) => (site.themes.length ? loader : undefined),
  });
  await runner.run({ name: 'senda', root: 'R', themes: [{ path: 'x' }], targets: {} }, 'preview', [{}]);
  assert.strictEqual(builds[0].loadTheme, loader);
});
