'use strict';

/**
 * An in-memory GitHub for tests: users, repositories with one branch, the Git Data API
 * (blobs, trees, commits, refs) and Pages. fetch(url, options) like the real one.
 */

const crypto = require('crypto');

function createFakeGitHub({ login = 'ana', token = 'TOKEN', orgs = [] } = {}) {
  const repos = new Map();
  const objects = new Map();
  const calls = [];
  let n = 0;
  const id = () => crypto.createHash('sha1').update(String((n += 1))).digest('hex');
  const blobSha = (bytes) => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  const treeSha = (files) => crypto.createHash('sha1').update(JSON.stringify([...files].sort())).digest('hex');

  function commitOf(files, parent, message) {
    const tree = treeSha(files);
    objects.set(tree, { kind: 'tree', files: new Map(files) });
    const sha = id();
    objects.set(sha, { kind: 'commit', tree, parent, message });
    return sha;
  }

  function newRepo(owner, body) {
    if (repos.has(`${owner}/${body.name}`)) return [422, { message: 'name already exists on this account' }];
    // without auto_init GitHub makes it empty: no branch, no commit
    const head = body.auto_init === false ? null : commitOf([['README.md', blobSha(Buffer.from('# x'))]], null, 'Initial commit');
    repos.set(`${owner}/${body.name}`, { description: body.description, private: Boolean(body.private), head, pages: null });
    return [201, { name: body.name, owner: { login: owner } }];
  }

  const routes = [
    ['GET', /^\/user$/, () => ({ login })],
    ['GET', /^\/repos\/([^/]+)\/([^/]+)$/, (o, r) => (repos.has(`${o}/${r}`) ? { name: r, owner: { login: o }, description: repos.get(`${o}/${r}`).description, private: repos.get(`${o}/${r}`).private } : null)],
    ['GET', /^\/repos\/([^/]+)\/([^/]+)\/commits\?per_page=2$/, (o, r) => {
      const repo = repos.get(`${o}/${r}`);
      if (!repo) return null;
      if (!repo.head) return [409, { message: 'Git Repository is empty.' }];
      const list = [];
      for (let sha = repo.head; sha && list.length < 2; sha = objects.get(sha).parent) list.push({ sha, commit: { message: objects.get(sha).message } });
      return [200, list];
    }],
    ['POST', /^\/user\/repos$/, (body) => newRepo(login, body)],
    // an organization the account is not a member of is not found
    ['POST', /^\/orgs\/([^/]+)\/repos$/, (org, body) => (orgs.includes(org) ? newRepo(org, body) : [404, { message: 'Not Found' }])],
    ['GET', /^\/repos\/([^/]+)\/([^/]+)\/git\/ref\/heads\/main$/, (o, r) => ({ object: { sha: repos.get(`${o}/${r}`).head } })],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/git\/commits\/(\w+)$/, (sha) => ({ tree: { sha: objects.get(sha).tree } })],
    ['GET', /^\/repos\/[^/]+\/[^/]+\/git\/trees\/(\w+)\?recursive=1$/, (sha) => ({ tree: [...objects.get(sha).files].map(([path, s]) => ({ path, sha: s, type: 'blob' })) })],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/git\/blobs$/, (body) => {
      const sha = blobSha(Buffer.from(body.content, 'base64'));
      objects.set(sha, { kind: 'blob', content: Buffer.from(body.content, 'base64') });
      return [201, { sha }];
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/git\/trees$/, (body) => {
      const files = new Map(objects.get(body.base_tree).files);
      for (const e of body.tree) {
        if (e.sha === null) files.delete(e.path);
        else if (!objects.has(e.sha)) return [422, { message: `blob ${e.sha} not found` }];
        else files.set(e.path, e.sha);
      }
      const sha = treeSha(files);
      objects.set(sha, { kind: 'tree', files });
      return [201, { sha }];
    }],
    ['POST', /^\/repos\/[^/]+\/[^/]+\/git\/commits$/, (body) => {
      const sha = id();
      objects.set(sha, { kind: 'commit', tree: body.tree, parent: body.parents[0], message: body.message });
      return [201, { sha }];
    }],
    ['PATCH', /^\/repos\/([^/]+)\/([^/]+)\/git\/refs\/heads\/main$/, (o, r, body) => {
      repos.get(`${o}/${r}`).head = body.sha;
      return { object: { sha: body.sha } };
    }],
    ['POST', /^\/repos\/([^/]+)\/([^/]+)\/pages$/, (o, r, body) => {
      const repo = repos.get(`${o}/${r}`);
      if (repo.pages) return [409, { message: 'already enabled' }];
      repo.pages = { source: body.source, html_url: `https://${o}.github.io/${r}/` };
      return [201, repo.pages];
    }],
    ['GET', /^\/repos\/([^/]+)\/([^/]+)\/pages$/, (o, r) => repos.get(`${o}/${r}`).pages],
    // a domain is taken as given; HTTPS is refused until GitHub has the domain's certificate (pages.certified)
    ['PUT', /^\/repos\/([^/]+)\/([^/]+)\/pages$/, (o, r, body) => {
      const pages = repos.get(`${o}/${r}`)?.pages;
      if (!pages) return null;
      if ('cname' in body) pages.cname = body.cname;
      if ('https_enforced' in body) {
        if (!pages.certified) return [404, { message: 'The certificate does not exist yet' }];
        pages.https_enforced = body.https_enforced;
      }
      return [204, null];
    }],
    ['GET', /^\/repos\/([^/]+)\/([^/]+)\/pages\/builds\/latest$/, (o, r) => (repos.get(`${o}/${r}`).pages ? { status: 'built' } : null)],
    ['POST', /^\/repos\/([^/]+)\/([^/]+)\/pages\/builds$/, () => ({ status: 'queued' })],
  ];

  async function fetch(url, { method = 'GET', headers = {}, body } = {}) {
    const path = url.replace('https://api.github.com', '');
    calls.push(`${method} ${path}`);
    const reply = (status, json) => ({ ok: status < 400, status, statusText: '', json: async () => json });
    if (headers.authorization !== `Bearer ${token}`) return reply(401, { message: 'Bad credentials' });
    for (const [m, re, handler] of routes) {
      const match = method === m && path.match(re);
      if (!match) continue;
      const out = handler(...match.slice(1), body ? JSON.parse(body) : undefined);
      if (out === null) return reply(404, { message: 'Not Found' });
      return Array.isArray(out) ? reply(...out) : reply(200, out);
    }
    return reply(404, { message: `no route ${method} ${path}` });
  }

  /** The files of a repository's branch: { path: text } */
  const filesOf = (repo) => {
    const tree = objects.get(objects.get(repos.get(repo).head).tree);
    return Object.fromEntries([...tree.files].map(([path, sha]) => [path, objects.get(sha)?.content?.toString() ?? '(initial)']));
  };
  return { fetch, repos, calls, filesOf, login };
}

module.exports = { createFakeGitHub };
