'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createWizardActions, createBuildStore } = require('./wizard-actions');

const PKG = {
  manifest: { name: 'mini', title: 'Mini', kind: 'Restaurant', segment: 'food', description: 'A place' },
  conf: { site: { site: [['key', 'value'], ['name', '{site.name}']] }, templates: {} },
  pages: [{ path: 'index', model: { title: '{site.name}', content: [] } }],
  fragments: [],
  pageSettings: {},
  fragmentSettings: {},
  data: {},
};
const PALETTES = [
  { name: 'green', label: { en: 'Green and gold', 'pt-BR': 'Verde e dourado' }, tokens: { 'color-dark': '#56735f' }, swatch: ['#56735f', '#d4a548'] },
  { name: 'navy', label: { en: 'Navy' }, tokens: { 'color-dark': '#2e4a62', 'color-accent': '#c9a25a' }, swatch: ['#2e4a62', '#c9a25a'] },
];

function actions(overrides = {}) {
  const sites = [];
  const log = { built: [], create: null, said: [] };
  const google = (say = () => {}) => ({
    account: () => ({ email: 'ana@example.com' }),
    login: async () => 'ana@example.com',
    create: async (args) => ((log.create = args), say('creating'), { rootId: 'ROOT', name: args.values.name, url: 'https://drive/ROOT' }),
  });
  const a = createWizardActions({
    setup: google,
    starters: { list: () => ['mini'], load: () => PKG },
    imagesOf: async (pkg, size) => ({ 'hero.jpg': Buffer.from(size ? 'small' : 'big') }),
    buildStarter: async (site) => ((log.built.push(site)), [{ path: '/index.html', content: 'starter' }]),
    buildDrive: async (root) => [{ path: '/index.html', content: `drive ${root}` }],
    registry: {
      list: () => sites,
      add: (s) => (sites.some((x) => x.root === s.root) ? sites.splice(sites.findIndex((x) => x.root === s.root), 1, s) : sites.push(s)),
      trash: (root, extra) => ((log.trashed = [root, extra]), sites.splice(sites.findIndex((x) => x.root === root), 1)),
    },
    github: {
      move: async (args, say) => ((log.move = args), say('movingHistory'), { owner: 'ana', repo: 'mini-source', url: 'https://github.com/ana/mini-source', pages: 'mini', private: true }),
      create: async (args, say) => ((log.git = args), say('creatingRepo'), args.visibility === 'private' ? { dir: '/home/sites/mini', owner: 'ana', repo: 'mini-source', url: 'https://github.com/ana/mini-source', pages: 'mini', private: true } : { dir: '/home/sites/mini', owner: 'ana', repo: 'mini', url: 'https://github.com/ana/mini' }),
    },
    buildFolder: async (dir) => [{ path: '/index.html', content: `folder ${dir}` }],
    local: {
      create: async (args, say) => ((log.local = args), say('creatingFolder'), { dir: '/home/sites/mini' }),
      read: async (dir) => ((log.read = dir), log.folder || { 'conf/site.json': JSON.stringify({ site: [['key', 'value'], ['name', 'Mini']] }), 'content/pages/en/index.json': '{"title":"Home","content":[]}', 'content/assets/a.jpg': Buffer.from('A') }),
    },
    palettesOf: () => PALETTES,
    ...overrides,
  });
  return { a, log, sites, say: (code) => log.said.push(code) };
}

test('state: the account, the starters, the palette and the sites made before', () => {
  const { a } = actions();
  assert.deepStrictEqual(a.state(), { account: { email: 'ana@example.com' }, starters: [{ name: 'mini', title: 'Mini', kind: 'Restaurant', segment: 'food', description: 'A place', languages: [{ tag: 'en', name: 'English' }], language: 'en', palettes: [{ name: 'green', label: 'Green and gold', swatch: ['#56735f', '#d4a548'] }, { name: 'navy', label: 'Navy', swatch: ['#2e4a62', '#c9a25a'] }], thumb: null }], languages: a.state().languages, sites: [], storages: ['folder', 'git', 'drive'], hosts: ['github-pages', 'cloudflare-pages'] });
  assert.deepStrictEqual(a.state().languages, [{ tag: 'en', name: 'English' }, { tag: 'es', name: 'Español' }, { tag: 'pt-BR', name: 'Português' }]);
});

