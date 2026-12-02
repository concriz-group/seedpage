#!/usr/bin/env node
'use strict';

/**
 * The wizard gallery's pictures: builds the starter sites, opens each language's home page
 * in Chrome without a window and keeps the top of it, small, as
 * starters/<name>/thumbs/<language>.webp. Run again when a starter's look changes.
 *
 *   npm run thumbs [-- --only <starter>]
 *
 * Chrome: CHROME_PATH, or where it is installed on macOS, or google-chrome on the PATH.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const sharp = require('sharp');
const { startStaticHost } = require('../src/static-host');
const { STARTERS_DIR } = require('../src/starter-files');

const BUILT_ORIGIN = 'http://localhost';
// what a laptop shows of the page, kept at the gallery card's 16:10
const WINDOW = { width: 1280, height: 800 };
const THUMB = { width: 480, height: 300 };

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chromePath = () => process.env.CHROME_PATH || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : 'google-chrome');

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : null;
};

// each language's home page of a starter: /<starter>/<language>/ in its sitemap
const homes = (xml, starter) =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((loc) => new RegExp(`^${BUILT_ORIGIN}/${starter}/[a-z0-9-]+/$`).test(loc));

// asynchronous: the static host answers Chrome from this same process
function screenshot(url, file) {
  return promisify(execFile)(chromePath(), ['--headless=new', '--hide-scrollbars', '--disable-gpu', `--window-size=${WINDOW.width},${WINDOW.height}`,
    '--virtual-time-budget=8000', `--screenshot=${file}`, url]);
}

async function main() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-thumbs-'));
  execFileSync(process.execPath, [path.join(__dirname, '..', 'src', 'build-starters.js'), '--out', out], { stdio: 'ignore' });
  const host = await startStaticHost(out);
  const only = arg('--only');
  try {
    for (const starter of fs.readdirSync(out).filter((n) => fs.existsSync(path.join(out, n, 'sitemap.xml')) && (!only || n === only))) {
      for (const loc of homes(fs.readFileSync(path.join(out, starter, 'sitemap.xml'), 'utf8'), starter)) {
        const language = loc.split('/').slice(-2)[0];
        const shot = path.join(out, `${starter}-${language}.png`);
        await screenshot(loc.replace(BUILT_ORIGIN, host.origin), shot);
        const dir = path.join(STARTERS_DIR, starter, 'thumbs');
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `${language}.webp`);
        await sharp(shot).resize(THUMB.width, THUMB.height, { fit: 'cover', position: 'top' }).webp({ quality: 72 }).toFile(file);
        console.log(`${path.relative(process.cwd(), file)}  ${fs.statSync(file).size} bytes`);
      }
    }
  } finally {
    await host.close();
    fs.rmSync(out, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err.stack || err.message);
  process.exit(1);
});
