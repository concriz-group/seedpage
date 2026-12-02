'use strict';


/**
 * Builds and publishes one site.
 *
 * - Preview: an incremental build from Drive into the service's workspace. It
 *   produces the release (the live files, with site paths) and its preview; no
 *   git is involved.
 * - Publish: the current release goes to the live git branch as `docs/` (with
 *   `.nojekyll`, which GitHub Pages serves as is), committed as the requester.
 *   Drive is not read: what was previewed is what goes live. With no release
 *   yet, a preview is built first and that release is published.
 *
 * A failure before the push leaves the branch as it was. The deploy token
 * reaches git only through its environment.
 */

const crypto = require('crypto');
const path = require('path');
const { ServiceError } = require('./service-error');
const { createGitPublisher } = require('./publish');
const { createLimiter } = require('./map-limit');
const { withBasePath } = require('./base-path');

const SITE_DIR = 'docs';

const fail = (code) => (err) => {
  throw Object.assign(new ServiceError(code), { cause: err });
};

function createBuildRunner({
  exec,
  build,
  makeStore,
  workspace,
  copyDir,
  writeFiles,
  makeTempDir,
  removeDir,
  deployToken,
  gitEnv = {},
  codeVersion = null,
  themeLoaderFor = async () => undefined,
  clock = () => new Date(),
  newId = () => crypto.randomUUID(),
}) {
  const auth = `Basic ${Buffer.from(`x-access-token:${deployToken}`).toString('base64')}`;
  const requesterOf = (requests) => requests.find((r) => r.requester?.email)?.requester || null;

  async function preview(site, requests) {
    const ws = workspace.forSite(site.name);
    const current = await ws.release();
    const loadTheme = await themeLoaderFor(site).catch(fail('build_failed'));
    const { files, report, state, basePath = '' } = await build({
      store: await makeStore(site),
      ...(loadTheme ? { loadTheme } : {}),
      previousState: await ws.readState(),
      images: site.images || {},
      applyBasePath: false,
      forcePaths: [...new Set(requests.map((r) => r.path).filter(Boolean))],
      codeVersion,
    }).catch(fail('build_failed'));
    const outcome = { pages: report.pages.length, warnings: report.warnings, commit: null };
    if (current && report.pages.length === 0 && !(report.removed || []).length) {
      return { status: 'unchanged', ...outcome, release: current };
    }
    const release = { id: newId(), builtAt: clock().toISOString(), requester: requesterOf(requests)?.email || null, basePath };
    await ws.applyRelease({ files, removed: report.removed || [], state, meta: release, full: Boolean(report.full) });
    return { status: 'published', ...outcome, release };
  }

  async function publish(site, requests) {
    const ws = workspace.forSite(site.name);
    const built = (await ws.release()) ? null : await preview(site, requests);
    const release = await ws.release();
    const target = site.targets.live;
    const requester = requesterOf(requests);
    const env = {
      ...gitEnv,
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'http.extraHeader',
      GIT_CONFIG_VALUE_0: `Authorization: ${auth}`,
      GIT_AUTHOR_NAME: requester?.email || 'SeedPage',
      GIT_AUTHOR_EMAIL: requester?.email || 'seedpage@localhost',
      GIT_COMMITTER_NAME: 'SeedPage',
      GIT_COMMITTER_EMAIL: 'seedpage@localhost',
    };
    const dir = await makeTempDir();
    const git = (...args) => exec('git', args, { cwd: dir, env });
    const outcome = { pages: built ? built.pages : 0, warnings: built ? built.warnings : [], release };
    try {
      await exec('git', ['clone', '--depth', '1', '--branch', target.branch, '--single-branch', target.repo, dir], { env }).catch(async (err) => {
        if (!/Remote branch .* not found/.test(err.message)) throw err;
        await git('init', '-q', dir);
        await git('checkout', '-q', '--orphan', target.branch);
        await git('remote', 'add', 'origin', target.repo);
      }).catch(fail('publish_failed'));

      const siteDir = path.join(dir, SITE_DIR);
      await git('rm', '-r', '-q', '--ignore-unmatch', SITE_DIR).catch(fail('publish_failed'));
      await removeDir(siteDir);
      await copyDir(ws.releaseDir, siteDir);
      // the release keeps site paths; the live host may serve it under a base path (feature 007)
      if (release.basePath) await writeFiles(withBasePath(await ws.releaseTextFiles(), release.basePath), siteDir);
      await writeFiles([{ path: '/.nojekyll', content: '' }], siteDir);
      const publisher = createGitPublisher({
        cwd: dir,
        branch: target.branch,
        exec: (cmd, args, options) => exec(cmd, args, { ...options, env }),
        message: () => `Publish ${site.name} live`,
      });
      const published = await publisher.publish().catch(fail('publish_failed'));
      if (!published.published) return { status: 'unchanged', ...outcome, commit: null };
      const { stdout } = await git('rev-parse', 'HEAD');
      return { status: 'published', ...outcome, commit: stdout.trim() };
    } finally {
      await removeDir(dir);
    }
  }

  // One site's preview and publish never overlap: a publish sends a whole release.
  const locks = new Map();
  const lockOf = (name) => {
    if (!locks.has(name)) locks.set(name, createLimiter(1));
    return locks.get(name);
  };

  return {
    run: (site, targetName, requests) =>
      lockOf(site.name)(() => (targetName === 'live' ? publish(site, requests) : preview(site, requests))),
  };
}

module.exports = { createBuildRunner };
