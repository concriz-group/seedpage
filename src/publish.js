'use strict';

/**
 * Two separate concerns:
 *   1. platform files (_headers): pure data
 *   2. the deploy itself (git commit + push): the side effect, isolated here,
 *      with `exec` injected so it can be tested without git
 */

const { execFile } = require('child_process');
const { promisify } = require('util');
const { contentSecurityPolicy } = require('./csp');

function headersFile(hosts) {
  return [
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/styles.css',
    '  Cache-Control: public, max-age=3600',
    '',
    '/*.html',
    '  Cache-Control: public, max-age=0, must-revalidate',
    '',
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    `  Content-Security-Policy: ${contentSecurityPolicy({ header: true, hosts })}`,
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    '',
  ].join('\n');
}

/** platformFiles(hosts) -> the hosting platform's files; hosts: where external resources load from (CSP). */
function platformFiles(hosts) {
  return [{ path: '/_headers', content: headersFile(hosts) }];
}

/**
 * Never creates a repository or configures a remote: if the directory is not a
 * valid repo it fails explicitly instead of guessing.
 */
function createGitPublisher({
  cwd,
  branch = 'main',
  remote = 'origin',
  exec = promisify(execFile),
  message = () => `build: ${new Date().toISOString()}`,
  dryRun = false,
} = {}) {
  const git = (...args) => exec('git', args, { cwd });

  return {
    async publish() {
      await git('rev-parse', '--is-inside-work-tree');

      const { stdout } = await git('status', '--porcelain');
      const changed = stdout.trim().length > 0;

      if (!changed) return { published: false, reason: 'no changes' };
      if (dryRun) return { published: false, reason: 'dry-run', changes: stdout.trim().split('\n').length };

      await git('add', '-A');
      await git('commit', '-m', message());
      await git('push', remote, branch);

      return { published: true, branch, remote };
    },
  };
}

module.exports = { platformFiles, headersFile, createGitPublisher };
