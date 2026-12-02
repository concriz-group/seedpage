'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { walkNodes, mapNodes, mapNodesAsync } = require('./nodes');

const TREE = [{ type: 'container', resolved: { blocks: [{ type: 'a' }] } }, { type: 'fragment', resolved: { blocks: [{ type: 'b' }] } }, { type: 'c' }, { type: 'fragment', resolved: null }];

test('walkNodes visits containers, their children and resolved fragments', () => {
  assert.deepStrictEqual([...walkNodes(TREE)].map((n) => n.type), ['container', 'a', 'fragment', 'b', 'c', 'fragment']);
  assert.deepStrictEqual([...walkNodes()], []);
});

test('mapNodes and mapNodesAsync map every node without changing the input', async () => {
  const upper = (n) => ({ ...n, type: n.type.toUpperCase() });
  const mapped = mapNodes(TREE, upper);
  assert.deepStrictEqual([...walkNodes(mapped)].map((n) => n.type), ['CONTAINER', 'A', 'FRAGMENT', 'B', 'C', 'FRAGMENT']);
  assert.strictEqual(TREE[0].type, 'container');
  const asyncMapped = await mapNodesAsync(TREE, async (n) => upper(n));
  assert.deepStrictEqual(asyncMapped, mapped);
  assert.deepStrictEqual(mapNodes(undefined, upper), []);
  assert.deepStrictEqual(await mapNodesAsync(undefined, upper), []);
});
