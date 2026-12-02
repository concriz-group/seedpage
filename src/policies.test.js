'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { policiesOf, allows } = require('./policies');

test('policiesOf: the components each policy allows; unknown types and duplicates warn', () => {
  const rows = [['policy', 'allowed'], ['sidebar', 'Teaser, text, banner'], ['', 'x'], ['sidebar', 'text, container, fragment']];
  assert.deepStrictEqual(policiesOf(rows, ['teaser', 'text']), {
    policies: { sidebar: ['text', 'container', 'fragment'] },
    warnings: [
      { code: 'unknown_component', policy: 'sidebar', type: 'banner' },
      { code: 'duplicate_policy', policy: 'sidebar' },
    ],
  });
  assert.deepStrictEqual(policiesOf(), { policies: {}, warnings: [] });
});

test('allows: a container without a policy, or with an unknown one, takes every component', () => {
  const policies = { sidebar: ['text'] };
  assert.ok(allows(policies, 'sidebar', 'text'));
  assert.ok(!allows(policies, 'sidebar', 'hero'));
  assert.ok(allows(policies, null, 'hero'));
  assert.ok(allows(policies, 'missing', 'hero'));
});
