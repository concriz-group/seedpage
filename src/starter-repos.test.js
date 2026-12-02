'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { starterRepoName, demoAddress, seededIds, starterRepoReadme, starterRepoFiles, DEMO_DOMAIN } = require('./starter-repos');
const { loadStarter } = require('./starter-files');

test('starterRepoName and demoAddress: one naming for every starter, each demo on a subdomain of the demos', () => {
  assert.strictEqual(starterRepoName('restaurant'), 'seedpage-starter-restaurant');
  assert.strictEqual(demoAddress('shop'), 'https://shop.demo.seedpage.uk');
  assert.strictEqual(demoAddress('shop', 'demos.example.com'), 'https://shop.demos.example.com');
  assert.strictEqual(DEMO_DOMAIN, 'demo.seedpage.uk');
});

test('seededIds: the same ids, in the same order, for the same starter; others for another', () => {
  const a = seededIds('shop');
  const b = seededIds('shop');
  const first = [a(), a(), a()];
  assert.deepStrictEqual([b(), b(), b()], first);
  assert.strictEqual(new Set(first).size, 3);
  assert.match(first[0], /^[0-9a-f]{12}$/);
  assert.notStrictEqual(seededIds('blog')(), first[0]);
});

test('starterRepoReadme: what the starter is, its demo, how to open it, the photo credits', () => {
  const pkg = loadStarter('restaurant');
  const readme = starterRepoReadme(pkg);
  assert.match(readme, /^# Bistro Verde: a SeedPage starter\n/);
  assert.match(readme, /https:\/\/restaurant\.demo\.seedpage\.uk\//);
  assert.match(readme, /https:\/\/github\.com\/concriz-group\/seedpage/);
  assert.match(readme, /Photo by @nadiavalko on Unsplash/);
  assert.match(readme, /`docs\/`/);
});

test('starterRepoFiles: the site folder at its demo address, stable from one build to the next, the README and the demo\'s CNAME', () => {
  const pkg = loadStarter('blog');
  const images = { 'cover.jpg': Buffer.from([1]) };
  const files = starterRepoFiles(pkg, { images });
  assert.ok(files['README.md'].startsWith('# Field Notes'));
  assert.deepStrictEqual(files['content/assets/cover.jpg'], Buffer.from([1]));
  const site = JSON.parse(files['conf/site.json']);
  assert.deepStrictEqual(site.site.find((r) => r[0] === 'domain'), ['domain', 'https://blog.demo.seedpage.uk']);
  assert.strictEqual(files['docs/CNAME'], 'blog.demo.seedpage.uk\n');
  const again = starterRepoFiles(pkg, { images });
  assert.deepStrictEqual(Object.keys(again), Object.keys(files));
  for (const key of Object.keys(files)) assert.deepStrictEqual(again[key], files[key], key);
});

test('the starters workflow writes the repository of every starter, and only of starters', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { listStarters } = require('./starter-files');
  const workflow = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'starters.yml'), 'utf8');
  const listed = workflow.match(/starter: \[([^\]]+)\]/)[1].split(',').map((s) => s.trim());
  assert.deepStrictEqual(listed, [...listStarters()].sort());
});
