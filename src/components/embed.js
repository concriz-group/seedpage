'use strict';

const { escapeAttr } = require('./markup');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

/**
 * Iframe allowlist. Editors paste URLs into Docs; without it anyone with write
 * access to the Drive folder could inject an arbitrary iframe into the site.
 */
const EMBED_HOSTS = [
  'www.youtube-nocookie.com',
  'www.youtube.com',
  'player.vimeo.com',
  'www.google.com', // maps and forms
  'docs.google.com',
  'open.spotify.com',
  'w.soundcloud.com',
];

function embedAllowed(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && EMBED_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}

const render = (b, { t, templates }) => {
  const cell = (b.rows[0] || [])[0];
  const raw = cell?.href || cell?.text || '';
  if (!embedAllowed(raw)) {
    return `<!-- embed blocked: host not in allowlist (${escapeAttr(raw)}) -->`;
  }
  const title = (b.rows[0] || [])[1];
  // only quotes are escaped in the address, as before, so query strings keep their `&`
  return renderTemplate(b, 'embed', { src: safe(escapeAttr(raw)), title: title?.text || t('site.embed.defaultTitle') }, templates);
};

const css = `
.embed { aspect-ratio: 4 / 3; margin: var(--space-lg) 0; }
.embed iframe { width: 100%; height: 100%; border: 0; border-radius: var(--radius); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'media',
  form: 'row',
  fields: [{ name: 'url', kind: 'text', required: true }, { name: 'title', kind: 'text' }],
  variants: [],
  example: [[{ link: 'Map', href: 'https://www.google.com/maps/embed?pb=example' }, 'Meeting point']],
};

module.exports = { name: 'embed', editor, render, css, EMBED_HOSTS };
