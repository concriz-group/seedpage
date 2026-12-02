'use strict';

/**
 * A site kept on GitHub (storage.md, phase 4): made from a starter as a repository in the
 * person's account, its files in a folder of SeedPage home (files-store.js), kept in step by
 * site-sync.js; and its address written in its settings before publishing.
 *
 *   createGitSite({ github, token, pkg, values, owner, visibility, pagesRepo, sourcesRepo, images, sitesDir, say })
 *     -> { dir, owner, repo, url, pages?, private? }
 *     owner: an organization to make the repositories in, the person's own account when empty;
 *     visibility 'private': the sources in a private repository (repo), the published pages in a public
 *     one of their own (pages), both names checked before anything is made
 *   createLocalSite({ pkg, values, images, sitesDir, say }) -> { dir }: the same folder with its own
 *     history and no repository anywhere else, a site only on this computer
 *   setFolderAddress({ dir, token, url }) the site's address in conf/site.json as a commit, and every commit sent
 */

const fs = require('node:fs');
const path = require('node:path');
const { starterFolder, writeFolder } = require('./files-site');
const { createGitRepo } = require('./git-repo');
const { freeName } = require('./put-online');
const { slugify } = require('./doc-content');

const DESCRIPTION = 'A site made with SeedPage';
const SITE_FILE = 'conf/site.json';
// a wizard error code (wizard-routes.js), not a build warning
const OWNER_REFUSED = 'github_owner';
const githubUrl = (owner, repo) => `https://github.com/${owner}/${repo}`;

/** A folder of SeedPage home not taken yet: bistro, bistro-2... */
function freeFolder(sitesDir, name) {
  for (let i = 1; ; i += 1) {
    const dir = path.join(sitesDir, i === 1 ? name : `${name}-${i}`);
    if (!fs.existsSync(dir)) return dir;
  }
}

/** GitHub refused a repository in the organization: not a member, or the organization does not allow SeedPage. */
const ownerRefused = (owner) => Object.assign(new Error(`GitHub did not create the repository in ${owner}`), { code: OWNER_REFUSED, details: { owner } });

const refusal = (code, details) => Object.assign(new Error(code), { code, details });

/**
 * A name the site may use in owner: free, or a repository SeedPage made in an attempt that failed
 * after it (empty, with SeedPage's description), used again -> { repo, reuse }
 */
async function nameFor(github, owner, repo) {
  const found = await github.repo(owner, repo);
  if (!found) return { repo, reuse: false };
  if (found.description === DESCRIPTION && (await github.isEmpty(owner, repo))) return { repo, reuse: true };
  throw refusal('repo_taken', { repo: `${owner}/${repo}` });
}

/**
 * The site's repositories, made in order (the public one first, so an organization that refuses
 * SeedPage refuses before anything private exists), then `fill(sources)` puts the site in them;
 * a failure after a repository was made names it (partial) -> { owner, sources, pages, hidden, out }
 * emptySources: the sources repository without GitHub's first commit, for a folder's own history.
 */
async function withRepos({ github, owner: wanted, title, visibility, pagesRepo, sourcesRepo, emptySources = false, say }, fill) {
  const login = await github.login();
  // an organization the person belongs to, or their own account
  const org = wanted && wanted.toLowerCase() !== login.toLowerCase() ? wanted : null;
  const owner = org || login;
  const hidden = visibility === 'private';
  // with private sources the published pages have a public repository of their own
  const plan = [];
  if (hidden) {
    const pages = pagesRepo || (await freeName(github, owner, title));
    const sources = sourcesRepo || (await freeName(github, owner, `${title}-source`));
    if (pages === sources) throw refusal('same_repo', {});
    plan.push({ ...(await nameFor(github, owner, pages)), private: false }, { ...(await nameFor(github, owner, sources)), private: true, sources: true });
  } else {
    plan.push({ ...(sourcesRepo ? await nameFor(github, owner, sourcesRepo) : { repo: await freeName(github, owner, title), reuse: false }), private: false, sources: true });
  }
  const made = [];
  try {
    for (const step of plan.filter((p) => !p.reuse)) {
      say('creatingRepo', { repo: `${owner}/${step.repo}`, private: step.private });
      await github.createRepo(step.repo, DESCRIPTION, org || undefined, { private: step.private, init: !(emptySources && step.sources) }).catch((err) => {
        throw org && [403, 404].includes(err.status) ? ownerRefused(org) : err;
      });
      made.push(step.repo);
    }
    const sources = plan[plan.length - 1].repo;
    await fill(owner, sources, plan[0].repo);
    return { owner, repo: sources, url: githubUrl(owner, sources), ...(hidden ? { pages: plan[0].repo, private: true } : {}) };
  } catch (err) {
    throw made.length && !err.details?.owner ? refusal('partial', { repos: made.map((r) => `${owner}/${r}`) }) : err;
  }
}

