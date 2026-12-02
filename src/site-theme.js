'use strict';

/** The theme a site selects, resolved and published once per build. */

const { slugify } = require('./doc-content');
const { resolveTheme } = require('./theme-manifest');
const { publishTheme, publishFiles } = require('./theme-output');
const { selectEntries, headTags, bodyEndTags, scriptTag } = require('./theme-assets');
const { bundleStyles } = require('./style-bundle');

const DEFAULT_THEME = 'base';

/** prepareTheme({ name, loadTheme }) -> { theme, published, externals } */
function prepareTheme({ name = DEFAULT_THEME, loadTheme }) {
  const theme = resolveTheme(slugify(name) || DEFAULT_THEME, loadTheme);
  const published = publishTheme(theme);
  return { theme, published, externals: { [`theme:${theme.name}`]: { md5: published.fingerprint } } };
}

/** SeedPage component scripts (one per block that needs one), published like theme files. */
function publishClientScripts(scripts) {
  return publishFiles('/assets/core', Object.entries(scripts).map(([key, bytes]) => ({ key, rel: `${key}.js`, bytes })));
}

const BUNDLE_ID = 'page-bundle';

/** The page's theme stylesheets as one: the selection and published entries that link it, and its file. */
function withBundle(selection, siteTheme) {
  const { byEntry, files } = siteTheme.published;
  if (selection.styles.length < 2) return { selection, byEntry, files: [] };
  const contentOf = (filePath) => files.find((f) => f.path === filePath).content;
  const bundle = bundleStyles(selection.styles.map((s) => ({ path: byEntry[`styles:${s.id}`].path, content: contentOf(byEntry[`styles:${s.id}`].path), media: s.media })));
  return {
    selection: { ...selection, styles: [{ id: BUNDLE_ID, media: 'all', preload: false }] },
    byEntry: { ...byEntry, [`styles:${BUNDLE_ID}`]: { path: bundle.path, integrity: bundle.integrity } },
    files: [{ path: bundle.path, content: bundle.content, binary: true }],
  };
}

/** pageAssets(siteTheme, clientFiles, { template, blocks: Set }) -> { head, bodyEnd, files, warnings } */
function pageAssets(siteTheme, clientFiles, { template, blocks }) {
  const selected = selectEntries(siteTheme.theme, { template, blocks: [...blocks], optional: { styles: [], scripts: [] } });
  const { selection, byEntry, files } = withBundle(selected, siteTheme);
  const clients = [...blocks].filter((b) => clientFiles.byEntry[b]).map((b) => scriptTag({ load: 'module' }, clientFiles.byEntry[b]));
  return {
    head: headTags(selection, byEntry),
    bodyEnd: [bodyEndTags(selection, byEntry), ...clients].filter(Boolean).join('\n'),
    files,
    warnings: selection.warnings,
  };
}

module.exports = { prepareTheme, pageAssets, publishClientScripts, DEFAULT_THEME };
