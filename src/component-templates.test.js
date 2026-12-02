'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { templateKey, unsafeReason, createTemplates, safe, themeTemplates, themeTexts, templatesStamp } = require('./component-templates');
const { CORE_SOURCES, CORE_TEMPLATES, readCoreSources } = require('./core-templates');

const DRIVE = { fileId: 'TEMPLATE_FILE_1' };
const core = (key, source) => ({ key, source, origin: { file: `core/${key}.liquid` }, core: true });
const site = (key, source, origin = DRIVE) => ({ key, source, origin });

test('templateKey: <component>/<file>.liquid in a folder; the flat names of 015 and 016 are legacy', () => {
  assert.deepStrictEqual(templateKey('teaser/title.liquid'), { key: 'teaser/title' });
  assert.deepStrictEqual(templateKey('Trip Teaser/Title.LIQUID'), { key: 'trip-teaser/title' });
  assert.deepStrictEqual(templateKey('teaser.title.liquid'), { key: 'teaser/title', legacy: true });
  assert.deepStrictEqual(templateKey('price-box.liquid'), { key: 'price-box/price-box', legacy: true });
  for (const path of ['a.b.c.liquid', '.liquid', 'notes.txt', 'a/b/c.liquid', 'teaser/.liquid']) assert.strictEqual(templateKey(path), null, path);
});

test('core templates: every core file parses, and the core alone renders a part', () => {
  assert.ok(CORE_SOURCES.some((s) => s.key === 'teaser/title'));
  assert.deepStrictEqual(CORE_TEMPLATES.warnings(), []);
  assert.strictEqual(CORE_TEMPLATES.part(['teaser'], 'pretitle', { pretitle: 'A' }), '<p class="teaser__pretitle">A</p>');
  assert.strictEqual(CORE_TEMPLATES.part(['nothing'], 'x', {}), '');
  assert.deepStrictEqual(readCoreSources(__dirname).length, 0, 'only component folders hold templates');
});

test('layers: a higher layer overrides one file; core renders what it overrides; a derived name comes first', () => {
  const tpl = createTemplates([
    core('teaser/title', '<h3>{{ title }}</h3>'),
    core('teaser/text', '<p>{{ text }}</p>'),
    site('teaser/title', '<div class="theme">{{ core }}</div>', { file: 'senda/components/teaser/title.liquid' }),
    site('trip-teaser/title', '[{{ core }}] {{ component }} {{ variants | join: "," }}'),
  ]);
  const part = tpl.parts(['trip-teaser', 'teaser'], ['wide']);
  assert.strictEqual(part('title', { title: 'A' }), '[<div class="theme"><h3>A</h3></div>] trip-teaser wide');
  assert.strictEqual(part('text', { text: 'B' }), '<p>B</p>', 'files the site does not override come from the core');
  assert.strictEqual(tpl.parts(['teaser'])('title', { title: 'A' }), '<div class="theme"><h3>A</h3></div>');
});

test('values are escaped, SeedPage markup is not, and raw cannot turn escaping off', () => {
  const tpl = createTemplates([site('teaser/title', '{{ title }}|{{ title | raw }}|{{ text }}|{{ text | upcase }}')]);
  assert.strictEqual(tpl.part(['teaser'], 'title', { title: '<b>', text: safe('<p>ok</p>') }), '&lt;b&gt;|&lt;b&gt;|<p>ok</p>|&lt;P&gt;OK&lt;/P&gt;');
});

test('unsafeReason: scripts, frames, handlers, javascript: and echo are refused', () => {
  for (const source of ['<script>x</script>', '<IFRAME src=x>', '<object>', '<embed src=x>', '<a onclick="x">', '<img\nonerror=x>', '<a href="JavaScript:x">', '<iframe srcdoc=x>', '{% echo title %}', '{%- liquid echo title -%}']) {
    assert.ok(unsafeReason(source), source);
  }
  assert.strictEqual(unsafeReason('<p class="one">{{ title }}</p><a href="{{ href }}">go</a>'), null);
});

