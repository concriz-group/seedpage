#!/usr/bin/env node
'use strict';

/**
 * Checks the links of a built site (src/link-check.js): every link to a page of the site
 * reaches a file, every #part names an element. Says what is wrong and fails when anything is.
 *
 *   npm run check-links -- <built folder> [--origin https://example.com]
 */

const fs = require('fs');
const path = require('path');
const { checkLinks } = require('./link-check');

/** readSite(dir) -> { relative path: text for HTML files, '' for the others } */
function readSite(dir) {
  const files = {};
  for (const rel of fs.readdirSync(dir, { recursive: true })) {
    const abs = path.join(dir, rel);
    if (!fs.statSync(abs).isFile()) continue;
    const key = rel.split(path.sep).join('/');
    files[key] = key.endsWith('.html') ? fs.readFileSync(abs, 'utf8') : '';
  }
  return files;
}

function main(argv = process.argv.slice(2), log = console.log) {
  const dir = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--origin');
  if (!dir) throw new Error('npm run check-links -- <built folder> [--origin https://example.com]');
  const origin = argv.includes('--origin') ? argv[argv.indexOf('--origin') + 1] : null;
  const files = readSite(dir);
  const problems = checkLinks(files, { origin });
  for (const p of problems) log(`${p.page}  ${p.problem === 'anchor' ? 'no such part' : 'no such page'}: ${p.href}`);
  const pages = Object.keys(files).filter((f) => f.endsWith('.html')).length;
  log(problems.length ? `${problems.length} broken links in ${pages} pages` : `${pages} pages, no broken links`);
  return problems.length;
}

if (require.main === module) {
  try {
    process.exitCode = main() ? 1 : 0;
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}

module.exports = { main, readSite };
