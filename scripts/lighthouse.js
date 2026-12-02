#!/usr/bin/env node
'use strict';

/**
 * The Lighthouse check: builds the starter sites, serves them as a static
 * host would and measures each language's home page and one inner page.
 * Fails when any page scores under 100 in any category.
 *
 *   npm run lighthouse [-- --out <dir>] [-- --only <starter>]
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { startStaticHost } = require('../src/static-host');
const { pagesToMeasure } = require('../src/lighthouse-pages');
const { readResult, formatResults, settled } = require('../src/lighthouse-results');

const LIGHTHOUSE = 'lighthouse@12.8.2';
const BUILT_ORIGIN = 'http://localhost';
// a content delivery network's round trip; see static-host
const LATENCY_MS = 40;

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};

// asynchronous: the static host answers Chrome from this same process
async function measure(url) {
  const { stdout } = await promisify(execFile)('npx', ['-y', LIGHTHOUSE, url, '--quiet', '--output=json', '--output-path=stdout',
    '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox'], { maxBuffer: 64 * 1024 * 1024 });
  return readResult(JSON.parse(stdout));
}

async function main() {
  const out = path.resolve(arg('--out') || fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-lighthouse-')));
  execFileSync(process.execPath, [path.join(__dirname, '..', 'src', 'build-starters.js'), '--out', out], { stdio: 'ignore' });
  const host = await startStaticHost(out, { latency: LATENCY_MS });
  const only = arg('--only');
  const sites = fs.readdirSync(out).filter((name) => fs.existsSync(path.join(out, name, 'sitemap.xml')) && (!only || name === only));
  const results = [];
  try {
    for (const site of sites) {
      const xml = fs.readFileSync(path.join(out, site, 'sitemap.xml'), 'utf8');
      for (const url of pagesToMeasure(xml, { from: BUILT_ORIGIN, to: host.origin })) {
        const runs = [];
        let result = null;
        while (!result) {
          runs.push(await measure(url));
          result = settled(runs);
        }
        console.log(formatResults([result]).split('\n\n')[0]);
        results.push(result);
      }
    }
  } finally {
    await host.close();
  }
  console.log(`\n${formatResults(results).split('\n\n').pop()}`);
  if (results.some((r) => !r.passed)) process.exit(1);
}

main().catch((err) => {
  console.error(err.stack || err.message);
  process.exit(1);
});
