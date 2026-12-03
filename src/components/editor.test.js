'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { editorOf, EDITOR_TYPES } = require('./index');
const { createFakeDrive } = require('../drive-client');
const { createDriveStore } = require('../drive-store');
const { createTranslator } = require('../i18n');
const { librarySite } = require('../library');
const { siteCatalog } = require('../catalog');
const { build } = require('../pipeline');
const { CATALOGS } = require('../locales');

const KINDS = ['text', 'richtext', 'code', 'image', 'link', 'list', 'option', 'choice'];
const FORMS = ['row', 'keyed', 'items', 'cells'];
const GROUPS = ['text', 'media', 'navigation', 'lists', 'layout'];

test('editor: every block type an editor can write describes itself', () => {
  for (const name of EDITOR_TYPES) {
    const editor = editorOf(name);
    assert.ok(editor, `${name}: editor`);
    assert.ok(Array.isArray(editor.fields) && Array.isArray(editor.variants), `${name}: fields and variants`);
    assert.ok(Array.isArray(editor.example), `${name}: example`);
    for (const field of editor.fields) assert.ok(KINDS.includes(field.kind), `${name}.${field.name}: kind ${field.kind}`);
    for (const field of editor.fields.filter((f) => f.kind === 'choice')) assert.ok(field.choices?.length, `${name}.${field.name}: choices`);
    // how its dialog shows the table: one row of fields, a field per row, repeated items or repeated cells
    if (editor.fields.some((f) => f.kind !== 'option')) assert.ok(FORMS.includes(editor.form), `${name}: form ${editor.form}`);
    // where its side panel lists it
    assert.ok(GROUPS.includes(editor.group), `${name}: group ${editor.group}`);
  }
});

test('editor: purposes, field and variant labels exist in every locale', () => {
  for (const [locale, catalog] of Object.entries(CATALOGS)) {
    const has = (key) => catalog.messages[key] !== undefined;
    for (const name of EDITOR_TYPES) {
      const editor = editorOf(name);
      assert.ok(has(`component.${name}.purpose`), `${locale}: component.${name}.purpose`);
      for (const field of editor.fields) assert.ok(has(`component.field.${field.name}`), `${locale}: component.field.${field.name}`);
      for (const field of editor.fields.filter((f) => f.kind === 'choice' || f.choices)) for (const c of field.choices) assert.ok(has(`component.${name}.${field.name}.${c}`), `${locale}: ${name} ${field.name} ${c}`);
      for (const variant of editor.variants) {
        assert.ok(has(`component.${name}.variant.${variant}`) || has(`component.variant.${variant}`), `${locale}: ${name} variant ${variant}`);
      }
    }
  }
});

test('editor: every example, in every variant, builds in the component library without warnings', async () => {
  const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });
  const site = librarySite({ entries: siteCatalog({}), t });
  const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { enabled: false } });
  assert.deepStrictEqual(report.warnings, []);
  for (const name of EDITOR_TYPES) {
    const root = editorOf(name).root;
    if (root === false) continue;
    const html = files.find((f) => f.path === `/components/${name}/index.html`).content;
    const roots = html.match(new RegExp(`class="${root || name}[ "]`, 'g')) || [];
    assert.ok(roots.length >= 1 + editorOf(name).variants.length, `${name}: one rendered block per variant`);
  }
});