test('an unsafe, broken or failing site template warns once with its file and the layer below is used', () => {
  const tpl = createTemplates([
    core('teaser/title', 'core'),
    core('teaser/text', 'core text'),
    site('teaser/title', '<b onmouseover="x">{{ title }}</b>'),
    site('teaser/text', '{% if %}', { file: 'senda/components/teaser/text.liquid' }),
    core('teaser/media', 'core media'),
    site('teaser/media', '<a href="{{ title }}">x</a>'),
    core('teaser/actions', 'core actions'),
    site('teaser/actions', '{% render "other" %}'),
  ]);
  const part = (file) => tpl.part(['teaser'], file, { title: 'data:text/html,x' });
  assert.deepStrictEqual(['title', 'text', 'media', 'media', 'actions'].map(part), ['core', 'core text', 'core media', 'core media', 'core actions']);
  assert.deepStrictEqual(tpl.warnings().map((w) => [w.code, w.template, w.fileId || w.file]), [
    ['unsafe_component_template', 'teaser/title', 'TEMPLATE_FILE_1'],
    ['invalid_component_template', 'teaser/text', 'senda/components/teaser/text.liquid'],
    ['unsafe_component_template', 'teaser/media', 'TEMPLATE_FILE_1'],
    ['invalid_component_template', 'teaser/actions', 'TEMPLATE_FILE_1'],
  ]);
  const ok = createTemplates([site('teaser/title', '<a href="{{ title }}">x</a>')]);
  assert.strictEqual(ok.part(['teaser'], 'title', { title: 'https://example.com/a:b' }), '<a href="https://example.com/a:b">x</a>');
  const loop = createTemplates([site('teaser/title', '{% for i in (1..100000000) %}x{% endfor %}')]);
  assert.strictEqual(loop.part(['teaser'], 'title', {}), '');
});

test('a broken core template is a programming error', () => {
  assert.throws(() => createTemplates([core('teaser/title', '{% if %}')]), /core template teaser\/title/);
  const failing = createTemplates([core('teaser/title', '{% render "nope" %}')]);
  assert.throws(() => failing.part(['teaser'], 'title', {}), /core template teaser\/title/);
  assert.strictEqual(createTemplates([core('teaser/title', '<a href="{{ x }}">')]).part(['teaser'], 'title', { x: 'sms:1' }), '<a href="sms:1">', 'core output is trusted');
});

test('whole: a template component renders from <name>/<name>.liquid; a declared one without it warns', () => {
  const tpl = createTemplates([site('price-box/price-box', 'x')], { 'price-box': {}, 'trip-card': {} });
  assert.deepStrictEqual(tpl.warnings(), [{ code: 'missing_component_template', template: 'trip-card', detail: 'trip-card/trip-card.liquid' }]);
  assert.strictEqual(tpl.whole(['price-box'], {}), 'x');
  assert.strictEqual(tpl.whole(['trip-card'], {}), null);
  assert.deepStrictEqual([tpl.component('price-box'), tpl.component('nope')], [{}, null]);
});

test('themeTemplates: folders and legacy flat files of the theme chain, the extending theme last so it wins', () => {
  const files = new Map([
    ['senda/components/teaser/title.liquid', Buffer.from('senda')],
    ['base/components/teaser.title.liquid', Buffer.from('base')],
    ['base/components/readme.md', Buffer.from('no')],
    ['senda/css/site.css', Buffer.from('no')],
  ]);
  const { sources, warnings } = themeTemplates({ chain: ['base', 'senda'], files });
  assert.deepStrictEqual(sources.map((s) => [s.key, s.source, s.origin.file]), [
    ['teaser/title', 'base', 'base/components/teaser.title.liquid'],
    ['teaser/title', 'senda', 'senda/components/teaser/title.liquid'],
  ]);
  assert.deepStrictEqual(warnings, [{ code: 'legacy_component_file', file: 'base/components/teaser.title.liquid', expected: 'teaser/title.liquid' }]);
  assert.strictEqual(createTemplates(sources).part(['teaser'], 'title', {}), 'senda');
});

test('templatesStamp: changes with any theme source or Drive file version, and is stable otherwise', () => {
  const theme = [{ key: 'teaser/title', source: 'a', origin: { file: 'x' } }];
  const drive = [{ fileId: 'F1', md5: 'm1', modifiedTime: 't1' }];
  const stamp = templatesStamp(theme, drive);
  assert.strictEqual(stamp, templatesStamp(theme, drive));
  assert.notStrictEqual(stamp, templatesStamp([{ ...theme[0], source: 'b' }], drive));
  assert.notStrictEqual(stamp, templatesStamp(theme, [{ ...drive[0], md5: 'm2' }]));
  assert.notStrictEqual(stamp, templatesStamp(theme, []));
});

