'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { checkLinks, linksOf } = require('./link-check');
const { main, readSite } = require('./check-links');

const page = (links, ids = []) => `<main>${ids.map((id) => `<h2 id="${id}">x</h2>`).join('')}${links.map((h) => `<a class="x" href="${h}">l</a>`).join('')}</main>`;

test('linksOf: every link, entities decoded', () => {
  assert.deepStrictEqual(linksOf('<a href="/a/?x=1&amp;y=2">a</a><a class="b" href="#c">c</a><link href="/s.css">'), ['/a/?x=1&y=2', '#c']);
});

test('checkLinks: pages, files, folders and parts of pages that exist pass; the others are named', () => {
  const files = {
    'index.html': page(['/en/', '/en/docs/#start', '#top', 'docs/', '/logo.svg', 'https://seedpage.uk/en/docs/', 'https://other.example/x', 'mailto:a@b.c', '/en/gone/', '/en/docs/#nowhere', 'https://seedpage.uk/old/', 'http://[bad'], ['top']),
    'en/index.html': page(['../index.html', 'docs', 'docs/caf%C3%A9.html']),
    'en/docs/index.html': page([], ['start']),
    'en/docs/café.html': '',
    'docs/index.html': '',
    'logo.svg': '',
  };
  assert.deepStrictEqual(checkLinks(files, { origin: 'https://seedpage.uk' }), [
    { page: '/', href: '/en/gone/', problem: 'missing' },
    { page: '/', href: '/en/docs/#nowhere', problem: 'anchor' },
    { page: '/', href: 'https://seedpage.uk/old/', problem: 'missing' },
    { page: '/', href: 'http://[bad', problem: 'missing' },
  ]);
  assert.deepStrictEqual(checkLinks({ 'a.html': page(['https://seedpage.uk/x/']) }), [], 'without an origin, absolute links are other sites');
});

test('check-links: reads the folder, prints each broken link and how many, needs a folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'links-'));
  fs.mkdirSync(path.join(dir, 'en'));
  fs.writeFileSync(path.join(dir, 'index.html'), page(['/en/', '/nope/']));
  fs.writeFileSync(path.join(dir, 'en', 'index.html'), page(['/']));
  fs.writeFileSync(path.join(dir, 'logo.png'), 'binary');
  assert.deepStrictEqual(Object.keys(readSite(dir)).sort(), ['en/index.html', 'index.html', 'logo.png']);
  const lines = [];
  assert.strictEqual(main([dir, '--origin', 'https://x.test'], (l) => lines.push(l)), 1);
  assert.deepStrictEqual(lines, ['/  no such page: /nope/', '1 broken links in 2 pages']);
  fs.writeFileSync(path.join(dir, 'index.html'), page(['/en/']));
  lines.length = 0;
  assert.strictEqual(main([dir], (l) => lines.push(l)), 0);
  assert.deepStrictEqual(lines, ['2 pages, no broken links']);
  assert.throws(() => main([]), /built folder/);
});
