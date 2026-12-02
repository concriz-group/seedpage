'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { isSignedOut } = require('./google-errors');

test('isSignedOut: no sign-in, or one Google refuses; any other failure is not', () => {
  assert.ok(isSignedOut({ code: 'not_signed_in' }));
  assert.ok(isSignedOut(new Error('invalid_grant')));
  assert.ok(isSignedOut({ message: 'x', response: { data: { error: 'invalid_grant' } } }));
  assert.ok(!isSignedOut(new Error('boom')));
  assert.ok(!isSignedOut(null));
});
