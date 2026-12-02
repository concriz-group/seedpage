// Starts the build service on this machine with the settings in ~/seedpage-local/serve.env
// (created on first run), or in the file given, and the GitHub token from `gh auth token`.
//   npm run serve:local [-- <settings file>]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const { parseEnvFile, LOCAL_DEFAULTS } = require('../src/env-file');
const { cliTranslator } = require('../src/cli');
const { readEnvironment } = require('../src/config');

const t = cliTranslator({ env: readEnvironment() });

const file = path.resolve(process.argv[2] || path.join(os.homedir(), 'seedpage-local', 'serve.env'));
if (!fs.existsSync(file)) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, LOCAL_DEFAULTS);
  console.error(t('cli.local.created', { file }));
  process.exit(2);
}
const settings = parseEnvFile(fs.readFileSync(file, 'utf8'), { home: os.homedir() });
const missing = ['SITES_FILE'].filter((name) => !settings[`SEEDPAGE_${name}`] && !settings[`CMS_${name}`]).map((name) => `SEEDPAGE_${name}`);
if (missing.length) {
  console.error(t('cli.local.missing', { names: missing.join(', '), file }));
  process.exit(2);
}

let token;
try {
  token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
} catch {
  console.error(t('cli.local.noGitHub'));
  process.exit(2);
}

const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'serve.js')], {
  stdio: 'inherit',
  env: { ...process.env, ...settings, SEEDPAGE_DEPLOY_TOKEN: token },
});
const stop = (signal) => child.kill(signal);
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
