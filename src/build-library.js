#!/usr/bin/env node
'use strict';

const { createDriveStore } = require('./drive-store');

/**
 * Builds the component library with a theme:
 *
 *   node src/build-library.js [--theme base] [--out dist/library] [--locale <tag>] [--address <url>] [--sitemap <file>]
 */

const fs = require('fs');
const path = require('path');
const { build } = require('./pipeline');
const { createFakeDrive } = require('./drive-client');
const { writeFiles } = require('./output-fs');
const { librarySite } = require('./library');
const { siteCatalog } = require('./catalog');
const { siteComponents } = require('./component-specs');
const { resolveTheme } = require('./theme-manifest');
const { loadTheme } = require('./themes');
const { placeholderImage } = require('./placeholder-image');
const { formatReport } = require('./report');
const { mergeSitemaps } = require('./site-files');
const { parseLibraryArgs, cliTranslator, describeError } = require('./cli');
const { readEnvironment } = require('./config');

const args = parseLibraryArgs(process.argv.slice(2));
const t = cliTranslator({ locale: args.locale, env: readEnvironment() });

async function main() {
  if (args.invalid) {
    console.error(t('cli.library.usage'));
    process.exit(2);
  }
  const theme = resolveTheme(args.theme, loadTheme);
  const site = librarySite({ entries: siteCatalog({ components: siteComponents(theme.components).components }), t, theme: args.theme, language: t.locale, ...(args.address ? { domain: args.address } : {}) });
  const { files, report } = await build({ store: createDriveStore({ drive: createFakeDrive(site), rootFolderId: site.rootId }), images: { fetchBytes: placeholderImage } });
  const out = path.resolve(args.out);
  const written = await writeFiles(files, out);
  // served under another site: its pages listed in that site's sitemap too
  if (args.sitemap) {
    const own = files.find((f) => f.path === '/sitemap.xml');
    if (own) fs.writeFileSync(args.sitemap, mergeSitemaps(fs.readFileSync(args.sitemap, 'utf8'), own.content));
  }
  console.log(formatReport(report));
  console.log(t('cli.library.written', { count: written, dir: out }));
}

main().catch((err) => {
  console.error(t('cli.library.failed', { error: describeError(err, t) }));
  process.exit(1);
});
