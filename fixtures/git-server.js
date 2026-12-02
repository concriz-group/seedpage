'use strict';

/**
 * A Git server over HTTP on this computer for tests, the way GitHub answers isomorphic-git:
 * bare repositories in a folder, served by `git http-backend`. Only the tests need git installed.
 */

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

/** startGitServer() -> { url(name), bare(name), seen, close() }: `seen` keeps each request's authorization */
async function startGitServer() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-git-server-'));
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push(req.headers.authorization || null);
    // as GitHub: asked to sign in first, so a client sends its token when told to
    if (!req.headers.authorization) {
      res.writeHead(401, { 'www-authenticate': 'Basic realm="test"' });
      return res.end();
    }
    const url = new URL(req.url, 'http://localhost');
    const cgi = spawn('git', ['http-backend'], {
      env: {
        ...process.env,
        GIT_PROJECT_ROOT: root,
        GIT_HTTP_EXPORT_ALL: '1',
        PATH_INFO: url.pathname,
        QUERY_STRING: url.search.slice(1),
        REQUEST_METHOD: req.method,
        CONTENT_TYPE: req.headers['content-type'] || '',
        REMOTE_USER: 'test',
        REMOTE_ADDR: '127.0.0.1',
      },
    });
    req.pipe(cgi.stdin);
    let head = Buffer.alloc(0);
    let started = false;
    cgi.stdout.on('data', (chunk) => {
      if (started) return res.write(chunk);
      head = Buffer.concat([head, chunk]);
      const end = head.indexOf('\r\n\r\n');
      if (end < 0) return undefined;
      started = true;
      let status = 200;
      for (const line of head.subarray(0, end).toString().split('\r\n')) {
        const [name, ...rest] = line.split(':');
        if (/^status$/i.test(name)) status = Number.parseInt(rest.join(':'), 10);
        else res.setHeader(name, rest.join(':').trim());
      }
      res.writeHead(status);
      return res.write(head.subarray(end + 4));
    });
    return cgi.stdout.on('end', () => res.end());
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  return {
    seen,
    url: (name) => `http://127.0.0.1:${port}/${name}.git`,
    bare(name) {
      const dir = path.join(root, `${name}.git`);
      execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', dir]);
      execFileSync('git', ['config', 'http.receivepack', 'true'], { cwd: dir });
      return dir;
    },
    close: () => new Promise((ok) => server.close(ok)),
  };
}

module.exports = { startGitServer };
