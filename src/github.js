'use strict';

/**
 * The GitHub REST API, enough to put a site online without git installed: the
 * signed-in account, a repository for the site, its files as one commit (Git
 * Data API, uploading only the files that changed) and GitHub Pages.
 */

const crypto = require('crypto');
const { createLimiter } = require('./map-limit');

const API = 'https://api.github.com';
const UPLOADS_AT_ONCE = 6;

class GitHubError extends Error {
  constructor(status, message) {
    super(`GitHub ${status}: ${message}`);
    this.status = status;
  }
}

/** The id git gives a file's content, to skip uploading what the repository already has. */
const blobSha = (content) => {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(String(content));
  return crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
};

function createGitHub({ token, fetch = globalThis.fetch, api = API }) {
  async function request(method, path, body) {
    const res = await fetch(`${api}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const json = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) throw new GitHubError(res.status, json.message || res.statusText || 'error');
    return json;
  }
  const missing = (err) => {
    if (err.status === 404) return null;
    throw err;
  };

  return {
    request,
    /** The signed-in account's login. */
    login: async () => (await request('GET', '/user')).login,
    repo: (owner, name) => request('GET', `/repos/${owner}/${name}`).catch(missing),
    /** Deletes a repository (the token needs the delete_repo scope); one already gone is fine. */
    deleteRepo: (owner, name) => request('DELETE', `/repos/${owner}/${name}`).catch(missing),
    /**
     * A new repository in the organization `org` when given: public with a first commit (so its branch
     * exists) unless asked `private`, or `init: false` for an empty one that a folder's history is sent to.
     */
    createRepo: (name, description, org, { private: hidden = false, init = true } = {}) =>
      request('POST', org ? `/orgs/${org}/repos` : '/user/repos', { name, description, private: hidden, auto_init: init, has_issues: false, has_wiki: false }),
    /** Whether a repository holds nothing yet but, at most, GitHub's first commit (GitHub answers 409 for none). */
    async isEmpty(owner, name) {
      const commits = await request('GET', `/repos/${owner}/${name}/commits?per_page=2`).catch((err) => {
        if (err.status === 409) return [];
        throw err;
      });
      return commits.length <= 1;
    },

    /**
     * Replaces the folder `dir` of the branch with `files` ([{ path, content, binary }]) in one
     * commit -> the commit's sha, or null when nothing changed.
     */
    async publish({ owner, repo, branch = 'main', dir = 'docs', files, message }) {
      const base = `/repos/${owner}/${repo}/git`;
      const head = (await request('GET', `${base}/ref/heads/${branch}`)).object.sha;
      const rootTree = (await request('GET', `${base}/commits/${head}`)).tree.sha;
      const existing = (await request('GET', `${base}/trees/${rootTree}?recursive=1`)).tree.filter((e) => e.type === 'blob');
      const have = new Map(existing.map((e) => [e.path, e.sha]));
      const wanted = new Map(files.map((f) => [`${dir}/${f.path.replace(/^\//, '')}`, f]));
      const limit = createLimiter(UPLOADS_AT_ONCE);
      const entries = await Promise.all(
        [...wanted].map(([path, file]) =>
          limit(async () => {
            const sha = blobSha(file.content);
            if (have.get(path) !== sha) {
              const bytes = Buffer.isBuffer(file.content) ? file.content : Buffer.from(String(file.content));
              await request('POST', `${base}/blobs`, { content: bytes.toString('base64'), encoding: 'base64' });
            }
            return { path, mode: '100644', type: 'blob', sha };
          })
        )
      );
      // files of the folder that the site no longer has are deleted
      const gone = existing.filter((e) => e.path.startsWith(`${dir}/`) && !wanted.has(e.path)).map((e) => ({ path: e.path, mode: '100644', type: 'blob', sha: null }));
      const tree = (await request('POST', `${base}/trees`, { base_tree: rootTree, tree: [...entries, ...gone] })).sha;
      if (tree === rootTree) return null;
      const commit = (await request('POST', `${base}/commits`, { message, tree, parents: [head] })).sha;
      await request('PATCH', `${base}/refs/heads/${branch}`, { sha: commit });
      return commit;
    },

    /** Turns GitHub Pages on for the branch's folder (already on is fine) -> the site's address. */
    async enablePages({ owner, repo, branch = 'main', path = '/docs' }) {
      await request('POST', `/repos/${owner}/${repo}/pages`, { source: { branch, path } }).catch((err) => {
        if (err.status !== 409) throw err;
      });
      return (await request('GET', `/repos/${owner}/${repo}/pages`)).html_url;
    },

    /**
     * The site's own domain on Pages (null: none), and HTTPS on it, which GitHub refuses until it
     * has the domain's certificate (minutes to hours after the DNS points at it): asked again next time.
     */
    async setPagesDomain({ owner, repo, domain }) {
      await request('PUT', `/repos/${owner}/${repo}/pages`, { cname: domain || null });
      if (domain) await request('PUT', `/repos/${owner}/${repo}/pages`, { https_enforced: true }).catch(() => {});
    },

    /** The state of the latest Pages build: built, building, errored... */
    pagesBuild: async (owner, repo) => (await request('GET', `/repos/${owner}/${repo}/pages/builds/latest`).catch(missing))?.status || null,

    /** Asks GitHub Pages to build the site again from the branch as it is now. */
    rebuildPages: async (owner, repo) => {
      await request('POST', `/repos/${owner}/${repo}/pages/builds`);
    },
  };
}

module.exports = { createGitHub, GitHubError, blobSha };