test('state: a starter with a picture kept for its language shows it, without building anything', () => {
  const { a, log } = actions({ thumbOf: (name, tag) => (name === 'mini' && tag === 'en' ? Buffer.from('webp') : null) });
  assert.strictEqual(a.state().starters[0].thumb, '/thumbs/mini/en.webp');
  assert.strictEqual(String(a.thumb('mini', 'en')), 'webp');
  assert.strictEqual(a.thumb('mini', 'de'), null);
  assert.deepStrictEqual(log.built, []);
});

test('state and preview: a starter in two languages, offered in the wizard\'s language first, built in the chosen ones', async () => {
  const bi = {
    ...PKG,
    manifest: { ...PKG.manifest, i18n: { 'pt-BR': { title: 'Mínimo', kind: 'Restaurante', description: 'Um lugar' } } },
    conf: { site: { site: [['key', 'value'], ['name', '{site.name}'], ['default_language', 'en'], ['other_languages', 'pt-BR']] }, templates: {} },
    pages: [{ path: 'en/index', model: { title: '{site.name}', content: [] } }, { path: 'pt-br/index', model: { title: 'Início', content: [] } }],
  };
  const built = [];
  const make = (locale) => createWizardActions({ locale, setup: () => ({ account: () => null }), starters: { list: () => ['mini'], load: () => bi }, imagesOf: async () => ({}), buildStarter: async (site) => (built.push(site), []), registry: { list: () => [] }, palettesOf: () => PALETTES });
  assert.deepStrictEqual(make('pt-BR').state().starters[0], { name: 'mini', title: 'Mínimo', kind: 'Restaurante', segment: 'food', description: 'Um lugar', languages: [{ tag: 'en', name: 'English' }, { tag: 'pt-BR', name: 'Português' }], language: 'pt-BR', palettes: [{ name: 'green', label: 'Verde e dourado', swatch: ['#56735f', '#d4a548'] }, { name: 'navy', label: 'Navy', swatch: ['#2e4a62', '#c9a25a'] }] , thumb: null });
  assert.strictEqual(make('pt').state().starters[0].palettes[0].label, 'Verde e dourado', 'a combination\'s name in the base language');
  assert.strictEqual(make('pt').state().starters[0].language, 'pt-BR', 'by the base language');
  assert.strictEqual(make('de').state().starters[0].language, 'en');
  await make('en').preview({ starter: 'mini', language: 'pt-BR' });
  assert.deepStrictEqual(Object.values(built[0].sheets)[0].site.slice(1), [['name', 'Mínimo'], ['default_language', 'pt-BR']]);
  await make('en').preview({ starter: 'mini', language: 'pt-BR', also: ['en'] });
  assert.deepStrictEqual(Object.values(built[1].sheets)[0].site.slice(2), [['default_language', 'pt-BR'], ['other_languages', 'en']]);
});

test('preview: the starter with the name, color combination, small images, kept under an id', async () => {
  const { a, log } = actions();
  const id = await a.preview({ starter: 'mini', name: ' Bistro ', palette: 'navy' });
  assert.strictEqual(a.store.file(id, '/index.html'), 'starter');
  const site = log.built[0];
  const tabs = Object.values(site.sheets)[0];
  assert.deepStrictEqual(tabs.site, [['key', 'value'], ['name', 'Bistro'], ['default_language', 'en']]);
  assert.deepStrictEqual(tabs.theme, [['token', 'value'], ['color-dark', '#2e4a62'], ['color-accent', '#c9a25a']]);
  await assert.rejects(() => a.preview({ starter: 'mini', palette: 'nope' }), { code: 'unknown_palette' });
  assert.deepStrictEqual(Object.values(site.bytes).map(String).sort(), ['small']);
  await a.preview({ starter: 'mini', name: '' });
  assert.deepStrictEqual(Object.values(log.built[1].sheets)[0].site[1], ['name', 'Mini'], 'the starter title by default');
  await assert.rejects(() => a.preview({ starter: 'nope' }), { code: 'unknown_starter' });
  assert.strictEqual(await a.login(), 'ana@example.com');
});

