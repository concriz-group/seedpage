#!/usr/bin/env node
'use strict';

const { createDriveStore } = require('./drive-store');

/**
 * Google access on the person's computer (feature 023):
 *
 *   node src/google-access.js client --file <downloaded.json> the OAuth client of the install's own Google Cloud project
 *   node src/google-access.js login                    the person's own sign-in (reads and writes)
 *   node src/google-access.js create --starter <name> [--name "<site name>"] [--language pt-BR] [--also en,es] [--parent <folderId>]
 *                                                       a starter site in their Drive, in the chosen languages
 *   node src/google-access.js online --root <folderId>    the site on GitHub Pages (or published again)
 *   node src/google-access.js status
 */

const { readGoogleAccess, readGitHubClient, readEnvironment } = require('./config');
const { parseGoogleArgs, cliTranslator, describeError } = require('./cli');
const { readSecret, writeSecret } = require('./local-secrets');
const { signIn } = require('./desktop-auth');
const { desktopClient, googleFiles, createSiteDrive, saveDesktopClient, USER_SCOPES } = require('./google-clients');
const { createGoogleSetup } = require('./google-setup');
const { openUrl } = require('./open-url');
const { settleHome } = require('./home-move');
const { loadStarter } = require('./starter-files');
const { starterImages } = require('./placeholder-image');
const { chooseLanguages } = require('./starter-languages');
const { createSiteRegistry } = require('./site-registry');
const { createOnline } = require('./online-setup');
const { discoverSite } = require('./discover-site');
const { siteSettings } = require('./site-settings');
const { build } = require('./pipeline');

const args = parseGoogleArgs(process.argv.slice(2));
const t = cliTranslator({ locale: args.locale, env: readEnvironment() });

async function login(client, files) {
  console.log(t('cli.google.signIn'));
  writeSecret(files.user, await signIn({ client, scopes: USER_SCOPES, openUrl }));
  console.log(t('cli.google.signedIn'));
}

// what SeedPage prints of a step: its own CLI text, or the wizard's
const say = (code, params) => {
  const key = t(`cli.google.${code}`) === `cli.google.${code}` ? `wizard.step.${code}` : `cli.google.${code}`;
  console.log(t(key, params), code === 'githubCode' ? `\n\n    ${params.code}\n` : '');
};

async function create(setup, registry, { starter, name, parent, language, also }) {
  const pkg = chooseLanguages(loadStarter(starter), { main: language, others: also ? also.split(',').map((tag) => tag.trim()) : [] });
  const site = await setup.create({ pkg, values: name ? { name } : {}, images: await starterImages(pkg), parentId: parent || null });
  // the wizard and npm start list the site too
  registry.add({ name: site.name, root: site.rootId, starter: pkg.manifest.name, folderUrl: site.url });
}

async function siteName(drive, root) {
  const siteMap = await discoverSite(drive, root);
  return siteMap.settings ? siteSettings(await drive.getSheet(siteMap.settings.fileId)).settings.name : '';
}

async function online(google, files, setupOf, registry, root) {
  const siteDrive = () => createSiteDrive({ ...google, root });
  const known = registry.list().find((s) => s.root === root);
  const name = known?.name || (await siteName(await siteDrive(), root)) || 'site';
  const site = known || { name, root, folderUrl: `https://drive.google.com/drive/folders/${root}` };
  const buildDrive = async (r) => (await build({ store: createDriveStore({ drive: await siteDrive(), rootFolderId: r }) })).files;
  const out = await createOnline({ files, setupOf, buildDrive, githubClient: readGitHubClient(), openUrl })(site, say);
  registry.add({ ...site, github: { owner: out.owner, repo: out.repo }, url: out.url });
  console.log(t('cli.google.online', { url: out.url }));
}

async function main() {
  if (args.invalid) {
    console.error(t('cli.google.usage'));
    process.exit(2);
  }
  const google = settleHome(readGoogleAccess(), (key, params) => console.log(t(key, params)));
  const files = googleFiles(google.home);
  if (args.command === 'status') {
    console.log(t('cli.google.status', { access: google.access, signedIn: readSecret(files.user) ? 'yes' : 'no' }));
    return;
  }
  if (args.command === 'client') {
    saveDesktopClient(args.file, google.clientFile);
    console.log(t('cli.google.clientSaved', { file: google.clientFile }));
    return;
  }
  const client = desktopClient(google.clientFile);
  const setupOf = (report) => createGoogleSetup({ client, files, openUrl, say: report });
  const setup = setupOf(say);
  const registry = createSiteRegistry(files.sites);
  if (args.command === 'login') await login(client, files);
  else if (args.command === 'create') await create(setup, registry, args);
  else await online(google, files, setupOf, registry, args.root);
}

main().catch((err) => {
  console.error(t('cli.google.failed', { error: describeError(err, t) }));
  process.exit(1);
});
