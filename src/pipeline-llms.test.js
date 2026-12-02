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