test('create: Drive, first build; the site is remembered', async () => {
  const { a, log, sites, say } = actions();
  const out = await a.create({ starter: 'mini', name: 'Bistro' }, say);
  assert.deepStrictEqual(Object.keys(log.create.images).sort(), ['hero.jpg']);
  assert.strictEqual(String(log.create.images['hero.jpg']), 'big', 'full-size images in Drive');
  assert.deepStrictEqual({ ...out, build: typeof out.build }, { name: 'Bistro', root: 'ROOT', folderUrl: 'https://drive/ROOT', build: 'string' });
  assert.strictEqual(a.store.file(out.build, '/index.html'), 'drive ROOT');
  assert.deepStrictEqual(sites, [{ name: 'Bistro', root: 'ROOT', starter: 'mini', folderUrl: 'https://drive/ROOT' }]);
  assert.deepStrictEqual(log.said, ['creating', 'building']);
});

test('create: a language the starter is not written in takes its main language\'s content', async () => {
  const calls = [];
  const google = () => ({ create: async (args) => (calls.push([args.pkg.manifest.language, args.pkg.pages.map((p) => p.path)]), { rootId: 'ROOT', name: 'B', url: 'u' }) });
  const a = createWizardActions({ setup: google, starters: { list: () => ['mini'], load: () => PKG }, imagesOf: async () => ({}), buildDrive: async () => [], registry: { list: () => [], add: () => {} }, catalogs: { en: {}, es: {} } });
  await a.create({ starter: 'mini', language: 'es' });
  assert.deepStrictEqual(calls, [['es', ['index']]]);
  await assert.rejects(() => a.create({ starter: 'mini', language: 'not a tag!' }), { code: 'invalid_language' });
  await assert.rejects(() => a.preview({ starter: 'mini', language: 'en', also: ['??'] }), { code: 'invalid_language' });
});

test('open: a site made before is built again from Drive; an unknown one is refused', async () => {
  const { a, sites, log, say } = actions();
  sites.push({ root: 'ROOT' });
  const id = await a.open('ROOT', say);
  assert.strictEqual(a.store.file(id, '/index.html'), 'drive ROOT');
  assert.deepStrictEqual(log.said, ['building']);
  await assert.rejects(() => a.open('OTHER'), { code: 'unknown_site' });
});

test('open: other build errors are not hidden', async () => {
  const { a, sites } = actions();
  sites.push({ root: 'ROOT' });
  assert.strictEqual(a.store.file(await a.open('ROOT'), '/index.html'), 'drive ROOT');
  const broken = createWizardActions({ setup: () => ({}), starters: { list: () => [] }, buildDrive: async () => { throw new Error('boom'); }, registry: { list: () => [{ root: 'R' }] } });
  await assert.rejects(() => broken.open('R'), /boom/);
});

test('open: a site the local service already previews opens there, without building', async () => {
  let built = 0;
  const a = createWizardActions({ setup: () => ({}), starters: { list: () => [] }, buildDrive: async () => (built += 1, []), registry: { list: () => [{ root: 'R' }, { root: 'NEW' }] }, previewOf: async (root) => (root === 'R' ? 'http://site.localhost:8787/seedpage/enter?key=k' : null) });
  assert.deepStrictEqual(await a.open('R'), { url: 'http://site.localhost:8787/seedpage/enter?key=k' });
  assert.strictEqual(built, 0);
  assert.strictEqual(typeof (await a.open('NEW')), 'string', 'not in the service yet: built here');
});

