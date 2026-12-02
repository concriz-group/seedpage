'use strict';

const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, '..', 'locales');

function loadCatalogs(dir = LOCALES_DIR) {
  const catalogs = {};
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    catalogs[path.basename(file, '.json')] = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  }
  return catalogs;
}

const CATALOGS = Object.freeze(loadCatalogs());

/** shippedLanguages(catalogs) -> the tags SeedPage is translated into, English first */
const shippedLanguages = (catalogs = CATALOGS) => Object.keys(catalogs).sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b)));

module.exports = { LOCALES_DIR, loadCatalogs, CATALOGS, shippedLanguages };
