'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { parseSites, servedSite } = require('./sites-config');
const { ConfigError } = require('./config-error');

const target = (branch, url) => ({ repo: 'https://github.com/org/senda-site.git', branch, url });
const senda = {
  name: 'senda',
  root: 'ROOT1',
  origins: ['https://senda.example', 'https://preview.senda.example'],
  targets: { preview: { ...target('preview', 'https://preview.senda.example'), noindex: true }, live: target('main', 'https://senda.example') },
};

const fails = (config, code, params) => {
  assert.throws(() => parseSites(config), (err) => {
    assert.ok(err instanceof ConfigError);
    assert.strictEqual(err.namespace, 'cli.sites');
    assert.strictEqual(err.code, code);
    assert.deepStrictEqual(err.params, params);
    return true;
  });
};

test('parseSites: build-only entries stay valid; publishing entries keep origins and targets', () => {
  const out = parseSites({ sites: [{ name: 'loja', root: 'ROOT2', out: 'dist/loja', noindex: true }, senda] });
  assert.deepStrictEqual(out.sites[0], { name: 'loja', root: 'ROOT2', out: 'dist/loja', noindex: true, origins: [], targets: {}, themes: [] });
  assert.deepStrictEqual(out.sites[1].targets.preview, { repo: 'https://github.com/org/senda-site.git', branch: 'preview', url: 'https://preview.senda.example', noindex: true });
  assert.strictEqual(out.sites[1].targets.live.noindex, false);
  assert.deepStrictEqual(out.sites[1].origins, senda.origins);
});

test('parseSites: the file needs a list of sites with unique names and a root', () => {
  fails({}, 'invalid_sites_file', {});
  fails({ sites: [{ name: 'Senda!', root: 'R' }] }, 'invalid_site', { site: 'Senda!', field: 'name' });
  fails({ sites: [{ name: 'a', root: 'R' }, { name: 'a', root: 'S' }] }, 'invalid_site', { site: 'a', field: 'name' });
  fails({ sites: [{ name: 'author', root: 'R' }] }, 'invalid_site', { site: 'author', field: 'name' });
  fails({ sites: [{ name: 'a' }] }, 'invalid_site', { site: 'a', field: 'root' });
});

test('parseSites: origins are bare https origins', () => {
  fails({ sites: [{ ...senda, origins: ['http://senda.example'] }] }, 'invalid_site', { site: 'senda', field: 'origins' });
  fails({ sites: [{ ...senda, origins: ['https://senda.example/path'] }] }, 'invalid_site', { site: 'senda', field: 'origins' });
});

test('parseSites: targets need an https repo and url, a valid branch, and preview and live must differ', () => {
  const withTarget = (name, value) => ({ sites: [{ ...senda, targets: { ...senda.targets, [name]: value } }] });
  fails(withTarget('live', { ...senda.targets.live, url: 'http://senda.example' }), 'invalid_site', { site: 'senda', field: 'targets.live.url' });
  fails(withTarget('live', { ...senda.targets.live, repo: 'git@github.com:org/x.git' }), 'invalid_site', { site: 'senda', field: 'targets.live.repo' });
  fails(withTarget('live', { ...senda.targets.live, branch: '../main' }), 'invalid_site', { site: 'senda', field: 'targets.live.branch' });
  fails(withTarget('live', { ...senda.targets.preview, noindex: false }), 'invalid_site', { site: 'senda', field: 'targets' });
  fails(withTarget('staging', senda.targets.live), 'invalid_site', { site: 'senda', field: 'targets.staging' });
});

test('parseSites: plain http is accepted only on this machine, for local previews', () => {
  const local = parseSites({ sites: [{ ...senda, origins: ['http://localhost:8790'], targets: { preview: { ...senda.targets.preview, url: 'http://localhost:8790' } } }] });
  assert.strictEqual(local.sites[0].targets.preview.url, 'http://localhost:8790');
  fails({ sites: [{ ...senda, origins: ['http://senda.example'] }] }, 'invalid_site', { site: 'senda', field: 'origins' });
  fails({ sites: [{ ...senda, targets: { preview: { ...senda.targets.preview, repo: 'http://localhost/x.git' } } }] }, 'invalid_site', { site: 'senda', field: 'targets.preview.repo' });
});

test('parseSites: theme sources, shared and per site, from https git repositories pinned to a ref or local folders', () => {
  const commons = { git: 'https://github.com/acme/cms-commons.git', ref: 'v1.2.0' };
  const out = parseSites({ themes: [commons], sites: [{ name: 'a', root: 'R', themes: [{ path: '../extra' }] }, { name: 'b', root: 'R2' }] });
  assert.deepStrictEqual(out.sites.map((s) => s.themes), [[commons, { path: '../extra' }], [commons]]);
  fails({ themes: [{ git: 'http://github.com/x.git', ref: 'v1' }], sites: [{ name: 'a', root: 'R' }] }, 'invalid_site', { site: 'a', field: 'themes' });
  fails({ sites: [{ name: 'a', root: 'R', themes: [{ git: 'https://github.com/x.git' }] }] }, 'invalid_site', { site: 'a', field: 'themes' });
  fails({ sites: [{ name: 'a', root: 'R', themes: [{ path: '' }] }] }, 'invalid_site', { site: 'a', field: 'themes' });
  fails({ sites: [{ name: 'a', root: 'R', themes: 'x' }] }, 'invalid_site', { site: 'a', field: 'themes' });
});

test('servedSite: a site with a target, or a local one (npm start), is served; a build-only one is not', () => {
  assert.deepStrictEqual([{ targets: { live: {} } }, { targets: {}, local: true }, { targets: {} }, {}].map(servedSite), [true, true, false, false]);
});