test('createBuildStore: the newest builds are kept', () => {
  const store = createBuildStore(2);
  const ids = [1, 2, 3].map((n) => store.put([{ path: '/a', content: String(n) }]));
  assert.deepStrictEqual(ids.map((id) => store.has(id)), [false, true, true]);
  assert.strictEqual(store.file(ids[2], '/a'), '3');
  assert.strictEqual(store.file(ids[2], '/b'), null);
  assert.strictEqual(store.file('nope', '/a'), null);
});

test('online: puts a site made before online and remembers where', async () => {
  const sites = [{ name: 'Bistro', root: 'ROOT', folderUrl: 'https://drive/ROOT' }];
  const seen = [];
  const a = createWizardActions({
    setup: () => ({}),
    starters: { list: () => [] },
    registry: { list: () => sites, add: (s) => sites.splice(0, sites.length, s) },
    publish: async (site, say) => (seen.push(site), say('uploading'), { host: 'github-pages', owner: 'ana', repo: 'bistro', url: 'https://ana.github.io/bistro/' }),
  });
  const said = [];
  assert.deepStrictEqual(await a.online('ROOT', (c) => said.push(c)), { name: 'Bistro', root: 'ROOT', url: 'https://ana.github.io/bistro/', host: 'github-pages', folderUrl: 'https://drive/ROOT' });
  assert.deepStrictEqual(said, ['uploading']);
  assert.deepStrictEqual(sites, [{ name: 'Bistro', root: 'ROOT', folderUrl: 'https://drive/ROOT', github: { owner: 'ana', repo: 'bistro' }, host: 'github-pages', url: 'https://ana.github.io/bistro/' }]);
  await a.online('ROOT');
  assert.deepStrictEqual(seen[1].github, { owner: 'ana', repo: 'bistro' }, 'the next publish gets the repository');
  await assert.rejects(() => a.online('NOPE'), { code: 'unknown_site' });
});

test('online: a site on its own domain comes back with the DNS step to show again', async () => {
  const sites = [{ name: 'SeedPage', root: 'ROOT' }];
  const dnsNote = { code: 'dnsSub', params: { domain: 'www.x.com', account: 'ana.github.io' } };
  const a = createWizardActions({ setup: () => ({}), starters: { list: () => [] }, registry: { list: () => sites, add: () => {} }, publish: async () => ({ host: 'github-pages', owner: 'ana', repo: 'x', url: 'https://www.x.com/', dnsNote }) });
  assert.deepStrictEqual((await a.online('ROOT')).dnsNote, dnsNote);
});

test('create: on GitHub, a folder of this computer built; open builds it again from there', async () => {
  const { a, log, sites, say } = actions();
  const out = await a.create({ starter: 'mini', name: 'Mini', storage: 'git', visibility: 'public' }, say);
  assert.deepStrictEqual([out.name, out.root, out.folderUrl], ['Mini', '/home/sites/mini', 'https://github.com/ana/mini']);
  assert.strictEqual(a.store.file(out.build, '/index.html'), 'folder /home/sites/mini');
  assert.deepStrictEqual(Object.keys(log.git.images), ['hero.jpg']);
  assert.deepStrictEqual(log.said, ['creatingRepo', 'building']);
  assert.deepStrictEqual(sites, [{ name: 'Mini', root: '/home/sites/mini', folder: '/home/sites/mini', starter: 'mini', folderUrl: 'https://github.com/ana/mini', github: { owner: 'ana', repo: 'mini' } }]);
  assert.strictEqual(a.store.file(await a.open('/home/sites/mini'), '/index.html'), 'folder /home/sites/mini');
  assert.strictEqual(log.git.owner, '', 'the account itself when no organization is given');
  await a.create({ starter: 'mini', storage: 'git', owner: ' acme-co ' }, say);
  assert.strictEqual(log.git.owner, 'acme-co');
  await assert.rejects(a.create({ starter: 'mini', storage: 'git', owner: 'not an/owner' }), { code: 'invalid_owner' });
  const plain = createWizardActions({ setup: () => ({ account: () => null }), starters: { list: () => ['mini'], load: () => PKG }, imagesOf: async () => ({}), registry: { list: () => [] } });
  assert.deepStrictEqual(plain.state().storages, ['drive']);
  assert.deepStrictEqual(createWizardActions({ setup: () => ({ account: () => null }), starters: { list: () => [] }, registry: { list: () => [] }, local: {} }).state().storages, ['folder', 'drive']);
  await assert.rejects(plain.create({ starter: 'mini', storage: 'git' }), { code: 'no_github_client' });
});

