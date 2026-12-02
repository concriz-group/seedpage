'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { checkDoc } = require('./doc-check');
const b = require('../fixtures/docs-builder');

const marker = (name) => b.table([[b.cell(name)]]);
const TYPES = ['hero', 'teaser'];

test('checkDoc: each problem where it is, with the fixes to choose from', () => {
  const doc = b.doc('D', 'd', [b.p('Before any marker'), marker('main'), b.p('ok'), marker('sidbar'), marker('/main')]);
  const problems = checkDoc(doc, { editable: ['main', 'aside'], mode: 'simple', componentTypes: TYPES });
  assert.deepStrictEqual(problems.map((p) => [p.code, p.text, p.fixes]), [
    ['content_outside_container', 'Before any marker', [{ kind: 'move-marker-before', name: 'main' }]],
    ['unknown_container', 'sidbar', [{ kind: 'rename', name: 'aside' }, { kind: 'remove' }]],
    ['closing_marker_in_simple_mode', '/main', [{ kind: 'remove' }]],
    ['missing_container_marker', null, [{ kind: 'insert-marker', name: 'aside' }]],
  ]);
  assert.ok(problems[1].start > problems[0].start);
  assert.deepStrictEqual(problems[1].params, { container: 'sidbar' });
  assert.strictEqual(problems[3].start, null);
});

test('checkDoc: nested mode closings, duplicates and problems without a fix', () => {
  const doc = b.doc('D', 'd', [marker('main'), marker('main'), marker('container'), b.table([[b.cell('hero'), b.cell('')], [b.cell('x'), b.cell('')]])]);
  const problems = checkDoc(doc, { editable: ['main'], mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(problems.map((p) => [p.code, p.fixes]), [
    ['misplaced_container_marker', []],
    ['unclosed_container', [{ kind: 'close', name: 'container' }]],
    ['unclosed_container', [{ kind: 'close', name: 'main' }]],
  ]);
  assert.deepStrictEqual(checkDoc(b.doc('E', 'e', [b.p('x')]), { editable: [], mode: 'simple', componentTypes: TYPES }).map((p) => [p.code, p.fixes]), [['content_outside_container', []]]);
  assert.deepStrictEqual(checkDoc(b.doc('E', 'e', [b.p('x')]), { editable: ['main'], mode: 'simple', componentTypes: TYPES })[0].fixes, [{ kind: 'insert-marker-before', name: 'main' }]);
  const simple = checkDoc(b.doc('F', 'f', [marker('main'), marker('main'), marker('container')]), { editable: ['main'], mode: 'simple', componentTypes: TYPES });
  assert.deepStrictEqual(simple.map((p) => [p.code, p.fixes]), [['duplicate_container_marker', [{ kind: 'remove' }]], ['nested_container_in_simple_mode', [{ kind: 'remove' }]]]);
  const unexpected = checkDoc(b.doc('G', 'g', [marker('main'), marker('/aside'), marker('/main')]), { editable: ['main'], mode: 'nested', componentTypes: TYPES });
  assert.deepStrictEqual(unexpected.map((p) => [p.code, p.text, p.fixes]), [['unexpected_closing_marker', '/aside', [{ kind: 'remove' }]]]);
});
