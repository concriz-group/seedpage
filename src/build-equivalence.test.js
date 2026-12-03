'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { buildSequence } = require('../fixtures/build-sequence');
const { listStarters, loadStarter } = require('./starter-files');

/** The paths that differ between two outputs: missing, extra or with other bytes. */
function differences(scratch, incremental) {
  const out = [];
  for (const [p, bytes] of scratch) {
    if (!incremental.has(p)) out.push(`missing ${p}`);
    else if (!incremental.get(p).equals(bytes)) out.push(`differs ${p}`);
  }
  for (const p of incremental.keys()) if (!scratch.has(p)) out.push(`extra ${p}`);
  return out;
}

for (const name of listStarters()) {
  test(`build equivalence, starter ${name}: every incremental build equals a build from scratch`, async () => {
    for (const { step, scratch, incremental } of await buildSequence(loadStarter(name))) {
      assert.deepStrictEqual(differences(scratch, incremental), [], step);
    }
  });
}

test('build equivalence: a page added or moved rebuilds the pages that show it, not the whole site', async () => {
  const steps = Object.fromEntries((await buildSequence(loadStarter('blog'))).map((s) => [s.step, s]));
  // outside every menu and list: only itself
  assert.deepStrictEqual(steps['page added'].built, ['/en/added/']);
  // its translation names it in its switcher and head
  assert.deepStrictEqual(steps['translation added'].built, ['/en/added/', '/pt-br/added/']);
  assert.deepStrictEqual(steps['page moved'].built, ['/en/moved/', '/pt-br/added/']);
  // a post: the posts list, the home's latest posts and the posts' related lists, never the about page
  const post = steps['page added in a folder'];
  assert.strictEqual(post.full, false);
  assert.ok(post.built.includes('/en/posts/') && post.built.includes('/en/posts/added/'), post.built.join(' '));
  assert.ok(!post.built.includes('/en/about/') && !post.built.some((p) => p.startsWith('/pt-br/')), post.built.join(' '));
});
