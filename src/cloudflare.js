'use strict';

/**
 * The Cloudflare API, enough to publish a site on Cloudflare Pages without Wrangler: the token
 * and its accounts, a Pages project, and Direct Upload (only the files Cloudflare does not hold
 * yet are sent, then a deployment names every file by its hash).
 */

const { blake3 } = require('@noble/hashes/blake3');
const { contentTypeOf } = require('./preview-file');

const API = 'https://api.cloudflare.com/client/v4';
// Wrangler's own limits for one upload request
const BUCKET = { files: 5000, bytes: 40 * 1024 * 1024 };
const TRIES = 3;
// files Cloudflare reads as rules, sent beside the deployment rather than as assets
const RULE_FILES = ['/_headers', '/_redirects'];

const CODES = { 401: 'cloudflare_token_invalid', 403: 'cloudflare_permission' };

class CloudflareError extends Error {
  constructor(status, message) {
    super(`Cloudflare ${status}: ${message}`);
    this.status = status;
    this.code = CODES[status] || 'cloudflare_failed';
  }
}

const bytesOf = (content) => (Buffer.isBuffer(content) ? content : Buffer.from(String(content)));

/**
 * The key Cloudflare gives a file: BLAKE3 of its base64 text followed by its extension, 32 hex
 * characters (Wrangler's hashFile). Cloudflare accepts any key but serves a file only under this one.
 */
function fileHash(path, content) {
  const name = path.split('/').pop();
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : '';
  return Buffer.from(blake3(Buffer.from(bytesOf(content).toString('base64') + ext))).toString('hex').slice(0, 32);
}

/** buckets(files [{ size }], limits) -> groups to upload together, each within the limits */
function buckets(files, limits = BUCKET) {
  const out = [];
  let current = [];
  let size = 0;
  for (const file of files) {
    if (current.length && (current.length >= limits.files || size + file.size > limits.bytes)) {
      out.push(current);
      current = [];
      size = 0;
    }
    current.push(file);
    size += file.size;
  }
  if (current.length) out.push(current);
  return out;
}

function createCloudflare({ token, fetch = globalThis.fetch, api = API }) {
  async function call(method, path, { body, bearer = token } = {}) {
    const form = body instanceof FormData;
    const res = await fetch(`${api}${path}`, {
      method,
      headers: { authorization: `Bearer ${bearer}`, ...(body && !form ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) throw new CloudflareError(res.status, json.errors?.[0]?.message || res.statusText || 'error');
    return json.result;
  }
  const missing = (err) => {
    if (err.status === 404) return null;
    throw err;
  };
  async function tried(work) {
    for (let i = 1; ; i += 1) {
      try {
        return await work();
      } catch (err) {
        if (i >= TRIES || !(err.status >= 500)) throw err;
      }
    }
  }
  const projectOf = (p) => ({ name: p.name, subdomain: p.subdomain });

  return {
    /** Whether the token is valid and active. */
    verify: async () => (await call('GET', '/user/tokens/verify')).status === 'active',
    /** The accounts the token reaches: [{ id, name }] */
    accounts: async () => (await call('GET', '/accounts')).map((a) => ({ id: a.id, name: a.name })),
    project: async (account, name) => {
      const p = await call('GET', `/accounts/${account}/pages/projects/${name}`).catch(missing);
      return p && projectOf(p);
    },
    createProject: async (account, name) => projectOf(await call('POST', `/accounts/${account}/pages/projects`, { body: { name, production_branch: 'main' } })),

    /**
     * Publishes `files` ([{ path, content }]) as the project's production deployment -> { sent, total, url }
     * Progress: cloudflareChecking { count }, cloudflareUploading { count, total }, cloudflareDeploying.
     */
    async deploy({ account, project, files, say = () => {} }) {
      const base = `/accounts/${account}/pages/projects/${project}`;
      const { jwt } = await call('GET', `${base}/upload-token`);
      const assets = files.filter((f) => !RULE_FILES.includes(f.path)).map((f) => ({ path: f.path, bytes: bytesOf(f.content), key: fileHash(f.path, f.content) }));
      const hashes = [...new Set(assets.map((a) => a.key))];
      say('cloudflareChecking', { count: assets.length });
      const wanted = new Set(await call('POST', '/pages/assets/check-missing', { body: { hashes }, bearer: jwt }));
      const toSend = [...new Map(assets.filter((a) => wanted.has(a.key)).map((a) => [a.key, { ...a, size: a.bytes.length }])).values()];
      say('cloudflareUploading', { count: toSend.length, total: assets.length });
      for (const bucket of buckets(toSend)) {
        const body = bucket.map((a) => ({ key: a.key, value: a.bytes.toString('base64'), metadata: { contentType: contentTypeOf(a.path) }, base64: true }));
        await tried(() => call('POST', '/pages/assets/upload', { body, bearer: jwt }));
      }
      await call('POST', '/pages/assets/upsert-hashes', { body: { hashes }, bearer: jwt });
      say('cloudflareDeploying');
      const form = new FormData();
      form.append('manifest', JSON.stringify(Object.fromEntries(assets.map((a) => [a.path, a.key]))));
      form.append('branch', 'main');
      for (const f of files.filter((x) => RULE_FILES.includes(x.path))) form.append(f.path.slice(1), new Blob([bytesOf(f.content)]), f.path.slice(1));
      const deployment = await call('POST', `${base}/deployments`, { body: form });
      return { sent: toSend.length, total: assets.length, url: deployment.url };
    },
  };
}

module.exports = { createCloudflare, CloudflareError, fileHash, buckets };
