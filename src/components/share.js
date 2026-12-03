'use strict';

/**
 * Share links: plain links to each network's public share page with the page
 * address and title. No third-party script, so no tracking. Each link is a row
 * (network, label, icon, address); a network SeedPage does not know is "other",
 * with its share address holding {url} and {title}. Without rows, a networks
 * row or the default networks.
 */

const { slugify } = require('../doc-content');
const { renderTemplate } = require('./render-template');
const { cellValue } = require('../component-templates');

const NETWORKS = {
  email: 'mailto:?subject={title}&body={url}',
  facebook: 'https://www.facebook.com/sharer/sharer.php?u={url}',
  x: 'https://x.com/intent/post?url={url}&text={title}',
  linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url={url}',
  whatsapp: 'https://wa.me/?text={title}%20{url}',
  bluesky: 'https://bsky.app/intent/compose?text={title}%20{url}',
  telegram: 'https://t.me/share/url?url={url}&text={title}',
  reddit: 'https://www.reddit.com/submit?url={url}&title={title}',
  pinterest: 'https://www.pinterest.com/pin/create/button/?url={url}&description={title}',
};
const OTHER = 'other';
const DEFAULT_NETWORKS = ['email', 'facebook', 'x', 'linkedin'];
const isNetworksRow = (row) => slugify(row[0]?.text || '') === 'networks';
const textOf = (cell) => String(cell?.text || '').trim();

/** The links a block asks for: [{ network, label, icon, address }], and the networks it names that do not exist. */
function requested(block) {
  const rows = (block.rows || []).filter((r) => !isNetworksRow(r));
  if (rows.length) {
    const links = rows.map((r) => ({ network: slugify(textOf(r[0])), label: textOf(r[1]), icon: r[2], address: r[3]?.kind === 'link' ? r[3].href : textOf(r[3]) }));
    const known = (l) => NETWORKS[l.network] || (l.network === OTHER && /^(https:\/\/|mailto:)/.test(l.address));
    return { links: links.filter(known), unknown: links.filter((l) => !known(l)).map((l) => l.network || OTHER) };
  }
  const row = (block.rows || []).find(isNetworksRow);
  const names = row ? String(row[1]?.text || '').split(',').map(slugify).filter(Boolean) : DEFAULT_NETWORKS;
  return { links: names.filter((n) => NETWORKS[n]).map((network) => ({ network })), unknown: names.filter((n) => !NETWORKS[n]) };
}

const prepare = (block) => ({ block, warnings: requested(block).unknown.map((network) => ({ code: 'unknown_share_network', network })) });

function render(b, { t, page = {}, templates }) {
  if (!page.url) return '';
  const values = { url: encodeURIComponent(page.url), title: encodeURIComponent(page.title || '') };
  const links = requested(b).links.map((l) => {
    const pattern = l.network === OTHER ? l.address : NETWORKS[l.network];
    const name = l.label || (l.network === OTHER ? t('site.share.other') : t(`site.share.${l.network}`));
    return { href: pattern.replace(/\{(url|title)\}/g, (_, k) => values[k]), network: l.network, name, label: t('site.share.on', { network: name }), icon: cellValue.image(l.icon) };
  });
  return renderTemplate(b, 'share', { label: t('site.share.label'), links }, templates);
}

const css = `
.share { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: var(--space) 0; }
.share__icon { display: block; width: 1.5rem; height: 1.5rem; object-fit: contain; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'navigation',
  form: 'items',
  fields: [
    { name: 'network', kind: 'choice', choices: [...Object.keys(NETWORKS), OTHER], required: true },
    { name: 'label', kind: 'text' },
    { name: 'icon', kind: 'image' },
    { name: 'address', kind: 'text' },
    { name: 'networks', kind: 'option' },
  ],
  variants: [],
  example: [['email'], ['facebook'], ['x'], ['linkedin']],
};

// its links name the page it is on: rendered with each page, never as a shared piece
module.exports = { name: 'share', editor, prepare, render, css, NETWORKS, pageBound: true };
