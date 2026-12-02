'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { ownDomainOf, dnsRecords, GITHUB_PAGES_ADDRESSES } = require('./own-domain');

test('ownDomainOf: the host of an address at a root that is not the host\'s own', () => {
  assert.strictEqual(ownDomainOf('https://seedpage.uk'), 'seedpage.uk');
  assert.strictEqual(ownDomainOf('https://SeedPage.uk/'), 'seedpage.uk');
  assert.strictEqual(ownDomainOf('seedpage.uk'), 'seedpage.uk');
  assert.strictEqual(ownDomainOf('https://www.example.com/'), 'www.example.com');
  for (const own of ['', null, undefined, 'https://ana.github.io/bistro', 'https://bistro.pages.dev', 'https://ana.github.io', 'not a host']) assert.strictEqual(ownDomainOf(own), null, String(own));
  assert.throws(() => ownDomainOf('https://example.com/site'), { code: 'own_domain_path' });
});

test('dnsRecords: an apex points at GitHub\'s addresses and www at the account; a subdomain at the account', () => {
  assert.strictEqual(GITHUB_PAGES_ADDRESSES.length, 4);
  assert.deepStrictEqual(dnsRecords('seedpage.uk', 'Concriz-Group'), [
    ...GITHUB_PAGES_ADDRESSES.map((value) => ({ type: 'A', name: 'seedpage.uk', value })),
    { type: 'CNAME', name: 'www', value: 'concriz-group.github.io' },
  ]);
  assert.deepStrictEqual(dnsRecords('blog.example.com', 'ana'), [{ type: 'CNAME', name: 'blog.example.com', value: 'ana.github.io' }]);
  assert.deepStrictEqual(dnsRecords('www.example.co.uk', 'ana'), [{ type: 'CNAME', name: 'www.example.co.uk', value: 'ana.github.io' }]);
});
