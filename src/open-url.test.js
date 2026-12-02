'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { openUrl, browserCommand } = require('./open-url');

test('browserCommand: the opener of each system', () => {
  assert.deepStrictEqual(browserCommand('u', 'darwin'), ['open', ['u']]);
  assert.deepStrictEqual(browserCommand('u', 'win32'), ['cmd', ['/c', 'start', '""', 'u']]);
  assert.deepStrictEqual(browserCommand('u', 'linux'), ['xdg-open', ['u']]);
  const ran = [];
  openUrl('u', (cmd, args, done) => (ran.push([cmd, args]), done()));
  assert.deepStrictEqual(ran, [browserCommand('u')]);
});
