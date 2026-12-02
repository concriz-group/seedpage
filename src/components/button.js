'use strict';

const { decodeEntities, htmlToText } = require('../html');
const { renderTemplate } = require('./render-template');
const { cellValue } = require('../component-templates');

const LINK_IN_HTML = /<a href="([^"]*)">(.*?)<\/a>/g;

/** Links from cells: link cells, and every link inside rich text cells. */
function linksOf(block) {
  const links = [];
  const warnings = [];
  for (const cell of (block.rows || []).flat()) {
    if (!cell || cell.kind === 'empty') continue;
    if (cell.kind === 'link') {
      links.push({ kind: 'link', href: cell.href, text: cell.text, fileId: cell.fileId });
      continue;
    }
    const inner = [...String(cell.html || '').matchAll(LINK_IN_HTML)].map(([, href, text]) => ({
      kind: 'link',
      href: decodeEntities(href),
      text: htmlToText(text),
    }));
    if (inner.length) links.push(...inner);
    else warnings.push({ code: 'button_without_link', text: cell.text || '' });
  }
  return { links, warnings };
}

/** Only validates: links are read at render time, after Drive links became site paths. */
const prepare = (block) => ({ block, warnings: linksOf(block).warnings });

const one = {
  name: 'button',
  editor: {
    group: 'text',
    form: 'row',
    fields: [{ name: 'link', kind: 'link', required: true }],
    variants: [],
    example: [[{ link: 'Book now', href: 'https://example.com/book/' }]],
  },
  prepare,
  render: (b, { templates } = {}) => {
    const [first] = linksOf(b).links;
    const classes = ['button', ...b.variants.map((v) => `button--${v}`)].join(' ');
    return first ? renderTemplate(b, 'button', { classes, href: first.href, text: first.text }, templates) : '';
  },
  css: '',
};

const many = {
  name: 'buttons',
  editor: {
    group: 'text',
    form: 'cells',
    fields: [{ name: 'link', kind: 'link', required: true }],
    variants: [],
    example: [[{ link: 'Book now', href: 'https://example.com/book/' }, { link: 'Ask a question', href: 'https://example.com/contact/' }]],
  },
  prepare,
  render: (b, { templates } = {}) => renderTemplate(b, 'buttons', { links: linksOf(b).links.map(cellValue.link) }, templates),
  css: `
.buttons { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: var(--space) 0; }
`,
};

module.exports = { button: one, buttons: many };
