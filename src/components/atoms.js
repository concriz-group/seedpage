'use strict';

/**
 * Atoms shared by every component, so an image, a button or a heading has one
 * rule everywhere. Everything that came from a Doc is escaped here.
 */

const { escapeHtml } = require('../html');

const attr = (name, value) => (value === undefined || value === null || value === '' ? '' : ` ${name}="${escapeHtml(value)}"`);

function image(cell, cls) {
  return `<img${attr('class', cls)}${attr('src', cell.src)}${attr('srcset', cell.srcset)}${attr('sizes', cell.sizes)} alt="${escapeHtml(cell.alt || '')}"${attr('width', cell.width)}${attr('height', cell.height)} loading="lazy" decoding="async">`;
}

function button(link, variants = []) {
  const cls = ['button', ...variants.map((v) => `button--${v}`)].join(' ');
  return `<a class="${cls}" href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a>`;
}

const heading = (level, html, cls) => `<h${level}${attr('class', cls)}>${html}</h${level}>`;

/** Rich text from the parser, already escaped there. */
const rich = (cell) => cell.html || '';

function cellHtml(cell) {
  switch (cell?.kind) {
    case 'image':
      return image(cell);
    case 'link':
      return button(cell);
    case 'richtext':
      return rich(cell);
    default:
      return '';
  }
}

module.exports = { image, button, heading, rich, cellHtml };
