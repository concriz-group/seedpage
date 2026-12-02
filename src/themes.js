'use strict';

/** Reads theme folders from disk. The only module that touches theme files. */

const fs = require('fs');
const path = require('path');
const { ThemeError } = require('./theme-manifest');

const THEMES_DIR = path.join(__dirname, '..', 'themes');

function readTree(root, dir = '') {
  const files = new Map();
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) for (const [k, v] of readTree(root, rel)) files.set(k, v);
    else if (rel !== 'theme.json') files.set(rel, fs.readFileSync(path.join(root, rel)));
  }
  return files;
}

/** loadTheme(name, dir) -> { manifest, files: Map<relativePath, Buffer> } */
function loadTheme(name, dir = THEMES_DIR) {
  const root = path.join(dir, name);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || !fs.existsSync(path.join(root, 'theme.json'))) {
    const installed = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'theme.json'))) : [];
    throw new ThemeError('unknown_theme', { theme: name, installed: installed.sort().join(', ') });
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(root, 'theme.json'), 'utf8'));
  } catch (err) {
    throw new ThemeError('invalid_manifest', { theme: name, detail: err.message });
  }
  return { manifest, files: readTree(root) };
}

const installedIn = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'theme.json'))) : []);

/**
 * loadThemeFrom(name, dirs) -> the theme from SeedPage's own themes or, after
 * them, the first of `dirs` that has it (theme libraries such as a commons).
 * SeedPage's themes come first, so a library cannot replace `base`.
 */
function loadThemeFrom(name, dirs = []) {
  const all = [THEMES_DIR, ...dirs];
  const dir = all.find((d) => /^[a-z0-9][a-z0-9-]*$/.test(name) && fs.existsSync(path.join(d, name, 'theme.json')));
  if (dir) return loadTheme(name, dir);
  const installed = [...new Set(all.flatMap(installedIn))].sort();
  throw new ThemeError('unknown_theme', { theme: name, installed: installed.join(', ') });
}

module.exports = { loadTheme, loadThemeFrom, THEMES_DIR };
