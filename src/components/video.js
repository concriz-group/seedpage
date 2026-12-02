'use strict';

const { escapeAttr } = require('./markup');
const { renderTemplate } = require('./render-template');

/** Video URL -> embed URL, or null for an unknown provider. */
function embedUrlFor(raw) {
  const url = String(raw || '').trim();
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

const render = (b, { t, templates }) => {
  const cell = (b.rows[0] || [])[0];
  const raw = cell?.href || cell?.text || '';
  const src = embedUrlFor(raw);
  if (!src) return `<!-- video: unknown provider (${escapeAttr(raw)}) -->`;
  const title = (b.rows[0] || [])[1];
  return renderTemplate(b, 'video', { src, title: title?.text || t('site.video.defaultTitle') }, templates);
};

const css = `
.video { aspect-ratio: 16 / 9; margin: var(--space-lg) 0; }
.video iframe { width: 100%; height: 100%; border: 0; border-radius: var(--radius); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'media',
  form: 'row',
  fields: [{ name: 'url', kind: 'text', required: true }, { name: 'title', kind: 'text' }],
  variants: [],
  example: [[{ link: 'Watch on YouTube', href: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }, 'Trip highlights']],
};

module.exports = { name: 'video', editor, render, css };
