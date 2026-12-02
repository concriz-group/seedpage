'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { robotsTxt } = require('./site-files');

test('robotsTxt: every crawler allowed, the sitemap at its absolute address', () => {
  assert.strictEqual(robotsTxt('https://senda.com'), 'User-agent: *\nAllow: /\n\nSitemap: https://senda.com/sitemap.xml\n');
});
