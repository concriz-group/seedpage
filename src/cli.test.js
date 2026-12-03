'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { parseBuildArgs, parseAllArgs, parseMigrateArgs, parseLibraryArgs, parseStartersArgs, parseStarterReposArgs, parseGoogleArgs, parseWizardArgs, cliTranslator } = require('./cli');

test('parseBuildArgs reads every option, including --locale', () => {
  const args = parseBuildArgs([
    '--root', 'R', '--out', 'o', '--credentials', 'c', '--force', '--no-images', '--watch', '30',
    '--publish', '--branch', 'b', '--dry-run', '--locale', 'pt-BR', '--demo', '--cache', 'k',
  ]);
  assert.deepStrictEqual(args, {
    root: 'R', out: 'o', credentials: 'c', force: true, noImages: true, watch: 30000,
    publish: true, branch: 'b', dryRun: true, locale: 'pt-BR', demo: true, cache: 'k',
  });
  assert.deepStrictEqual(parseBuildArgs([]), { out: 'dist' });
  assert.strictEqual(parseBuildArgs(['--watch']).watch, 60000);
  assert.strictEqual(parseBuildArgs(['--folder', 'my-site']).folder, 'my-site');
});

test('parseAllArgs reads the sites file and --locale in any order', () => {
  assert.deepStrictEqual(parseAllArgs(['--locale', 'pt', 'sites.json']), { sites: 'sites.json', locale: 'pt' });
  assert.deepStrictEqual(parseAllArgs(['sites.json']), { sites: 'sites.json', locale: undefined });
});

test('cliTranslator: --locale beats LANG, LANG beats English', () => {
  assert.strictEqual(cliTranslator({ locale: 'pt-BR', env: { lang: 'en_US.UTF-8' } }).locale, 'pt-BR');
  assert.strictEqual(cliTranslator({ env: { lang: 'pt_BR.UTF-8' } }).locale, 'pt-BR');
  assert.strictEqual(cliTranslator({ env: { lang: null } }).locale, 'en');
});

test('cliTranslator: unsupported languages print English', () => {
  const t = cliTranslator({ env: { lang: 'fr_FR.UTF-8' } });
  assert.match(t('cli.build.usage'), /^usage: build-site\.js/);
});

test('cli texts are localized', () => {
  const pt = cliTranslator({ locale: 'pt-BR', env: {} });
  assert.match(pt('cli.build.usage'), /^uso: build-site\.js/);
  assert.strictEqual(pt('cli.build.failed', { error: 'x' }), 'falha no build: x');
  assert.strictEqual(pt('cli.files.written', { count: 1, dir: 'd', ms: 5 }), '1 arquivo em d, 5ms');
});

test('describeError: theme errors become translated operator messages; others keep their message', () => {
  const { describeError } = require('./cli');
  const { ThemeError } = require('./theme-manifest');
  const t = cliTranslator({ locale: 'en', env: {} });
  assert.strictEqual(
    describeError(new ThemeError('unknown_theme', { theme: 'ghost', installed: 'base, senda' }), t),
    'Theme "ghost" is not installed. Installed themes: base, senda.'
  );
  assert.strictEqual(
    describeError(new ThemeError('extends_cycle', { theme: 'a', chain: ['a', 'b', 'a'] }), t),
    'Theme "a" extends itself: a → b → a'
  );
  const pt = cliTranslator({ locale: 'pt-BR', env: {} });
  assert.match(describeError(new ThemeError('css_import', { theme: 'senda', src: 'css/a.css' }), pt), /@import/);
  assert.strictEqual(describeError(new Error('boom'), t), 'boom');
});

test('describeError: configuration errors use their own catalog namespace', () => {
  const { describeError, cliTranslator } = require('./cli');
  const { ConfigError } = require('./config-error');
  const t = cliTranslator({ locale: 'en', env: {} });
  assert.strictEqual(describeError(new ConfigError('cli.sites', 'invalid_site', { site: 'senda', field: 'origins' }), t), 'Site "senda": invalid value for "origins".');
});

test('parseMigrateArgs reads --root and --locale, and flags anything else', () => {
  assert.deepStrictEqual(parseMigrateArgs(['--root', 'R', '--locale', 'pt-BR']), { root: 'R', locale: 'pt-BR' });
  assert.strictEqual(parseMigrateArgs(['--root']).invalid, true);
  assert.strictEqual(parseMigrateArgs(['extra']).invalid, true);
});

