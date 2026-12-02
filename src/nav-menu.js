'use strict';

/**
 * The `nav` component's menu (docs/design/core-model.md §5a): the pages under
 * its navigation root, to a depth of submenus, in title order or in the order
 * of its manual list. Pages with `hide in navigation` never show.
 */

const { slugify, fileIdFromUrl } = require('./doc-content');
const { decodeEntities, htmlToText } = require('./html');

const MAX_DEPTH = 2;
// more links than this in one menu: every page carries them all, and a reader cannot scan them
const MAX_LINKS = 50;
const HREF = /<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;

/** The links of a cell, in order: [{ href, fileId }] */
function cellLinks(cell) {
  if (!cell) return [];
  if (cell.kind === 'link') return [{ href: cell.href, fileId: cell.fileId, text: cell.text || '' }];
  return [...String(cell.html || '').matchAll(HREF)].map(([, href, inner]) => ({ href: decodeEntities(href), fileId: fileIdFromUrl(decodeEntities(href)), text: htmlToText(inner) }));
}

/** navSettings(block) -> { root, depth, order, items, warnings }; root and items are links. */
function navSettings(block) {
  const warnings = [];
  const out = { root: null, depth: 1, order: 'title', items: [] };
  for (const row of block.rows || []) {
    const key = slugify(row[0]?.text || '');
    const value = row[1];
    const text = String(value?.text || '').trim().toLowerCase();
    if (key === 'root') out.root = cellLinks(value)[0] || null;
    else if (key === 'depth') {
      if (/^\d+$/.test(text) && Number(text) <= MAX_DEPTH) out.depth = Number(text);
      else warnings.push({ code: 'invalid_nav_setting', setting: 'depth', value: text });
    } else if (key === 'order') {
      if (text === 'title' || text === 'manual') out.order = text;
      else warnings.push({ code: 'invalid_nav_setting', setting: 'order', value: text });
    } else if (key === 'items') out.items = cellLinks(value);
  }
  return { ...out, warnings };
}

/**
 * navMenu({ settings, pages, home, addressOf }) -> { items, warnings }
 * pages: [{ address, title, hidden }] of the page's language; home: that
 * language's home address; addressOf(link) -> the address a link leads to.
 */
function navMenu(args) {
  const menu = menuItems(args);
  const count = (items) => items.reduce((n, i) => n + 1 + count(i.children), 0);
  const links = count(menu.items);
  return links > MAX_LINKS ? { ...menu, warnings: [...menu.warnings, { code: 'nav_too_many_links', count: links, max: MAX_LINKS }] } : menu;
}

function menuItems({ settings, pages, home, addressOf }) {
  const warnings = [];
  const byTitle = (a, b) => a.title.localeCompare(b.title) || a.address.localeCompare(b.address);
  const childrenOf = (address) =>
    pages.filter((p) => !p.hidden && p.address !== address && p.address.startsWith(address) && !p.address.slice(address.length, -1).includes('/')).sort(byTitle);
  // the home's children are the whole site: a menu item for the home never opens them
  const item = (page, level) => ({ text: page.title, href: page.address, children: level < settings.depth && page.address !== home ? childrenOf(page.address).map((c) => item(c, level + 1)) : [] });
  if (settings.order === 'manual') {
    const byAddress = new Map(pages.map((p) => [p.address, p]));
    const items = [];
    for (const link of settings.items) {
      const page = byAddress.get(addressOf(link));
      if (!page) warnings.push({ code: 'nav_item_not_page', href: link.href });
      else if (page.hidden) warnings.push({ code: 'nav_item_hidden', path: page.address });
      // the label written for the page, else its title
      else items.push({ ...item(page, 0), text: link.text?.trim() || page.title });
    }
    return { items, warnings };
  }
  const root = settings.root ? addressOf(settings.root) : home;
  if (!pages.some((p) => p.address === root) && root !== home) warnings.push({ code: 'nav_root_not_page', href: settings.root.href });
  return { items: childrenOf(root).map((p) => item(p, 0)), warnings };
}

/**
 * pagerLinks({ settings, pages, home, addressOf, current }) -> { previous, next, warnings }
 * The pages before and after the current one in its menu read in order, submenus included:
 * a guide's chapters as its menu lists them, each page once. Each is { text, href } or null.
 */
function pagerLinks({ current, ...args }) {
  const menu = menuItems(args);
  const flat = (items) => items.flatMap((i) => [{ text: i.text, href: i.href }, ...flat(i.children)]);
  const order = flat(menu.items).filter((item, i, all) => all.findIndex((other) => other.href === item.href) === i);
  const at = order.findIndex((i) => i.href === current);
  if (at < 0) return { previous: null, next: null, warnings: menu.warnings };
  return { previous: order[at - 1] || null, next: order[at + 1] || null, warnings: menu.warnings };
}

module.exports = { navSettings, navMenu, pagerLinks, cellLinks, MAX_DEPTH, MAX_LINKS };
