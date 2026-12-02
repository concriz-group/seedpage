'use strict';

const { cellHtml } = require('./atoms');
const { escapeHtml } = require('../html');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

// it leads to the home of the page's language; `with-name` writes the site name beside the image
const render = (b, { templates, language } = {}) => {
  const image = (b.rows?.[0] || [])[0];
  const variants = b.variants || [];
  const name = image && variants.includes('with-name') ? b.text || '' : '';
  const shown = name ? { ...image, alt: '' } : image;
  return renderTemplate({ ...b, variants }, 'site-logo', { content: safe(image ? cellHtml(shown) : escapeHtml(b.text)), name, home: language?.prefix || '/' }, templates);
};

// a logo image of any size fits the header
const css = `
.site-logo { display: inline-flex; align-items: center; color: inherit; text-decoration: none; }
.site-logo img { display: block; max-height: 3rem; width: auto; }
.site-logo__name { margin-inline-start: 0.5em; font-weight: 700; }
.site-logo--with-name img { max-height: 2rem; }
`;

/** The logo comes from the site settings; a logo image in the table replaces it on that page. */
const editor = {
  group: 'navigation',
  form: 'row',
  fields: [{ name: 'logo', kind: 'image' }],
  variants: ['with-name'],
  example: [],
};

module.exports = { name: 'site-logo', editor, render, css };
