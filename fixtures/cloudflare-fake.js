'use strict';

/**
 * An in-memory Cloudflare for tests: API tokens, accounts, Pages projects and Direct Upload
 * (upload tokens, assets keyed by hash, deployments). fetch(url, options) like the real one.
 * Like Cloudflare, a file whose key is not its hash is accepted and then not served.
 * `node fixtures/cloudflare-fake.js --serve [port]` runs it over HTTP for checks in `npm start`.
 */

const crypto = require('crypto');
const { blake3 } = require('@noble/hashes/blake3');

const API = 'https://api.cloudflare.com/client/v4';

const hashOf = (base64, path) => {
  const name = path.split('/').pop();
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : '';
  return Buffer.from(blake3(Buffer.from(base64 + ext))).toString('hex').slice(0, 32);
};

/**
 * tokens: { token: { accounts: [{ id, name }], pages: true|false } }; taken: subdomains used by
 * other people (a project of that name gets a suffix, as on Cloudflare)
 */
function createFakeCloudflare({ tokens = { 'test-token': { accounts: [{ id: 'acc1', name: "Ana's account" }], pages: true } }, taken = [], api = API } = {}) {
  const projects = new Map();
  const assets = new Map();
  const jwts = new Map();
  const calls = [];
  const failing = new Set();
  let n = 0;

  const ok = (result) => [200, { success: true, errors: [], messages: [], result }];
  const fail = (status, code, message) => [status, { success: false, errors: [{ code, message }], messages: [], result: null }];

  const accountRoutes = [
    ['GET', /^\/accounts\/([^/]+)\/pages\/projects\/([^/]+)$/, (a, p) => (projects.has(`${a}/${p}`) ? ok(projects.get(`${a}/${p}`).info) : fail(404, 8000007, 'Project not found'))],
    ['POST', /^\/accounts\/([^/]+)\/pages\/projects$/, (a, body) => {
      if (projects.has(`${a}/${body.name}`)) return fail(409, 8000002, 'A project with this name already exists');
      const subdomain = taken.includes(body.name) ? `${body.name}-${crypto.createHash('sha1').update(body.name).digest('hex').slice(0, 4)}.pages.dev` : `${body.name}.pages.dev`;
      const info = { name: body.name, subdomain, production_branch: body.production_branch };
      projects.set(`${a}/${body.name}`, { info, deployments: [] });
      return ok(info);
    }],
    ['GET', /^\/accounts\/([^/]+)\/pages\/projects\/([^/]+)\/upload-token$/, (a, p) => {
      if (!projects.has(`${a}/${p}`)) return fail(404, 8000007, 'Project not found');
      const jwt = `jwt-${(n += 1)}`;
      jwts.set(jwt, `${a}/${p}`);
      return ok({ jwt });
    }],
    ['POST', /^\/accounts\/([^/]+)\/pages\/projects\/([^/]+)\/deployments$/, async (a, p, form) => {
      const project = projects.get(`${a}/${p}`);
      if (!project) return fail(404, 8000007, 'Project not found');
      const manifest = JSON.parse(form.get('manifest'));
      const files = {};
      for (const [path, key] of Object.entries(manifest)) {
        const asset = assets.get(key);
        // a key that is not the file's hash: deployed, and served as not found
        if (asset && hashOf(asset.value, path) === key) files[path] = { content: Buffer.from(asset.value, 'base64'), contentType: asset.contentType };
      }
      for (const special of ['_headers', '_redirects']) {
        const blob = form.get(special);
        if (blob) files[`/${special}`] = { content: Buffer.from(await blob.text()), contentType: 'text/plain' };
      }
      const id = `dep${(n += 1)}`;
      project.deployments.push({ id, branch: form.get('branch'), files });
      return ok({ id, url: `https://${id}.${project.info.subdomain}`, latest_stage: { name: 'deploy', status: 'success' } });
    }],
  ];

  const assetRoutes = [
    ['POST', /^\/pages\/assets\/check-missing$/, (body) => ok(body.hashes.filter((h) => !assets.has(h)))],
    ['POST', /^\/pages\/assets\/upload$/, (body) => {
      for (const file of body) assets.set(file.key, { value: file.value, contentType: file.metadata.contentType });
      return ok({ successful_key_count: body.length });
    }],
    ['POST', /^\/pages\/assets\/upsert-hashes$/, () => ok(null)],
  ];

  const reply = (status, json) => ({ ok: status < 400, status, statusText: '', json: async () => json });

  async function fetch(url, { method = 'GET', headers = {}, body } = {}) {
    const path = url.replace(api, '');
    calls.push(`${method} ${path}`);
    if (failing.has(path.split('/').slice(0, 5).join('/')) || failing.has(path)) return reply(500, { success: false, errors: [{ code: 1, message: 'Internal' }] });
    const bearer = (headers.authorization || '').replace(/^Bearer /, '');
    const parsed = body instanceof FormData ? body : body ? JSON.parse(body) : undefined;
    if (path.startsWith('/pages/assets/')) {
      if (!jwts.has(bearer)) return reply(...fail(401, 8000000, 'Invalid upload token'));
      for (const [m, re, handler] of assetRoutes) {
        const match = method === m && path.match(re);
        if (match) return reply(...handler(parsed));
      }
      return reply(404, { success: false });
    }
    const token = tokens[bearer];
    if (!token) return reply(...fail(401, 1000, 'Invalid API Token'));
    if (method === 'GET' && path === '/user/tokens/verify') return reply(...ok({ id: 'tok', status: 'active' }));
    if (method === 'GET' && path === '/accounts') return reply(...ok(token.accounts));
    for (const [m, re, handler] of accountRoutes) {
      const match = method === m && path.match(re);
      if (!match) continue;
      if (!token.accounts.some((a) => a.id === match[1])) return reply(...fail(403, 9109, 'Unauthorized to access requested resource'));
      if (!token.pages) return reply(...fail(403, 10000, 'Authentication error'));
      return reply(...(await handler(...match.slice(1), parsed)));
    }
    return reply(404, { success: false, errors: [{ code: 7003, message: `no route ${method} ${path}` }] });
  }

  /** The files a project serves now: { path: text }, only those deployed under their true hash. */
  const served = (account, project) => {
    const last = projects.get(`${account}/${project}`)?.deployments.at(-1);
    return last ? Object.fromEntries(Object.entries(last.files).map(([p, f]) => [p, f.content.toString()])) : null;
  };
  return { fetch, projects, assets, calls, served, failing, hashOf };
}

/** The fake over HTTP, on 127.0.0.1, for SEEDPAGE_CLOUDFLARE_API. */
function serveFakeCloudflare({ port = 0, ...options } = {}) {
  const http = require('http');
  const fake = createFakeCloudflare({ ...options, api: '' });
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks);
    const type = req.headers['content-type'] || '';
    const body = type.startsWith('multipart/form-data') ? await new Response(raw, { headers: { 'content-type': type } }).formData() : raw.length ? raw.toString() : undefined;
    const out = await fake.fetch(req.url, { method: req.method, headers: req.headers, body });
    res.writeHead(out.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(await out.json()));
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, fake, url: `http://127.0.0.1:${server.address().port}` })));
}

/* c8 ignore start */
if (require.main === module && process.argv[2] === '--serve') {
  serveFakeCloudflare({ port: Number(process.argv[3]) || 0 }).then(({ url }) => console.log(`fake Cloudflare at ${url} (token: test-token)`));
}
/* c8 ignore stop */

module.exports = { createFakeCloudflare, serveFakeCloudflare };