test('languages: only those SeedPage is translated into, English first; another is refused', async () => {
  const a = createWizardActions({ setup: () => ({ account: () => null }), starters: { list: () => ['mini'], load: () => PKG }, imagesOf: async () => ({}), registry: { list: () => [] }, catalogs: { 'pt-BR': {}, en: {}, es: {} } });
  assert.deepStrictEqual(a.state().languages.map((l) => l.tag), ['en', 'es', 'pt-BR']);
  await assert.rejects(() => a.preview({ starter: 'mini', language: 'de' }), { code: 'invalid_language' });
  await assert.rejects(() => a.preview({ starter: 'mini', language: 'en', also: ['fr'] }), { code: 'invalid_language' });
});

test('create: only on this computer, a folder built, neither Google nor GitHub asked', async () => {
  const google = () => { throw new Error('Google asked'); };
  const { a, log, sites, say } = actions({ setup: () => ({ account: () => null, create: google }), github: { create: google } });
  const out = await a.create({ starter: 'mini', name: 'Mini', storage: 'folder' }, say);
  assert.deepStrictEqual([out.name, out.root, out.folderUrl, out.storage], ['Mini', '/home/sites/mini', null, 'folder']);
  assert.strictEqual(a.state().sites[0].storage, 'folder');
  assert.strictEqual(a.store.file(out.build, '/index.html'), 'folder /home/sites/mini');
  assert.deepStrictEqual(Object.keys(log.local.images), ['hero.jpg']);
  assert.deepStrictEqual(log.said, ['creatingFolder', 'building']);
  assert.deepStrictEqual(sites, [{ name: 'Mini', root: '/home/sites/mini', folder: '/home/sites/mini', starter: 'mini' }]);
  const plain = createWizardActions({ setup: () => ({ account: () => null }), starters: { list: () => ['mini'], load: () => PKG }, imagesOf: async () => ({}), registry: { list: () => [] } });
  await assert.rejects(plain.create({ starter: 'mini', storage: 'folder' }), { code: 'bad_request' });
});

test('create: on GitHub with private sources by default, the two repositories remembered', async () => {
  const { a, log, sites, say } = actions();
  const out = await a.create({ starter: 'mini', name: 'Mini', storage: 'git', pagesRepo: ' mini ', sourcesRepo: 'mini-source' }, say);
  assert.deepStrictEqual([log.git.visibility, log.git.pagesRepo, log.git.sourcesRepo], ['private', 'mini', 'mini-source']);
  assert.strictEqual(out.folderUrl, 'https://github.com/ana/mini-source');
  assert.deepStrictEqual(sites, [{ name: 'Mini', root: '/home/sites/mini', folder: '/home/sites/mini', starter: 'mini', folderUrl: 'https://github.com/ana/mini-source', sources: { owner: 'ana', repo: 'mini-source', private: true }, pages: { owner: 'ana', repo: 'mini' } }]);
  await assert.rejects(a.create({ starter: 'mini', storage: 'git', pagesRepo: 'not/a repo' }), { code: 'invalid_repo' });
  await assert.rejects(a.create({ starter: 'mini', storage: 'git', visibility: 'secret' }), { code: 'bad_request' });
});

test('online: a site with private sources keeps its pages repository apart', async () => {
  const sites = [{ name: 'Menu', root: '/s/m', folder: '/s/m', sources: { owner: 'ana', repo: 'menu-source', private: true }, pages: { owner: 'ana', repo: 'menu' } }];
  const a = createWizardActions({ setup: () => ({}), starters: { list: () => [] }, registry: { list: () => sites, add: (s) => sites.splice(0, 1, s) }, publish: async () => ({ host: 'github-pages', owner: 'ana', repo: 'menu', url: 'https://ana.github.io/menu/' }) });
  await a.online('/s/m');
  assert.deepStrictEqual(sites[0], { name: 'Menu', root: '/s/m', folder: '/s/m', sources: { owner: 'ana', repo: 'menu-source', private: true }, pages: { owner: 'ana', repo: 'menu' }, host: 'github-pages', url: 'https://ana.github.io/menu/' });
});