async function createGitSite({ github, token, pkg, values, owner = '', visibility = 'public', pagesRepo = '', sourcesRepo = '', images, sitesDir, say = () => {}, remoteOf = (o, repo) => `${githubUrl(o, repo)}.git`, makeRepo = createGitRepo }) {
  let dir = null;
  const out = await withRepos({ github, owner, title: values.name || pkg.manifest.title, visibility, pagesRepo, sourcesRepo, say }, async (o, sources, first) => {
    dir = freeFolder(sitesDir, first);
    const git = makeRepo({ dir, token });
    await git.clone({ url: remoteOf(o, sources) });
    await writeFolder(dir, starterFolder(pkg, { values, images }));
    await git.commit('Start the site');
    say('sendingSite');
    await git.push();
  });
  return { dir, ...out };
}

/**
 * moveToGitHub({ github, token, dir, title, owner, visibility, pagesRepo, sourcesRepo, say })
 *   -> { owner, repo, url, pages?, private? }: a site only on this computer sent, with its whole
 *   history, to new repositories chosen as when a site is created; its folder stays where it is.
 */
async function moveToGitHub({ github, token, dir, title, owner = '', visibility = 'private', pagesRepo = '', sourcesRepo = '', say = () => {}, remoteOf = (o, repo) => `${githubUrl(o, repo)}.git`, makeRepo = createGitRepo }) {
  return withRepos({ github, owner, title, visibility, pagesRepo, sourcesRepo, emptySources: true, say }, async (o, sources) => {
    const git = makeRepo({ dir, token });
    await git.setRemote(remoteOf(o, sources));
    say('movingHistory');
    await git.push();
  });
}

async function createLocalSite({ pkg, values, images, sitesDir, say = () => {}, makeRepo = createGitRepo }) {
  say('creatingFolder');
  const dir = freeFolder(sitesDir, slugify(values.name || pkg.manifest.title) || 'site');
  await writeFolder(dir, starterFolder(pkg, { values, images }));
  await makeRepo({ dir }).init({});
  return { dir };
}

/** The `domain` row of the site's settings (a `key | value` tab) set to url -> whether it changed. */
function withAddress(tabs, url) {
  const rows = tabs.site || [['key', 'value']];
  const at = rows.findIndex((row) => row[0] === 'domain');
  if (at >= 0 && rows[at][1] === url) return null;
  const site = at >= 0 ? rows.map((row, i) => (i === at ? ['domain', url] : row)) : [...rows, ['domain', url]];
  return { ...tabs, site };
}

/** folderAddress(dir) -> the site's address in its conf/site.json, '' when it has none */
function folderAddress(dir) {
  const file = path.join(dir, ...SITE_FILE.split('/'));
  if (!fs.existsSync(file)) return '';
  const row = (JSON.parse(fs.readFileSync(file, 'utf8')).site || []).find((r) => r[0] === 'domain');
  return row ? String(row[1] || '') : '';
}

async function setFolderAddress({ dir, token, url, makeRepo = createGitRepo }) {
  const file = path.join(dir, ...SITE_FILE.split('/'));
  const changed = withAddress(JSON.parse(fs.readFileSync(file, 'utf8')), url);
  const git = makeRepo({ dir, token });
  if (changed) {
    fs.writeFileSync(file, `${JSON.stringify(changed, null, 2)}\n`);
    await git.commit('Site address');
  }
  // what is published is on GitHub too, with the changes not sent yet
  await git.push();
}

module.exports = { createGitSite, createLocalSite, moveToGitHub, setFolderAddress, folderAddress, withAddress, freeFolder };
