'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { tagTaxonomy, tagKey, resolveTag, tagLabel, tagMatches, taxonomyRows, EMPTY_TAXONOMY } = require('./tags');

const SHEET = {
  tags: [
    ['tag', 'title', 'en', 'pt-BR'],
    ['activity', 'Activity', '', 'Atividade'],
    ['activity/cycling', 'Cycling', '', 'Ciclismo'],
    ['Activity / Mountains', 'Mountains', 'Mountains', 'Montanhas'],
    ['activity/cycling', 'Again', '', ''],
    ['', 'No slug', '', ''],
  ],
};

test('tagTaxonomy: content/tags, one tag a row: a slug that never changes (a path for the tree), a title, a title per language', () => {
  const { taxonomy, warnings } = tagTaxonomy(SHEET, ['en', 'pt-BR']);
  assert.deepStrictEqual(taxonomy.tags.map((t) => t.key), ['activity', 'activity/cycling', 'activity/mountains']);
  assert.deepStrictEqual(taxonomy.byKey['activity/cycling'], { key: 'activity/cycling', title: 'Cycling', titles: { 'pt-BR': 'Ciclismo' } });
  assert.deepStrictEqual(warnings, [{ code: 'duplicate_tag', tag: 'activity/cycling' }]);
  assert.deepStrictEqual(tagTaxonomy({}, ['en']).taxonomy, EMPTY_TAXONOMY);
});

test('tags: a written tag found by its slug or by one of its titles; the label in a language, else the title; a parent matches its children', () => {
  const { taxonomy } = tagTaxonomy(SHEET, ['en', 'pt-BR']);
  assert.strictEqual(tagKey(' Activity / Cycling '), 'activity/cycling');
  assert.strictEqual(resolveTag(taxonomy, 'activity/cycling'), 'activity/cycling');
  assert.strictEqual(resolveTag(taxonomy, 'Ciclismo'), 'activity/cycling', 'a tag written before the taxonomy, by its title');
  assert.strictEqual(resolveTag(taxonomy, 'Praia'), 'praia', 'not in the taxonomy: its own slug');
  assert.strictEqual(tagLabel(taxonomy, 'activity/cycling', 'pt-BR'), 'Ciclismo');
  assert.strictEqual(tagLabel(taxonomy, 'activity/cycling', 'en'), 'Cycling');
  assert.strictEqual(tagLabel(taxonomy, 'praia', 'en'), null);
  assert.ok(tagMatches('activity/cycling', 'activity'));
  assert.ok(tagMatches('activity', 'activity'));
  assert.ok(!tagMatches('activityx', 'activity'));
  assert.ok(!tagMatches('activity', 'activity/cycling'));
});

test('taxonomyRows: the Sheet as the console writes it back, a column per language', () => {
  const tags = [{ key: 'b', title: 'B', titles: { 'pt-BR': 'Bê' } }, { key: 'a', title: 'A', titles: {} }];
  assert.deepStrictEqual(taxonomyRows(tags, ['en', 'pt-BR']), [['tag', 'title', 'en', 'pt-BR'], ['a', 'A', '', ''], ['b', 'B', '', 'Bê']]);
});
