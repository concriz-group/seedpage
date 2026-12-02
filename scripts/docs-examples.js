#!/usr/bin/env node
'use strict';

/**
 * The pictures of the component pages of the documentation: serves a built component library
 * (npm run library), opens each component's page in Chrome and keeps its first example, as
 * <site>/content/assets/docs/components/<name>.png. npm run docs then shows it on the page.
 * Run again when a component's look changes.
 *
 *   npm run docs:examples -- --library <built library> --out <site folder> [--only <name>]
 *
 * Chrome: CHROME_PATH, or where it is installed on macOS, or google-chrome on the PATH.
 */

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { startStaticHost } = require('../src/static-host');

// 800 CSS pixels at twice the density: the build makes 400, 800 and 1600 wide copies of it
const VIEWPORT = { width: 800, height: 900 };
const EXAMPLE = 'main .row > div:nth-child(2) > :first-child';
// an example taller than this (a whole menu of the library) is not a picture worth its place
const TALLEST = 1000;
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chromePath = () => process.env.CHROME_PATH || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : 'google-chrome');

const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);

async function main() {
  const library = arg('--library');
  const site = arg('--out');
  if (!library || !site) throw new Error('npm run docs:examples -- --library <built library> --out <site folder> [--only <name>]');
  const names = fs.readdirSync(path.join(library, 'components')).filter((n) => fs.existsSync(path.join(library, 'components', n, 'index.html')) && (!arg('--only') || n === arg('--only')));
  const out = path.join(site, 'content', 'assets', 'docs', 'components');
  fs.mkdirSync(out, { recursive: true });
  const host = await startStaticHost(library);
  const browser = await chromium.launch({ executablePath: chromePath() });
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  let kept = 0;
  try {
    for (const name of names) {
      await page.goto(`${host.origin}/components/${name}/`, { waitUntil: 'networkidle' });
      const example = page.locator(EXAMPLE).first();
      const box = (await example.count()) ? await example.boundingBox() : null;
      if (!box || box.height < 4 || box.height > TALLEST) {
        fs.rmSync(path.join(out, `${name}.png`), { force: true });
        console.log(`${name}: nothing to show`);
        continue;
      }
      await example.screenshot({ path: path.join(out, `${name}.png`), animations: 'disabled' });
      kept += 1;
    }
  } finally {
    await browser.close();
    await host.close();
  }
  console.log(`${kept} pictures in ${out}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
