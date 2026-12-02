'use strict';

/**
 * Reads the core components' Liquid files (`src/components/<name>/*.liquid`),
 * the lowest layer of component templates. The only module that reads them.
 */

const fs = require('fs');
const path = require('path');
const { createTemplates } = require('./component-templates');

const DIR = path.join(__dirname, 'components');

function readCoreSources(dir = DIR) {
  const sources = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    for (const file of fs.readdirSync(path.join(dir, entry.name)).filter((f) => f.endsWith('.liquid')).sort()) {
      sources.push({
        key: `${entry.name}/${file.replace(/\.liquid$/, '')}`,
        source: fs.readFileSync(path.join(dir, entry.name, file), 'utf8'),
        origin: { file: `core/${entry.name}/${file}` },
        core: true,
      });
    }
  }
  return sources;
}

const CORE_SOURCES = Object.freeze(readCoreSources());

/** The core templates alone: what every component renders when a site overrides nothing. */
const CORE_TEMPLATES = createTemplates(CORE_SOURCES);

module.exports = { CORE_SOURCES, CORE_TEMPLATES, readCoreSources };