test('online: on Cloudflare Pages, or switched there, its project and host remembered', async () => {
  const sites = [{ name: 'Bistro', root: 'ROOT', github: { owner: 'ana', repo: 'bistro' }, url: 'https://ana.github.io/bistro/' }];
  const asked = [];
  const a = createWizardActions({
    setup: () => ({ account: () => null }),
    starters: { list: () => [] },
    registry: { list: () => sites, add: (s) => sites.splice(0, 1, s) },
    publish: async (site, say, options) => (asked.push(options), { host: 'cloudflare-pages', project: 'bistro', account: 'acc1', url: 'https://bistro.pages.dev/', left: site.url }),
  });
  const out = await a.online('ROOT', () => {}, { host: 'cloudflare-pages' });
  assert.deepStrictEqual(asked, [{ host: 'cloudflare-pages' }]);
  assert.deepStrictEqual(out, { name: 'Bistro', root: 'ROOT', url: 'https://bistro.pages.dev/', host: 'cloudflare-pages', folderUrl: undefined, left: 'https://ana.github.io/bistro/' });
  assert.deepStrictEqual(sites[0], { name: 'Bistro', root: 'ROOT', github: { owner: 'ana', repo: 'bistro' }, cloudflare: { project: 'bistro', account: 'acc1' }, host: 'cloudflare-pages', url: 'https://bistro.pages.dev/' }, 'the old repository kept, to say where the old copy is');
  assert.deepStrictEqual(a.state().hosts, ['github-pages', 'cloudflare-pages']);
  assert.deepStrictEqual(a.publishState('ROOT'), { url: 'https://bistro.pages.dev/', host: 'cloudflare-pages', hosts: ['github-pages', 'cloudflare-pages'], cloudflare: { connected: false } });
  assert.deepStrictEqual(a.publishState('NEW'), { url: null, host: null, hosts: ['github-pages', 'cloudflare-pages'], cloudflare: { connected: false } });
});

test('cloudflare: the kept token passed through, never offered where there is none', async () => {
  const calls = [];
  const cloudflare = { connect: async (t, acc) => (calls.push([t, acc]), { account: { id: 'a' } }), state: () => ({ connected: true }), forget: () => ({ connected: false }) };
  const a = createWizardActions({ setup: () => ({}), starters: { list: () => [] }, registry: { list: () => [] }, cloudflare });
  assert.deepStrictEqual(await a.cloudflareConnect('t', 'a'), { account: { id: 'a' } });
  assert.deepStrictEqual([calls, a.cloudflareState(), a.cloudflareForget()], [[['t', 'a']], { connected: true }, { connected: false }]);
  assert.deepStrictEqual(a.publishState('X').cloudflare, { connected: true });
  const none = createWizardActions({ setup: () => ({}), starters: { list: () => [] }, registry: { list: () => [] } });
  assert.deepStrictEqual(none.cloudflareState(), { connected: false });
  assert.throws(() => none.cloudflareForget(), { code: 'bad_request' });
});

test('move: a site only on this computer to GitHub, the same folder, private sources by default', async () => {
  const { a, log, sites, say } = actions();
  await a.create({ starter: 'mini', name: 'Mini', storage: 'folder' }, say);
  const out = await a.move('/home/sites/mini', { to: 'git', owner: '', sourcesRepo: '', pagesRepo: 'mini' }, say);
  assert.deepStrictEqual(out, { name: 'Mini', root: '/home/sites/mini', storage: 'git' });
  assert.deepStrictEqual([log.move.dir, log.move.title, log.move.visibility, log.move.pagesRepo], ['/home/sites/mini', 'Mini', 'private', 'mini']);
  assert.deepStrictEqual(sites, [{ name: 'Mini', root: '/home/sites/mini', folder: '/home/sites/mini', starter: 'mini', folderUrl: 'https://github.com/ana/mini-source', sources: { owner: 'ana', repo: 'mini-source', private: true }, pages: { owner: 'ana', repo: 'mini' } }]);
  await assert.rejects(a.move('/home/sites/mini', { to: 'git' }), { code: 'not_local' });
  await assert.rejects(a.move('/home/sites/mini', { to: 'nowhere' }), { code: 'bad_request' });
});