test('parseLibraryArgs reads --theme, --out, --locale, --address and --sitemap, and flags anything else', () => {
  assert.deepStrictEqual(parseLibraryArgs([]), { theme: 'base', out: 'dist/library' });
  assert.deepStrictEqual(parseLibraryArgs(['--theme', 'senda', '--out', 'x', '--locale', 'pt-BR']), { theme: 'senda', out: 'x', locale: 'pt-BR' });
  assert.strictEqual(parseLibraryArgs(['--address', 'https://demo.seedpage.uk/library']).address, 'https://demo.seedpage.uk/library');
  assert.strictEqual(parseLibraryArgs(['--sitemap', 'dist/gallery/sitemap.xml']).sitemap, 'dist/gallery/sitemap.xml');
  assert.strictEqual(parseLibraryArgs(['--theme']).invalid, true);
  assert.strictEqual(parseLibraryArgs(['--nope', 'x']).invalid, true);
});

test('parseStarterReposArgs reads --out', () => {
  assert.deepStrictEqual(parseStarterReposArgs(['--out', 'x']), { out: 'x' });
  assert.strictEqual(parseStarterReposArgs(['y']).invalid, true);
});

test('parseStartersArgs reads --out and --locale, and flags anything else', () => {
  assert.deepStrictEqual(parseStartersArgs([]), { out: 'dist/starters' });
  assert.deepStrictEqual(parseStartersArgs(['--out', 'x']), { out: 'x' });
  assert.deepStrictEqual(parseStartersArgs(['--address', 'https://starters.seedpage.uk']), { out: 'dist/starters', address: 'https://starters.seedpage.uk' });
  assert.deepStrictEqual(parseStartersArgs(['--demos', 'demo.seedpage.uk']), { out: 'dist/starters', demos: 'demo.seedpage.uk' });
  assert.strictEqual(parseStartersArgs(['x']).invalid, true);
});

test('parseGoogleArgs: login, status, create from a starter, online with a site folder; connect is gone', () => {
  assert.deepStrictEqual(parseGoogleArgs(['login']), { command: 'login' });
  assert.deepStrictEqual(parseGoogleArgs(['client', '--file', 'c.json']), { command: 'client', file: 'c.json' });
  assert.strictEqual(parseGoogleArgs(['client']).invalid, true);
  assert.strictEqual(parseGoogleArgs(['connect', '--root', 'F1']).invalid, true);
  assert.deepStrictEqual(parseGoogleArgs(['create', '--starter', 'blog', '--name', 'My blog', '--parent', 'P']), { command: 'create', starter: 'blog', name: 'My blog', parent: 'P' });
  assert.strictEqual(parseGoogleArgs(['create']).invalid, true);
  assert.deepStrictEqual(parseGoogleArgs(['online', '--root', 'R']), { command: 'online', root: 'R' });
  assert.strictEqual(parseGoogleArgs(['online']).invalid, true);
  assert.strictEqual(parseGoogleArgs(['translate', '--root', 'R', '--to', 'pt-BR']).invalid, true);
  assert.deepStrictEqual(parseGoogleArgs(['create', '--starter', 'blog', '--language', 'pt-BR', '--also', 'en']), { command: 'create', starter: 'blog', language: 'pt-BR', also: 'en' });
  assert.strictEqual(parseGoogleArgs(['other']).invalid, true);
  assert.strictEqual(parseGoogleArgs([]).invalid, true);
});

test('parseWizardArgs: a port and a language, both optional', () => {
  assert.deepStrictEqual(parseWizardArgs([]), {});
  assert.deepStrictEqual(parseWizardArgs(['--port', '4100', '--locale', 'pt-BR']), { port: '4100', locale: 'pt-BR' });
  assert.strictEqual(parseWizardArgs(['--nope']).invalid, true);
});

test('cli: a wait for Google is told once per pause, not once per waiting read', () => {
  const { slowDownNotice } = require('./cli');
  const lines = [];
  let now = 0;
  const notice = slowDownNotice(cliTranslator({ locale: 'en', env: {} }), { log: (line) => lines.push(line), now: () => now });
  notice({ ms: 20000 });
  notice({ ms: 20000 });
  now = 20001;
  notice({ ms: 500 });
  assert.strictEqual(lines.length, 2);
  assert.match(lines[0], /Google asked SeedPage to slow down/);
  assert.match(lines[0], /20 s/);
  assert.match(lines[1], /1 s/);
});

test('the build usage text names only options the build reads', () => {
  const usage = require('../locales/en.json').messages['cli.build.usage'];
  const options = [...new Set(usage.match(/--[a-z-]+/g))];
  const unread = options.filter((o) => Object.keys(parseBuildArgs([o, '5'])).length === Object.keys(parseBuildArgs([])).length && parseBuildArgs([o, '5']).out === 'dist');
  assert.deepStrictEqual(unread, []);
});
