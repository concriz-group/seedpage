'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { page, miniPackage, buildMini, fileOf } = require('../fixtures/mini-site');

const described = (text) => ({ properties: [['key', 'value'], ['description', text]] });
const hidden = { properties: [['key', 'value'], ['noindex', 'yes']] };

test('llms.txt: the sitemap\'s pages, a section per language, the main home\'s description as summary', async () => {
  const pkg = miniPackage(
    [page('en/index', 'Home'), page('en/trails', 'Trails'), page('en/secret', 'Secret'), page('en/404', 'Lost'), page('pt-br/index', 'Início')],
    [['default_language', 'en'], ['other_languages', 'pt-BR']],
    { 'en/index': described('Walks in the hills.'), 'en/trails': described('Every trail'), 'en/secret': hidden },
  );
  const txt = fileOf(await buildMini(pkg), '/llms.txt');
  assert.strictEqual(txt, [
    '# Mini',
    '',
    '> Walks in the hills.',
    '',
    '## English',
    '',
    '- [Home](https://mini.example/en/): Walks in the hills.',
    '- [Trails](https://mini.example/en/trails/): Every trail',
    '',
    '## Português',
    '',
    '- [Início](https://mini.example/pt-br/)',
    '',
  ].join('\n'));
});

test('llms.txt: none for a preview or a site without an address', async () => {
  assert.strictEqual(fileOf(await buildMini(miniPackage([page('index', 'Home')])), '/llms.txt').split('\n')[0], '# Mini');
  assert.strictEqual(fileOf(await buildMini(miniPackage([page('index', 'Home')]), { noindex: true }), '/llms.txt'), undefined);
  const local = miniPackage([page('index', 'Home')]);
  local.conf.site.site = local.conf.site.site.filter((row) => row[0] !== 'domain');
  assert.strictEqual(fileOf(await buildMini(local), '/llms.txt'), undefined);
});

test('llms-full.txt: the pages of llms.txt in its order, each with its address, description and text', async () => {
  const pkg = miniPackage(
    [page('index', 'Home'), page('trails', 'Trails'), page('secret', 'Secret')],
    [],
    { index: described('Walks in the hills.'), secret: hidden },
  );
  const txt = fileOf(await buildMini(pkg), '/llms-full.txt');
  assert.match(txt, /^# Mini\n\n> Walks in the hills\.\n\n## Home\n\nSource: https:\/\/mini\.example\/\n\nWalks in the hills\.\n\n[^#]*Home text[^#]*\n\n## Trails\n\nSource: https:\/\/mini\.example\/trails\/\n\n[^#]*Trails text\n$/);
  assert.doesNotMatch(txt, /Secret/);
});

test('llms_txt no: neither AI file', async () => {
  const files = await buildMini(miniPackage([page('index', 'Home')], [['llms_txt', 'no']]));
  assert.strictEqual(fileOf(files, '/llms.txt'), undefined);
  assert.strictEqual(fileOf(files, '/llms-full.txt'), undefined);
  assert.notStrictEqual(fileOf(files, '/sitemap.xml'), undefined);
});
