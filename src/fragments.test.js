'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { resolveFragments } = require('./fragments');

const fragment = (name, ref = null) => ({ type: 'fragment', name, ref, variants: [], resolved: null });
const text = (html) => ({ type: 'text', html });
const shape = (nodes) => nodes.map((n) => (n.resolved?.blocks ? [n.name || n.ref || n.type, shape(n.resolved.blocks)] : n.html || n.type));

test('resolveFragments: fragments by name or by link, inside containers and inside other fragments', async () => {
  const docs = { header: { fileId: 'H', nodes: [text('logo'), fragment(null, 'N')] }, N: { fileId: 'N', nodes: [text('menu')] } };
  const load = async ({ name, ref }) => docs[name || ref] || null;
  const nodes = [fragment('header'), { type: 'container', resolved: { blocks: [fragment(null, 'N')] } }];
  const { nodes: out, deps, warnings } = await resolveFragments(nodes, load);
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(shape(out), [['header', ['logo', ['N', ['menu']]]], ['container', [['N', ['menu']]]]]);
  assert.deepStrictEqual(deps.sort(), ['H', 'N']);
  assert.strictEqual(out[0].ref, 'H');
});

test('resolveFragments: missing, unlinked, cyclic and too deep fragments warn', async () => {
  const docs = { A: { fileId: 'A', nodes: [fragment('A')] }, d1: { fileId: '1', nodes: [fragment('d2')] }, d2: { fileId: '2', nodes: [fragment('d3')] }, d3: { fileId: '3', nodes: [fragment('d4')] }, d4: { fileId: '4', nodes: [text('deep')] } };
  const load = async ({ name }) => docs[name] || null;
  const { nodes, warnings } = await resolveFragments([fragment('gone'), fragment(null), fragment('A'), fragment('d1')], load);
  assert.deepStrictEqual(warnings, [
    { code: 'missing_fragment', fragment: 'gone' },
    { code: 'fragment_without_link' },
    { code: 'fragment_cycle', fragment: 'A' },
    { code: 'fragment_too_deep', fragment: 'd4' },
  ]);
  assert.deepStrictEqual(shape(nodes), ['fragment', 'fragment', ['A', []], ['d1', [['d2', [['d3', []]]]]]]);
});
