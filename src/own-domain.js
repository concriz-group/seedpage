'use strict';

/**
 * A site's own domain on GitHub Pages: which address is one (not the host's own address)
 * and the DNS records that point it at GitHub.
 */

// GitHub Pages' addresses for an apex domain (docs.github.com, "Managing a custom domain")
const GITHUB_PAGES_ADDRESSES = ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'];
const HOSTS_OWN = /(^|\.)(github\.io|pages\.dev)$/;
// a country's second level under which names are registered (example.co.uk, example.com.br)
const SECOND_LEVEL = /^(co|com|org|net|gov|edu|ac)\.[a-z]{2}$/;

const refusal = (code) => Object.assign(new Error(code), { code });

/** ownDomainOf(address) -> its host when it is an own domain, else null; an address with a path is refused (own_domain_path) */
function ownDomainOf(address) {
  const text = String(address || '').trim();
  if (!text) return null;
  let url;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (HOSTS_OWN.test(host)) return null;
  if (url.pathname.replace(/\/+$/, '')) throw refusal('own_domain_path');
  return host;
}

const isApex = (host) => {
  const labels = host.split('.');
  return labels.length === 2 || (labels.length === 3 && SECOND_LEVEL.test(labels.slice(1).join('.')));
};

/** dnsRecords(host, owner) -> [{ type, name, value }] to create at the domain's DNS provider */
function dnsRecords(host, owner) {
  const account = `${owner.toLowerCase()}.github.io`;
  if (!isApex(host)) return [{ type: 'CNAME', name: host, value: account }];
  return [...GITHUB_PAGES_ADDRESSES.map((value) => ({ type: 'A', name: host, value })), { type: 'CNAME', name: 'www', value: account }];
}

module.exports = { ownDomainOf, dnsRecords, GITHUB_PAGES_ADDRESSES };
