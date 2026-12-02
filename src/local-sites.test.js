'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { serviceSites } = require('./local-sites');
const { parseSites } = require('./sites-config');

test('serviceSites: each registry site previewed by the service under a unique address name', () => {
  const registry = [
    { name: 'Café Ana', root: 'R1', folderUrl: 'https://drive/R1', url: 'https://ana.github.io/cafe-ana/', github: { owner: 'ana', repo: 'cafe-ana' } },
    { name: 'Café  Ana!', root: 'R2' },
    { name: '¿?', root: 'R3' },
    { name: 'Author', root: 'R4' },
  ];
  const sites = serviceSites(registry);
  assert.deepStrictEqual(sites.map((s) => [s.name, s.title, s.root]), [['cafe-ana', 'Café Ana', 'R1'], ['cafe-ana-2', 'Café  Ana!', 'R2'], ['site', '¿?', 'R3'], ['author-2', 'Author', 'R4']]);
  assert.deepStrictEqual(sites[0].origins, ['https://ana.github.io']);
  assert.deepStrictEqual([sites[1].origins, sites[1].local, sites[1].targets], [[], true, {}]);
  assert.strictEqual(parseSites({ sites }).sites.length, 4, 'valid for the service');
});
