'use strict';

const { createDriveStore } = require('../src/drive-store');

/** Shared pieces of the build tests: the demo site with parts replaced, built without images. */

const fake = require('./site-fake');
const b = require('./docs-builder');
const { build } = require('../src/pipeline');

const pageHtml = (out, path) => out.files.find((f) => f.path === path)?.content;

/** The demo's site settings with rows added (or replaced by key). */
function withSettings(rows, extraTabs = {}) {
  const base = fake.sheets[fake.ID.SETTINGS];
  const keys = new Set(rows.map(([k]) => k));
  return { [fake.ID.SETTINGS]: { ...base, site: [...base.site.filter(([k]) => !keys.has(k)), ...rows], ...extraTabs } };
}

const themeLoader = (themes) => (name) => {
  const { ThemeError } = require('../src/theme-manifest');
  if (!themes[name]) throw new ThemeError('unknown_theme', { theme: name, installed: Object.keys(themes).join(', ') });
  return { manifest: themes[name].manifest, files: new Map(Object.entries(themes[name].files || {}).map(([k, v]) => [k, Buffer.from(v)])) };
};

const DEMO_THEMES = {
  base: { manifest: { name: 'base' } },
  demo: {
    manifest: { name: 'demo', extends: 'base', tokens: { 'color-fg': '#202020' }, variants: { fragment: ['sticky'] }, styles: [{ id: 'base', src: 'css/base.css' }] },
    files: { 'css/base.css': 'body { color: var(--color-fg); }' },
  },
};

/** buildDemo({ docs, sheets, files, bytes, changes, ...buildOptions }) -> build output */
function buildDemo({ docs, sheets, files, bytes, changes, ...options } = {}) {
  return build({
    store: createDriveStore({ drive: fake.makeDrive({ docs: docs && { ...fake.docs, ...docs }, sheets: sheets && { ...fake.sheets, ...sheets }, files, bytes, changes }), rootFolderId: fake.ID.ROOT }),
    images: { enabled: false },
    ...options,
  });
}

module.exports = { fake, b, build, buildDemo, pageHtml, withSettings, themeLoader, DEMO_THEMES };
