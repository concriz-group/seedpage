'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { starterRepoName, demoAddress, seededIds, starterRepoReadme, starterRepoFiles } = require('./starter-repos');
const { loadStarter } = require('./starter-files');

test('starterRepoName and demoAddress: one naming for every starter', () => {
  assert.strictEqual(starterRepoName('restaurant'), 'seedpage-starter-restaurant');
  assert.strictEqual(demoAddress('Concriz-Group', 'shop'), 'https://concriz-group.github.io/seedpage-starter-shop');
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
  const readme = starterRepoReadme(pkg, { owner: 'concriz-group' });
  assert.match(readme, /^# Bistro Verde: a SeedPage starter\n/);
  assert.match(readme, /https:\/\/concriz-group\.github\.io\/seedpage-starter-restaurant\//);
  assert.match(readme, /https:\/\/github\.com\/concriz-group\/seedpage/);
  assert.match(readme, /Photo by @nadiavalko on Unsplash/);
  assert.match(readme, /`docs\/`/);
});

test('starterRepoFiles: the site folder at its demo address, stable from one build to the next, and the README', () => {
  const pkg = loadStarter('blog');
  const images = { 'cover.jpg': Buffer.from([1]) };
  const files = starterRepoFiles(pkg, { owner: 'concriz-group', images });
  assert.ok(files['README.md'].startsWith('# Field Notes'));
  assert.deepStrictEqual(files['content/assets/cover.jpg'], Buffer.from([1]));
  const site = JSON.parse(files['conf/site.json']);
  assert.deepStrictEqual(site.site.find((r) => r[0] === 'domain'), ['domain', 'https://concriz-group.github.io/seedpage-starter-blog']);
  const again = starterRepoFiles(pkg, { owner: 'concriz-group', images });
  assert.deepStrictEqual(Object.keys(again), Object.keys(files));
  for (const key of Object.keys(files)) assert.deepStrictEqual(again[key], files[key], key);
});
