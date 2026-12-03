#!/usr/bin/env node
'use strict';

/**
 * The documentation's annotated screenshots: opens SeedPage's author interface on a starter
 * site in memory (src/author-demo.js), or SeedPage itself on sample sites for the screens of
 * the list of sites (`app: hub`), goes to each screen of scripts/docs-screens.json,
 * draws a numbered badge on each part the screen's page explains, and saves
 * <out>/<id>.png (twice the pixels) with <out>/<id>.json (the marks in order). Run again
 * when the interface changes.
 *
 *   npm run docs:shots -- --out <dir> [--only <id>] [--starter business]
 *
 * Chrome: CHROME_PATH, or where it is installed on macOS, or google-chrome on the PATH.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');
const { checkScreens, placeMarks, shotRecord } = require('../src/docs-shots');
const { loadStarter } = require('../src/starter-files');
const { starterFolder, writeFolder } = require('../src/files-site');

// the sites the list of sites shows: starters kept in a folder
const HUB_SITES = [['restaurant', 'Bistro Verde'], ['blog', 'Field Notes']];

const VIEWPORT = { width: 1280, height: 800 };
const BADGE = 26;
const PORT = 8797;
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chromePath = () => process.env.CHROME_PATH || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : 'google-chrome');

const arg = (name, fallback = null) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
};

// the demo prints its entry address once it listens
function startDemo(starter) {
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'author-demo.js'), '--port', String(PORT), '--starter', starter], { stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((resolve, reject) => {
    let out = '';
    child.stdout.on('data', (d) => {
      out += d;
      const entry = out.match(/^http\S+$/m);
      if (entry) resolve({ entry: entry[0], stop: () => child.kill() });
    });
    child.on('exit', (code) => reject(new Error(`the demo stopped (${code})`)));
  });
}

// SeedPage itself (npm start) on a SeedPage home of its own with HUB_SITES; it prints its address with the key
async function startHub() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-docs-hub-'));
  const sites = [];
  for (const [starter, name] of HUB_SITES) {
    const folder = path.join(home, 'sites', starter);
    const pkg = loadStarter(starter);
    await writeFolder(folder, starterFolder(pkg, { images: pkg.photos }));
    sites.push({ name, root: folder, folder, starter });
  }
  fs.writeFileSync(path.join(home, 'sites.json'), JSON.stringify({ sites }));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'start.js'), '--no-open', '--locale', 'en'], { env: { ...process.env, SEEDPAGE_HOME: home }, stdio: ['ignore', 'pipe', 'inherit'] });
  return new Promise((resolve, reject) => {
    let out = '';
    child.stdout.on('data', (d) => {
      out += d;
      const entry = out.match(/https?:\/\/\S+key=\S+/);
      if (entry) resolve({ entry: entry[0], stop: () => stopHub(child, home) });
    });
    child.on('exit', (code) => reject(new Error(`SeedPage stopped (${code})`)));
  });
}

// SeedPage writes into its home until it has stopped, so the home goes only after that
async function stopHub(child, home) {
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill();
  await exited;
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 });
}

async function previewBuilt(page, origin) {
  for (let i = 0; i < 120; i += 1) {
    if ((await page.request.get(`${origin}/styles.css`)).ok()) return;
    await page.waitForTimeout(500);
  }
  throw new Error('the demo built no preview');
}

const STARTS = { console: (starter) => startDemo(starter), hub: () => startHub() };

async function act(page, action) {
  if (action.click) await page.click(action.click);
  if (action.hover) await page.hover(action.hover);
  if (action.press) await page.keyboard.press(action.press);
  if (action.fill) await page.fill(action.fill, action.value);
  if (action.wait) await page.waitForSelector(action.wait, { state: 'visible' });
  // gone: until it is hidden (a preview loading); scroll: that part at the top of the window
  if (action.gone) await page.waitForSelector(action.gone, { state: 'hidden', timeout: 120000 });
  if (action.scroll) await page.locator(action.scroll).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
}

async function boxOf(page, selector) {
  const el = page.locator(selector).first();
  if (!(await el.count()) || !(await el.isVisible())) return null;
  return el.boundingBox();
}

// badges in the page itself, so they are drawn at the screenshot's resolution
function drawBadges({ placed, size }) {
  const layer = document.createElement('div');
  layer.id = 'docs-shot-marks';
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  for (const { number, x, y } of placed) {
    const b = document.createElement('span');
    b.textContent = number;
    b.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;border-radius:50%;background:#d6336c;color:#fff;font:700 14px/${size}px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff,0 1px 4px rgba(0,0,0,.4)`;
    layer.append(b);
  }
  // an open modal dialog sits above the page, so its marks go inside it: the last opened, on top
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(layer);
}

async function shoot(page, origin, screen, out) {
  // a screen may need a taller window to show all its parts
  const viewport = { ...VIEWPORT, height: screen.height || VIEWPORT.height };
  await page.setViewportSize(viewport);
  // a fresh page each time: the console changes views without loading
  await page.goto('about:blank');
  // the service's answers a screen gives itself, such as a GitHub site's sync on a folder demo
  await page.unrouteAll();
  // a call that streams (publishing) gets its events, one JSON per line; other calls to that path the answer
  const paths = new Set([...Object.keys(screen.answers || {}), ...Object.keys(screen.streams || {})]);
  for (const at of paths) {
    await page.route(`${origin}${at}`, (route) => {
      const events = screen.streams?.[at];
      if (events && route.request().method() === 'POST') return route.fulfill({ contentType: 'application/x-ndjson', body: events.map((e) => JSON.stringify(e)).join('\n') });
      return at in (screen.answers || {}) ? route.fulfill({ json: screen.answers[at] }) : route.fallback();
    });
  }
  await page.goto(origin + screen.path);
  await page.waitForLoadState('networkidle');
  for (const action of screen.actions || []) await act(page, action);
  await page.waitForTimeout(400);
  const boxes = [];
  for (const mark of screen.marks) boxes.push(await boxOf(page, mark.selector));
  const placed = placeMarks(boxes, viewport, BADGE);
  await page.evaluate(drawBadges, { placed, size: BADGE });
  await page.screenshot({ path: path.join(out, `${screen.id}.png`) });
  const record = shotRecord(screen, placed);
  fs.writeFileSync(path.join(out, `${screen.id}.json`), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

async function main() {
  const out = arg('--out');
  if (!out) throw new Error('npm run docs:shots -- --out <dir> [--only <id>] [--starter business]');
  const screens = JSON.parse(fs.readFileSync(path.join(__dirname, 'docs-screens.json'), 'utf8'));
  const errors = checkScreens(screens);
  if (errors.length) throw new Error(errors.join('\n'));
  fs.mkdirSync(out, { recursive: true });
  const wanted = screens.filter((s) => !arg('--only') || s.id === arg('--only'));
  const browser = await chromium.launch({ executablePath: chromePath() });
  try {
    // one run of the app per starter its screens open
    const runOf = (s) => `${s.app || 'console'} ${s.starter || arg('--starter', 'business')}`;
    for (const run of [...new Set(wanted.map(runOf))]) {
      const [app, starter] = run.split(' ');
      const running = await STARTS[app](starter);
      try {
        const page = await (await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, locale: 'en' })).newPage();
        await page.goto(running.entry);
        const origin = new URL(page.url()).origin;
        // the editor's canvas takes the theme from the first preview, built just after start
        if (app === 'console') await previewBuilt(page, origin);
        for (const screen of wanted.filter((s) => runOf(s) === run)) {
          const record = await shoot(page, origin, screen, out);
          const hidden = record.marks.filter((m) => !m.shown).map((m) => m.name);
          console.log(`${screen.id}${hidden.length ? `  not on screen: ${hidden.join(', ')}` : ''}`);
        }
      } finally {
        await running.stop();
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
