'use strict';

const { createTranslator } = require('./i18n');
const { CATALOGS } = require('./locales');
const { ConfigError } = require('./config-error');

const FLAGS = {
  '--demo': ['demo'],
  '--force': ['force'],
  '--no-images': ['noImages'],
  '--publish': ['publish'],
  '--dry-run': ['dryRun'],
};
const VALUES = {
  '--root': 'root',
  '--folder': 'folder',
  '--out': 'out',
  '--credentials': 'credentials',
  '--branch': 'branch',
  '--locale': 'locale',
  '--cache': 'cache',
};

function parseBuildArgs(argv) {
  const args = { out: 'dist' };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (FLAGS[a]) args[FLAGS[a][0]] = true;
    else if (VALUES[a]) args[VALUES[a]] = argv[++i];
    else if (a === '--watch') args.watch = Number(argv[++i] || 60) * 1000;
  }
  return args;
}

function parseAllArgs(argv) {
  const at = argv.indexOf('--locale');
  const locale = at === -1 ? undefined : argv[at + 1];
  const sites = argv.find((a, i) => !a.startsWith('--') && (at === -1 || i !== at + 1));
  return { sites, locale };
}

/** --name value pairs only; anything else marks the arguments invalid. */
function parseValueArgs(argv, names, defaults) {
  const args = { ...defaults };
  for (let i = 0; i < argv.length; i += 1) {
    const key = names[argv[i]];
    const value = argv[i + 1];
    if (!key || value === undefined) return { ...args, invalid: true };
    args[key] = value;
    i += 1;
  }
  return args;
}


const parseLibraryArgs = (argv) =>
  parseValueArgs(argv, { '--theme': 'theme', '--out': 'out', '--locale': 'locale', '--address': 'address', '--sitemap': 'sitemap' }, { theme: 'base', out: 'dist/library' });

/** google-access.js: `client --file`, `login`, `create --starter`, `online --root <folderId>` or `status`. */
function parseGoogleArgs(argv) {
  const [command, ...rest] = argv;
  if (!['client', 'login', 'create', 'online', 'status'].includes(command)) return { invalid: true };
  const args = { command, ...parseValueArgs(rest, { '--root': 'root', '--starter': 'starter', '--name': 'name', '--parent': 'parent', '--language': 'language', '--also': 'also', '--locale': 'locale', '--file': 'file' }, {}) };
  const needs = { client: 'file', online: 'root', create: 'starter' }[command];
  return needs && !args[needs] ? { ...args, invalid: true } : args;
}

const parseWizardArgs = (argv) => parseValueArgs(argv, { '--port': 'port', '--locale': 'locale' }, {});

const parseStartersArgs = (argv) => parseValueArgs(argv, { '--out': 'out', '--address': 'address', '--demos': 'demos', '--locale': 'locale' }, { out: 'dist/starters' });
const parseStarterReposArgs = (argv) => parseValueArgs(argv, { '--out': 'out', '--locale': 'locale' }, {});
const parseMigrateArgs = (argv) => parseValueArgs(argv, { '--root': 'root', '--locale': 'locale' }, {});

function cliTranslator({ locale, env }) {
  return createTranslator({ catalogs: CATALOGS, locale: locale || env.lang });
}

/** Operator-facing text for an error: theme errors carry a code, others a message. */
function describeError(err, t) {
  if (!(err instanceof ConfigError)) return err.message;
  const params = Object.fromEntries(
    Object.entries(err.params).map(([k, v]) => [k, Array.isArray(v) ? v.join(' → ') : v])
  );
  return t(`${err.namespace}.${err.code}`, params);
}

/** slowDownNotice(t) -> onWait for a Google Drive: one line per pause, while several reads wait out the same quota. */
function slowDownNotice(t, { log = console.error, now = Date.now } = {}) {
  let quietUntil = 0;
  return ({ ms }) => {
    if (now() < quietUntil) return;
    quietUntil = now() + ms;
    log(t('cli.google.slowDown', { seconds: String(Math.ceil(ms / 1000)) }));
  };
}

module.exports = { slowDownNotice, parseBuildArgs, parseAllArgs, parseLibraryArgs, parseMigrateArgs, parseStartersArgs, parseStarterReposArgs, parseGoogleArgs, parseWizardArgs, cliTranslator, describeError };
