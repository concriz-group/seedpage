'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { resolveComponents } = require('./component-specs');

const TEMPLATE = { fields: [{ name: 'title', kind: 'text' }], items: [], variants: ['dark'], description: 'A notice' };

test('resolveComponents: a chain of extends down to a core component, like sling:resourceSuperType', () => {
  const { components, problems } = resolveComponents({
    'trip-teaser': { extends: 'teaser', variants: ['wide'], defaults: { action: 'See trip' } },
    'alps-teaser': { extends: 'trip-teaser', variants: ['dark'], defaults: {} },
    'my-alps': { extends: 'alps-teaser', variants: [], defaults: { action: 'Book' } },
  });
  assert.deepStrictEqual(problems, []);
  assert.deepStrictEqual(components['my-alps'], { extends: 'teaser', chain: ['my-alps', 'alps-teaser', 'trip-teaser'], variants: ['wide', 'dark'], defaults: { action: 'Book' } });
  assert.deepStrictEqual(components['trip-teaser'].chain, ['trip-teaser']);
});

test('resolveComponents: a component can extend a template component and inherit its fields', () => {
  const { components } = resolveComponents({ notice: TEMPLATE, 'big-notice': { extends: 'notice', variants: ['big'], defaults: {} } });
  assert.deepStrictEqual(components['big-notice'], { ...TEMPLATE, variants: ['dark', 'big'], chain: ['big-notice', 'notice'] });
  assert.deepStrictEqual(components.notice.chain, ['notice']);
});

test('resolveComponents: unknown bases, cycles and defaults the core component does not take are problems', () => {
  const { components, problems } = resolveComponents({
    a: { extends: 'nope', variants: [], defaults: {} },
    b: { extends: 'c', variants: [], defaults: {} },
    c: { extends: 'b', variants: [], defaults: {} },
    d: { extends: 'teaser', variants: [], defaults: { colour: 'x' } },
    e: { extends: 'a', variants: [], defaults: {} },
  });
  assert.deepStrictEqual(Object.keys(components), []);
  assert.deepStrictEqual(problems, [
    { name: 'a', detail: 'a: unknown base nope', unknownBase: 'nope' },
    { name: 'b', detail: 'b: extends itself (b → c → b)' },
    { name: 'c', detail: 'c: extends itself (c → b → c)' },
    { name: 'd', detail: 'd: default colour' },
    { name: 'e', detail: 'e: unknown base nope', unknownBase: 'nope' },
  ]);
});
