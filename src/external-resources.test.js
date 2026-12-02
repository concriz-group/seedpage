'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { resourcesOf, resourcesFor, resourceTags, resourceHosts } = require('./external-resources');

const ROWS = [
  ['address', 'where'],
  ['https://cdn.addsearch.com/v5/addsearch-ui.min.js', '**'],
  ['https://cdn.addsearch.com/v5/addsearch-ui.min.css', '**'],
  ['https://maps.example.com/maps.js', '/contact/**, template:store'],
  ['https://x.example/blog.js?v=2', '/blog/*'],
];

test('resourcesOf: addresses with their kind, host and contexts', () => {
  const { resources, warnings } = resourcesOf(ROWS);
  assert.deepStrictEqual(warnings, []);
  assert.deepStrictEqual(resources.map((r) => [r.kind, r.host, r.where]), [
    ['script', 'https://cdn.addsearch.com', ['**']],
    ['style', 'https://cdn.addsearch.com', ['**']],
    ['script', 'https://maps.example.com', ['/contact/**', 'template:store']],
    ['script', 'https://x.example', ['/blog/*']],
  ]);
});

test('resourcesOf: insecure or unknown addresses, bad patterns and an empty where warn', () => {
  const rows = [['address', 'where'], ['http://a.example/a.js', '**'], ['https://a.example/page', '**'], ['nope', '**'], ['https://b.example/b.js', 'blog/**, /a/**/b'], ['https://c.example/c.css', '']];
  const { resources, warnings } = resourcesOf(rows);
  assert.deepStrictEqual(resources.map((r) => [r.address, r.where]), [['https://b.example/b.js', []], ['https://c.example/c.css', []]]);
  assert.deepStrictEqual(warnings, [
    { code: 'invalid_resource', address: 'http://a.example/a.js' },
    { code: 'invalid_resource', address: 'https://a.example/page' },
    { code: 'invalid_resource', address: 'nope' },
    { code: 'invalid_resource_where', address: 'https://b.example/b.js', value: 'blog/**' },
    { code: 'invalid_resource_where', address: 'https://b.example/b.js', value: '/a/**/b' },
    { code: 'resource_loads_nowhere', address: 'https://b.example/b.js' },
    { code: 'resource_loads_nowhere', address: 'https://c.example/c.css' },
  ]);
  assert.deepStrictEqual(resourcesOf(), { resources: [], warnings: [] });
});

test('resourcesFor: glob patterns on the page address or its address in its language, and templates', () => {
  const { resources } = resourcesOf(ROWS);
  const at = (paths, template = 'page') => resourcesFor(resources, { paths, template }).map((r) => r.address.split('/').pop());
  assert.deepStrictEqual(at(['/']), ['addsearch-ui.min.js', 'addsearch-ui.min.css']);
  assert.deepStrictEqual(at(['/en/contact/form/', '/contact/form/']), ['addsearch-ui.min.js', 'addsearch-ui.min.css', 'maps.js']);
  assert.deepStrictEqual(at(['/x/'], 'store'), ['addsearch-ui.min.js', 'addsearch-ui.min.css', 'maps.js']);
  assert.deepStrictEqual(at(['/blog/post/']), ['addsearch-ui.min.js', 'addsearch-ui.min.css', 'blog.js?v=2']);
  assert.deepStrictEqual(at(['/blog/post/deep/']), ['addsearch-ui.min.js', 'addsearch-ui.min.css']);
  assert.deepStrictEqual(at(['/contact/']), ['addsearch-ui.min.js', 'addsearch-ui.min.css', 'maps.js']);
  const exact = resourcesOf([['address', 'where'], ['https://e.example/e.js', '/about/']]).resources;
  assert.strictEqual(resourcesFor(exact, { paths: ['/about/'] }).length, 1);
  assert.strictEqual(resourcesFor(exact, { paths: ['/about/x/'] }).length, 0);
});

test('resourceTags and resourceHosts', () => {
  const { resources } = resourcesOf(ROWS);
  const tags = resourceTags(resources.slice(0, 2));
  assert.strictEqual(tags.head, '<link rel="stylesheet" href="https://cdn.addsearch.com/v5/addsearch-ui.min.css">');
  assert.strictEqual(tags.bodyEnd, '<script src="https://cdn.addsearch.com/v5/addsearch-ui.min.js" defer></script>');
  assert.deepStrictEqual(resourceHosts(resources), { scripts: ['https://cdn.addsearch.com', 'https://maps.example.com', 'https://x.example'], styles: ['https://cdn.addsearch.com'] });
});
