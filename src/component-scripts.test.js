'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { scriptName, publishComponentScripts, componentScriptTags, themeScripts } = require('./component-scripts');

test('scriptName: <name>/<name>.js in a components folder; anything else is not a component script', () => {
  assert.strictEqual(scriptName('notice/notice.js'), 'notice');
  assert.strictEqual(scriptName('Trip-Teaser/trip-teaser.JS'), 'trip-teaser');
  for (const path of ['notice.js', 'notice/other.js', 'a/b/a.js', 'notice/notice.css']) assert.strictEqual(scriptName(path), null, path);
});

test('publishComponentScripts: the highest layer wins; each script gets a loader that decorates every block of that name', () => {
  const { files, byName } = publishComponentScripts([
    { name: 'notice', source: 'export default (b) => b.classList.add("theme");' },
    { name: 'notice', source: 'export default (b) => b.classList.add("site");' },
    { name: 'departures', source: 'export default () => {};' },
  ]);
  const module = files.find((f) => /\/notice-[0-9a-f]{10}\.js$/.test(f.path));
  assert.match(String(module.content), /"site"/);
  assert.ok(!files.some((f) => String(f.content).includes('"theme"')), 'the overridden script is not published');
  const loader = files.find((f) => f.path === byName.notice.path);
  assert.match(byName.notice.path, /^\/assets\/components\/notice\.loader-[0-9a-f]{10}\.js$/);
  assert.match(byName.notice.integrity, /^sha256-/);
  assert.strictEqual(
    String(loader.content),
    `import decorate from './${module.path.split('/').pop()}';\nfor (const block of document.querySelectorAll('.notice')) decorate(block);\n`
  );
});

test('componentScriptTags: one module tag per component the page uses that has a script', () => {
  const byName = { notice: { path: '/assets/components/notice.loader-1.js', integrity: 'sha256-a' }, other: { path: 'x', integrity: 'y' } };
  assert.strictEqual(
    componentScriptTags(new Set(['notice', 'teaser']), byName),
    '<script type="module" src="/assets/components/notice.loader-1.js" integrity="sha256-a"></script>'
  );
  assert.strictEqual(componentScriptTags(new Set(['teaser']), byName), '');
});

test('themeScripts: component scripts of the theme chain, the extending theme last', () => {
  const files = new Map([
    ['senda/components/notice/notice.js', Buffer.from('senda')],
    ['base/components/notice/notice.js', Buffer.from('base')],
    ['base/components/notice/notice.css', Buffer.from('')],
    ['base/js/menu.js', Buffer.from('')],
  ]);
  assert.deepStrictEqual(themeScripts({ chain: ['base', 'senda'], files }).map((s) => [s.name, s.source]), [['notice', 'base'], ['notice', 'senda']]);
});
