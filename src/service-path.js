'use strict';

/**
 * A site's two addresses on the service: its preview (`http://{site}.localhost:8787`, the
 * site at the root) and its author interface (`http://author.{site}.localhost:8787`). Apart,
 * the site's scripts (the theme's and the outside ones of conf/resources) cannot reach the
 * interface, which changes Drive. `author` alone is the list of sites (no site takes that
 * name). The service's own paths on each start with SERVICE_PATH, a page name the author
 * interface refuses at a site's root.
 */
const SERVICE_PATH = '/seedpage';
const AUTHOR_LABEL = 'author';

/** authorUrlOf('http://{site}.localhost:8787') -> 'http://author.{site}.localhost:8787' */
const authorUrlOf = (previewUrl) => previewUrl.replace('{site}', `${AUTHOR_LABEL}.{site}`);

/** entryUrl(addressTemplate, site, key, to): the address that lets a browser in with the site's key, then goes to `to` */
const entryUrl = (template, site, key, to) => `${template.replace('{site}', site)}${SERVICE_PATH}/enter?key=${key}&to=${encodeURIComponent(to)}`;

const previewEntryUrl = (previewUrl, site, key, pagePath) => entryUrl(previewUrl, site, key, pagePath);
const authorEntryUrl = (previewUrl, site, key, to = '/') => entryUrl(authorUrlOf(previewUrl), site, key, to);

/** The list of sites, where the author interface starts: `author` alone (http://author.localhost:8787). */
const HUB_SITE = '.hub';
const hubEntryUrl = (previewUrl, key, to = '/') => entryUrl(previewUrl, AUTHOR_LABEL, key, to);

module.exports = { SERVICE_PATH, AUTHOR_LABEL, HUB_SITE, authorUrlOf, previewEntryUrl, authorEntryUrl, hubEntryUrl };