test('the whole markup of each level is <name>/<name>.liquid, as an AEM component script', () => {
  const tpl = createTemplates([
    core('teaser/teaser', '<div>{{ title }}</div>'),
    site('trip-teaser/trip-teaser', '<section>{{ core }}</section>'),
    site('trip-teaser/teaser', 'never used: the main file of trip-teaser is trip-teaser.liquid'),
  ]);
  assert.strictEqual(tpl.part(['alps', 'trip-teaser', 'teaser'], 'teaser', { title: 'A' }), '<section><div>A</div></section>');
  const notices = createTemplates([site('notice/notice', '<p>{{ title }}</p>'), site('big-notice/big-notice', '<big>{{ core }}</big>')], {
    notice: { chain: ['notice'] },
    'big-notice': { chain: ['big-notice', 'notice'] },
  });
  assert.strictEqual(notices.whole(['big-notice', 'notice'], { title: 'B' }), '<big><p>B</p></big>');
  assert.deepStrictEqual(notices.warnings(), [], 'an inheriting template component needs no file of its own');
});

test('the t filter gives the site\'s own texts in the page language; a missing key shows itself', () => {
  const tpl = createTemplates([site('trip-teaser/title', '{{ core }}<p>{{ "featured-trip" | t }} {{ "nope" | t }}</p>'), core('teaser/title', '<h3>{{ title }}</h3>')]);
  const pt = tpl.withGlobals({ texts: { 'featured-trip': 'Viagem em destaque' } });
  assert.strictEqual(pt.parts(['trip-teaser', 'teaser'])('title', { title: 'A' }), '<h3>A</h3><p>Viagem em destaque nope</p>');
  assert.strictEqual(tpl.part(['trip-teaser', 'teaser'], 'title', { title: 'A' }), '<h3>A</h3><p>featured-trip nope</p>');
  assert.strictEqual(pt.withGlobals({ texts: { 'featured-trip': 'X' } }).part(['trip-teaser', 'teaser'], 'title', {}), '<h3></h3><p>X nope</p>');
});

test('themeTexts: the theme chain\'s locales/<language>.json, the page language over its base language over English', () => {
  const files = new Map([
    ['base/locales/en.json', Buffer.from('{"book":"Book","featured-trip":"Featured"}')],
    ['senda/locales/en.json', Buffer.from('{"featured-trip":"Featured trip"}')],
    ['senda/locales/pt.json', Buffer.from('{"book":"Reservar"}')],
    ['senda/locales/pt-BR.json', Buffer.from('{"featured-trip":"Viagem em destaque"}')],
    ['senda/locales/broken.json', Buffer.from('{')],
  ]);
  const texts = themeTexts({ chain: ['base', 'senda'], files });
  assert.deepStrictEqual(texts.texts('pt-br'), { book: 'Reservar', 'featured-trip': 'Viagem em destaque' });
  assert.deepStrictEqual(texts.texts('es'), { book: 'Book', 'featured-trip': 'Featured trip' });
  assert.deepStrictEqual(texts.texts(null), { book: 'Book', 'featured-trip': 'Featured trip' });
  assert.deepStrictEqual(texts.warnings, [{ code: 'invalid_theme_texts', file: 'senda/locales/broken.json' }]);
  assert.strictEqual(createTemplates([site('x/x', '{{ "book" | t }}')]).withGlobals({ texts: texts.texts('pt-BR') }).part(['x'], 'x', {}), 'Reservar');
});

test('a template saved with Windows line endings renders as one saved with Unix ones', () => {
  const unix = createTemplates([site('note/note', '<p class="note">\n{{ text }}\n</p>\n')]);
  const windows = createTemplates([site('note/note', '<p class="note">\r\n{{ text }}\r\n</p>\r\n')]);
  const out = windows.part(['note'], 'note', { text: 'A' });
  assert.strictEqual(out, unix.part(['note'], 'note', { text: 'A' }));
  assert.ok(!out.includes('\r'));
});
