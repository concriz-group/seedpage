'use strict';

const { cellHtml } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const render = (b, { templates } = {}) => {
  const [media, caption] = b.rows[0] || [];
  const hasCaption = Boolean(caption && caption.kind !== 'empty');
  return renderTemplate(b, 'image', { media: safe(cellHtml(media)), has_caption: hasCaption, caption: safe(hasCaption ? caption.html || caption.text || '' : '') }, templates);
};

const css = `
.image { margin: var(--space-lg) 0; }
.image figcaption { color: var(--color-muted); font-size: 0.9rem; margin-top: 0.5rem; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'media',
  form: 'row',
  fields: [{ name: 'image', kind: 'image', required: true }, { name: 'caption', kind: 'text' }],
  variants: [],
  example: [[{ image: 'Kayaks on a lake' }, 'Morning on the lake']],
};

module.exports = { name: 'image', editor, render, css };
