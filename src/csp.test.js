'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { contentSecurityPolicy, cspMeta } = require('./csp');

test('contentSecurityPolicy: only the site itself, https images and the embed allowlist in frames', () => {
  const policy = contentSecurityPolicy();
  for (const directive of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' https: data:", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
    assert.ok(policy.includes(`${directive};`) || policy.endsWith(directive), directive);
  }
  assert.match(policy, /frame-src https:\/\/www\.youtube-nocookie\.com https:\/\/www\.youtube\.com https:\/\/player\.vimeo\.com/);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|frame-ancestors/);
  assert.match(contentSecurityPolicy({ header: true }), /; frame-ancestors 'self'$/);
});

test('cspMeta: the policy as a meta tag, for hosts that ignore header files', () => {
  assert.strictEqual(cspMeta(), `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy()}">`);
});

test('the hosts of external resources join script-src and style-src', () => {
  const policy = contentSecurityPolicy({ hosts: { scripts: ['https://cdn.example'], styles: ['https://fonts.example'] } });
  assert.match(policy, /script-src 'self' https:\/\/cdn\.example;/);
  assert.match(policy, /style-src 'self' https:\/\/fonts\.example;/);
  assert.match(cspMeta({ scripts: ['https://a.example'], styles: [] }), /script-src 'self' https:\/\/a\.example;/);
});
