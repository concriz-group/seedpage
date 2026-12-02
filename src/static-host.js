'use strict';

/**
 * A built site served from a folder as a static host serves it (folder
 * indexes, content types, gzip on text), for measuring it on this computer.
 */

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const { previewFile, contentTypeOf } = require('./preview-file');

const COMPRESSED = /^(text\/|application\/(json|xml)|image\/svg)/;

async function respond(dir, req, res) {
  const rel = previewFile(new URL(req.url, 'http://host').pathname, '');
  const body = rel && await fs.readFile(path.join(dir, rel)).catch(() => null);
  if (!body) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const type = contentTypeOf(rel);
  if (COMPRESSED.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', vary: 'accept-encoding' });
    res.end(zlib.gzipSync(body));
    return;
  }
  res.writeHead(200, { 'content-type': type });
  res.end(body);
}

/**
 * startStaticHost(dir, { port, latency }) -> Promise<{ origin, close() }>
 * latency (ms) delays every answer: Lighthouse's simulated network takes the
 * order requests finished in, and an instant local server puts everything first.
 */
function startStaticHost(dir, { port = 0, latency = 0 } = {}) {
  const server = http.createServer((req, res) => setTimeout(() => respond(dir, req, res), latency));
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((done) => server.close(done)),
  })));
}

module.exports = { startStaticHost };
