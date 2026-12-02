'use strict';

const { createDriveStore } = require('./drive-store');

/**
 * Multi-site: one processor, several root folders in Drive.
 *
 *   node src/build-all.js [--locale <tag>] sites.json
 *
 * sites.json:
 *   {
 *     "sites": [
 *       { "name": "agrocatanho", "root": "<folderId>", "out": "dist/agrocatanho" },
 *       { "name": "loja", "root": "<folderId>", "out": "dist/loja" }
 *     ]
 *   }
 *
 * Each site keeps its own build-state, so incremental builds still work per
 * site. A failing site does not stop the others; errors are reported at the end.
 */

const path = require('path');
const fs = require('fs/promises');

const { build } = require('./pipeline');
const { writeFiles, writeState, readState } = require('./output-fs');
const { formatReport, summarizeSites } = require('./report');
const { parseAllArgs, cliTranslator, describeError, slowDownNotice } = require('./cli');
const { readEnvironment, readGoogleAccess } = require('./config');
const { parseSites } = require('./sites-config');
const { createSiteDrive } = require('./google-clients');
const { createThemeSources } = require('./theme-sources');
const { execFile } = require('child_process');
const { promisify } = require('util');

async function buildSites(config, { drive, makeDrive, themeLoaderFor = async () => undefined, log = console.log, t = cliTranslator({ env: {} }) } = {}) {
  const results = [];
  // every site's store by its name: a site shows another's items (item_sources) and points to their canonical addresses
  const stores = {};
  for (const site of config.sites || []) {
    try {
      stores[String(site.name).toLowerCase()] = createDriveStore({ drive: drive || (await makeDrive(site)), rootFolderId: site.root });
    } catch {
      // the site fails on its own below, with its error
    }
  }

  for (const site of config.sites || []) {
    const outDir = path.resolve(site.out || `dist/${site.name}`);
    const startedAt = Date.now();

    try {
      const siteDrive = drive || (await makeDrive(site));
      const previousState = site.force ? null : await readState(outDir);

      const { files, report, state } = await build({
        store: createDriveStore({ drive: siteDrive, rootFolderId: site.root }),
        loadTheme: await themeLoaderFor(site),
        previousState,
        images: site.images || {},
        sites: { self: String(site.name).toLowerCase(), stores: Object.fromEntries(Object.entries(stores).filter(([name]) => name !== String(site.name).toLowerCase())) },
      });

      await writeFiles(files, outDir);
      await writeState(state, outDir);

      log(`\n${t('cli.all.siteHeader', { name: site.name })}`);
      log(formatReport(report));
      log(t('cli.files.written', { count: files.length, dir: outDir, ms: Date.now() - startedAt }));

      results.push({
        name: site.name,
        ok: true,
        pages: report.pages.length,
        warnings: report.warnings.length,
      });
    } catch (err) {
      log(`\n${t('cli.all.siteFailed', { name: site.name, error: describeError(err, t) })}`);
      results.push({ name: site.name, ok: false, error: describeError(err, t) });
    }
  }

  return results;
}

async function main({ cliArgs, env, t }) {
  const configPath = cliArgs.sites;
  if (!configPath) {
    console.error(t('cli.all.usage'));
    process.exit(2);
  }

  const config = parseSites(JSON.parse(await fs.readFile(path.resolve(configPath), 'utf8')));
  // theme repositories are cloned next to the sites file, once per address and version
  const themeSources = createThemeSources({ cacheDir: path.join(path.dirname(path.resolve(configPath)), '.seedpage-theme-sources'), exec: promisify(execFile) });
  const onWait = slowDownNotice(t);
  const results = await buildSites(config, {
    t,
    makeDrive: (site) => createSiteDrive({ ...readGoogleAccess(), root: site.root, keyFile: config.credentials || env.credentials, onWait }),
    themeLoaderFor: (site) => themeSources.loaderFor(site.themes),
  });

  console.log(summarizeSites(results, { t }));
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}

if (require.main === module) {
  const env = readEnvironment();
  const cliArgs = parseAllArgs(process.argv.slice(2));
  const t = cliTranslator({ locale: cliArgs.locale, env });
  main({ cliArgs, env, t }).catch((err) => {
    console.error(t('cli.all.failed', { error: describeError(err, t) }));
    process.exit(1);
  });
}

module.exports = { buildSites };