test('move: a site only on this computer into Google Drive, written as a starter is; the folder to the site trash', async () => {
  const trashed = [];
  const { a, log, sites, say } = actions({ trash: { moveToTrash: async (dir) => (trashed.push(dir), '/home/.trash/mini'), forget: async () => {} } });
  await a.create({ starter: 'mini', name: 'Mini', storage: 'folder' }, say);
  log.said.length = 0;
  const out = await a.move('/home/sites/mini', { to: 'drive' }, say);
  assert.deepStrictEqual(out, { name: 'Mini', root: 'ROOT', storage: 'drive' });
  assert.strictEqual(log.read, '/home/sites/mini');
  assert.deepStrictEqual([log.create.pkg.manifest.title, log.create.pkg.pages.map((p) => p.path), Object.keys(log.create.images), log.create.values], ['Mini', ['en/index'], ['a.jpg'], { name: 'Mini' }]);
  assert.deepStrictEqual(trashed, ['/home/sites/mini']);
  assert.deepStrictEqual(sites, [{ name: 'Mini', root: 'ROOT', starter: 'mini', folderUrl: 'https://drive/ROOT' }]);
  assert.deepStrictEqual(log.trashed, ['/home/sites/mini', { removedAt: log.trashed[1].removedAt, trashedFolder: '/home/.trash/mini' }], 'the folder kept a while in the site trash, to restore');
  assert.deepStrictEqual(log.said, ['convertingSite', 'creating', 'trashingFolder']);
});

test('move: a folder with files Drive cannot hold is refused before anything is made; a failure in Drive leaves the folder', async () => {
  const { a, log, say } = actions({ trash: { moveToTrash: async () => { throw new Error('not trashed'); }, forget: async () => {} } });
  await a.create({ starter: 'mini', name: 'Mini', storage: 'folder' }, say);
  log.folder = { 'conf/site.json': '{}', 'content/notes.txt': 'x' };
  await assert.rejects(a.move('/home/sites/mini', { to: 'drive' }), (err) => err.code === 'convert_blocked' && err.details.what === 'content/notes.txt');
  assert.strictEqual(log.create, null);
  log.folder = null;
  const failing = actions({ setup: () => ({ account: () => null, create: async () => { throw new Error('Drive down'); } }) });
  await failing.a.create({ starter: 'mini', name: 'Mini', storage: 'folder' }, failing.say);
  await assert.rejects(failing.a.move('/home/sites/mini', { to: 'drive' }), /Drive down/);
  assert.deepStrictEqual(failing.sites.map((s) => s.root), ['/home/sites/mini'], 'the folder site stays as it was');
});

test('purge: a GitHub site with private sources deleted for good takes both its repositories', async () => {
  const deleted = [];
  const gone = { name: 'Menu', root: '/s/m', folder: '/s/m', sources: { owner: 'ana', repo: 'menu-source', private: true }, pages: { owner: 'ana', repo: 'menu' }, removedAt: 1, trashedFolder: '/t/m' };
  const a = createWizardActions({
    setup: () => ({}),
    starters: { list: () => [] },
    registry: { list: () => [], removed: () => [gone], purge: () => {} },
    trash: { deleteRepo: async (site) => deleted.push(`${site.github.owner}/${site.github.repo}`), removeFolder: async () => {} },
  });
  await a.purge('/s/m');
  assert.deepStrictEqual(deleted, ['ana/menu-source', 'ana/menu']);
});
