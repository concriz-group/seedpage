'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { modelSheet, labelIn } = require('./model-sheet');

const TABS = {
  model: [['key', 'value'], ['label', 'Event'], ['label:pt-br', 'Evento'], ['template', 'Event-Detail'], ['date_field', 'start']],
  fields: [
    ['name', 'type', 'label', 'label:pt-br', 'required', 'translated', 'options'],
    ['title', 'text', 'Title', 'Título', 'yes', '', ''],
    ['cover', 'image', 'Cover', '', '', '', ''],
    ['start', 'datetime', 'Starts', 'Início', 'yes', '', ''],
    ['price', 'number', 'Price', '', '', '', ''],
    ['venue', 'text', 'Venue', '', '', 'no', ''],
    ['category', 'option', 'Category', '', '', '', 'jazz, rock'],
  ],
  channels: [['site', 'parent', 'canonical'], ['', '/events/', '']],
};

test('modelSheet: label, template, fields with types and defaults, roles, channels', () => {
  const { model, warnings } = modelSheet(TABS, { name: 'event', componentTypes: ['hero'] });
  assert.deepStrictEqual(warnings, []);
  assert.strictEqual(model.label, 'Event');
  assert.strictEqual(labelIn(model, 'pt-BR'), 'Evento');
  assert.strictEqual(labelIn(model, 'fr'), 'Event');
  assert.strictEqual(model.template, 'event-detail');
  assert.deepStrictEqual(model.fields.map((f) => [f.name, f.type, f.required, f.translated]), [
    ['title', 'text', true, true],
    ['cover', 'image', false, true],
    ['start', 'datetime', true, false],
    ['price', 'number', false, false],
    ['venue', 'text', false, false],
    ['category', 'option', false, false],
  ]);
  assert.strictEqual(labelIn(model.fields[2], 'pt-br'), 'Início');
  assert.deepStrictEqual(model.fields[5].options, ['jazz', 'rock']);
  assert.deepStrictEqual(model.roles, { title: 'title', description: null, image: null, date: 'start', tags: null });
  assert.deepStrictEqual(model.channels, [{ site: null, parent: 'events', canonical: true }]);
});

test('modelSheet: problems are said and the rest is kept', () => {
  const { model, warnings } = modelSheet(
    {
      fields: [
        ['name', 'type', 'options'],
        ['Title Here', 'text', ''],
        ['title', 'colour', ''],
        ['title', 'text', ''],
        ['kind', 'option', ''],
      ],
      channels: [['site', 'parent', 'canonical'], ['self', 'news', ''], ['', 'other', ''], ['regional', 'agenda', ''], ['north', 'agenda', '']],
    },
    { name: 'hero', componentTypes: ['hero'] }
  );
  assert.deepStrictEqual(warnings.map((w) => w.code), [
    'model_named_like_component',
    'invalid_field_name',
    'unknown_field_type',
    'duplicate_model_field',
    'option_without_choices',
    'model_without_template',
    'duplicate_channel',
    'no_canonical_channel',
  ]);
  assert.deepStrictEqual(model.fields.map((f) => [f.name, f.type]), [['title', 'text'], ['kind', 'option']]);
  assert.deepStrictEqual(model.channels.map((c) => [c.site, c.canonical]), [[null, true], ['regional', false], ['north', false]]);
  assert.strictEqual(model.template, null);
});

test('modelSheet: a model without fields or a valid name warns', () => {
  const { warnings } = modelSheet({}, { name: 'Bad Name' });
  assert.deepStrictEqual(warnings.map((w) => w.code), ['invalid_model_name', 'model_without_fields', 'model_without_template']);
});

test('modelSheet: a marked canonical channel wins over the first', () => {
  const { model } = modelSheet({ fields: [['name'], ['title']], channels: [['site', 'parent', 'canonical'], ['', 'events', ''], ['regional', 'agenda', 'yes']] }, { name: 'event' });
  assert.deepStrictEqual(model.channels.map((c) => c.canonical), [false, true]);
});
