'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { domainOf, linkRules, addRelations } = require('./link-rules');

test('domainOf: a domain from a loose entry, or null', () => {
  assert.deepStrictEqual(
    ['Partner.org', 'https://www.partner.org/about', 'shop.example.', 'sub.shop.example', 'not a domain', 'localhost', '', 'http://'].map(domainOf),
    ['partner.org', 'partner.org', 'shop.example', 'sub.shop.example', null, null, null, null],
  );
});

const rules = (nofollow, sponsored = [], domain = 'https://senda.com') => linkRules({ nofollowLinks: nofollow, sponsoredLinks: sponsored, domain });

test('relFor: every outgoing link, a listed domain and its subdomains, both relations together', () => {
  const external = rules({ external: true, domains: [] }, ['pay.example']);
  assert.deepStrictEqual(
    ['https://other.org/', 'https://checkout.pay.example/x', '/en/', 'https://senda.com/en/', 'https://www.senda.com/', 'mailto:a@b.c', 'tel:+1', '#top', '//cdn.other.org/x'].map(external.relFor),
    ['nofollow', 'nofollow sponsored', '', '', '', '', '', '', 'nofollow'],
  );
  const listed = rules({ external: false, domains: ['partner.org'] });
  assert.deepStrictEqual(['https://partner.org/', 'https://shop.partner.org/x', 'https://notpartner.org/', 'https://other.org/'].map(listed.relFor), ['nofollow', 'nofollow', '', '']);
});

test('linkRules: a sponsored domain that is the site itself does nothing and is reported', () => {
  const own = rules({ external: false, domains: [] }, ['senda.com']);
  assert.strictEqual(own.relFor('https://senda.com/x'), '');
  assert.deepStrictEqual(own.warnings, [{ code: 'sponsored_internal_domain', value: 'senda.com' }]);
  assert.strictEqual(rules({ external: false, domains: [] }).active, false);
});

test('addRelations: rel on the matching anchors only, everything else byte for byte', () => {
  const html = '<p><a href="https://other.org/">Out</a> <a class="button" href="/en/">In</a> <abbr title="x">X</abbr> <a href="https://pay.example/?a=1&amp;b=2">Pay</a></p>';
  assert.strictEqual(
    addRelations(html, rules({ external: true, domains: [] }, ['pay.example'])),
    '<p><a href="https://other.org/" rel="nofollow">Out</a> <a class="button" href="/en/">In</a> <abbr title="x">X</abbr> <a href="https://pay.example/?a=1&amp;b=2" rel="nofollow sponsored">Pay</a></p>',
  );
  assert.strictEqual(addRelations(html, rules({ external: false, domains: [] })), html);
});
