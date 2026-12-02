'use strict';

/**
 * The site's link rules: which outgoing links carry rel="nofollow" or rel="sponsored".
 * Rules are site-wide because a Google Docs link holds only its address.
 */

const LABEL = '[a-z0-9](?:[a-z0-9-]*[a-z0-9])?';
const DOMAIN = new RegExp(`^(?:${LABEL}\\.)+[a-z]{2,}$`);

const bareHost = (host) => host.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');

/** domainOf('https://www.Partner.org/x') -> 'partner.org'; null when the entry is no domain */
function domainOf(entry) {
  const host = String(entry || '').trim().replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0];
  const domain = bareHost(host);
  return DOMAIN.test(domain) ? domain : null;
}

const hostOf = (href) => {
  if (!/^(https?:)?\/\//i.test(href)) return null;
  try {
    return bareHost(new URL(href, 'https://relative.invalid').hostname);
  } catch {
    return null;
  }
};

const covers = (domains, host) => domains.some((d) => host === d || host.endsWith(`.${d}`));

/**
 * linkRules({ nofollowLinks, sponsoredLinks, domain }) -> { relFor(href), active, warnings }
 * Links without a host, or to the site's own host, are internal and never get a relation.
 */
function linkRules({ nofollowLinks = { external: false, domains: [] }, sponsoredLinks = [], domain = '' }) {
  const own = hostOf(domain || '');
  const sponsored = sponsoredLinks.filter((d) => d !== own);
  const warnings = sponsoredLinks.filter((d) => d === own).map((value) => ({ code: 'sponsored_internal_domain', value }));
  const relFor = (href) => {
    const host = hostOf(String(href || ''));
    if (!host || host === own) return '';
    const rel = [];
    if (nofollowLinks.external || covers(nofollowLinks.domains, host)) rel.push('nofollow');
    if (covers(sponsored, host)) rel.push('sponsored');
    return rel.join(' ');
  };
  return { relFor, active: Boolean(nofollowLinks.external || nofollowLinks.domains.length || sponsored.length), warnings };
}

const ANCHOR = /<a\b([^>]*?)\shref="([^"]*)"([^>]*)>/g;
const unescapeAttr = (value) => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** addRelations(html, rules) -> the page with rel on every anchor a rule matches; the HTML is the build's own, attributes escaped */
function addRelations(html, rules) {
  if (!rules.active) return html;
  return html.replace(ANCHOR, (tag, before, href, after) => {
    if (/\srel=/.test(before + after)) return tag;
    const rel = rules.relFor(unescapeAttr(href));
    return rel ? `${tag.slice(0, -1)} rel="${rel}">` : tag;
  });
}

module.exports = { domainOf, linkRules, addRelations };
