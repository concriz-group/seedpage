'use strict';

/**
 * Reads starter site packages from disk (`starters/<name>/`). A package is data
 * only, in the folders of a site (docs/design/core-model.md §3): `starter.json`,
 * `conf/site.json` and `conf/templates/*.json` (Sheet tabs), page and fragment
 * models (`pages/**.json`, `fragments/**.json`), their settings
 * (`page-settings/**.json`, `fragment-settings/**.json`) and collections
 * (`data/**.json`), and the photos it ships (`images/<file>`, named in `starter.json`). The
 * only module reading them.
 */

const fs = require('fs');
const path = require('path');

const STARTERS_DIR = path.join(__dirname, '..', 'starters');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

function filesUnder(root, dir = '') {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((entry) => {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    return entry.isDirectory() ? filesUnder(root, rel) : [rel];
  });
}

/**
 * loadStarter(name, dir) -> { manifest, conf: { site, templates, models: { name: tabs } }, pages: [{ path, model }], items,
 *   fragments, pageSettings: { path: tabs }, fragmentSettings, data: { path: items }, photos: { file: bytes } }
 */
function loadStarter(name, dir = STARTERS_DIR) {
  const root = path.join(dir, name);
  const json = (sub) => filesUnder(path.join(root, sub)).filter((f) => f.endsWith('.json')).map((f) => [f.replace(/\.json$/, ''), readJson(path.join(root, sub, f))]);
  const models = (sub) => json(sub).map(([p, model]) => ({ path: p, model }));
  const site = path.join(root, 'conf', 'site.json');
  return {
    manifest: readJson(path.join(root, 'starter.json')),
    conf: { site: fs.existsSync(site) ? readJson(site) : {}, templates: Object.fromEntries(json('conf/templates')), models: Object.fromEntries(json('conf/models')) },
    pages: models('pages'),
    fragments: models('fragments'),
    // content items of its models (specs/037-content-types), written as pages are
    items: models('items'),
    pageSettings: Object.fromEntries(json('page-settings')),
    fragmentSettings: Object.fromEntries(json('fragment-settings')),
    data: Object.fromEntries(json('data')),
    photos: Object.fromEntries(filesUnder(path.join(root, 'images')).map((f) => [f, fs.readFileSync(path.join(root, 'images', f))])),
  };
}

/** Names of the starters in a folder, sorted. */
const listStarters = (dir = STARTERS_DIR) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'starter.json'))).sort() : [];

// a language tag as a file name (pt-BR -> pt-br): letters, digits and hyphens only
const TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;

/** The gallery's picture of a starter in a language (thumbs/<tag>.webp, made by scripts/starter-thumbs.js), or null. */
function starterThumb(name, tag, dir = STARTERS_DIR) {
  if (!listStarters(dir).includes(name) || !TAG.test(String(tag))) return null;
  const file = path.join(dir, name, 'thumbs', `${String(tag).toLowerCase()}.webp`);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

module.exports = { loadStarter, listStarters, starterThumb, STARTERS_DIR };
