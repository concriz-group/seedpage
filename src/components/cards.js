'use strict';

const { cellHtml } = require('./atoms');
const { classList } = require('./markup');
const { safe, cellValue, namesOf } = require('../component-templates');
const { CORE_TEMPLATES } = require('../core-templates');

/** A card's title: its body's first heading or bold line, as escaped HTML text. */
function cardTitle(bodyHtml) {
  const m = /<(h[1-6]|strong)\b[^>]*>([\s\S]*?)<\/\1>/.exec(bodyHtml || '');
  return m ? m[2].replace(/<[^>]+>/g, '').trim() : '';
}

/**
 * Cards often repeat one link text ("Learn more"); a hidden suffix with the card's
 * title tells the links apart for screen readers and search engines.
 */
function namedAction(html, title) {
  const text = html.replace(/<[^>]+>/g, '');
  if (!title || !html.endsWith('</a>') || text.toLowerCase().includes(title.toLowerCase())) return html;
  return `${html.slice(0, -4)}<span class="visually-hidden">: ${title}</span></a>`;
}

/** The markup is `cards/*.liquid`: the list, and each card's media, body and action. */
const render = (b, { templates = CORE_TEMPLATES } = {}) => {
  const part = templates.parts(namesOf(b, 'cards'), b.variants);
  const items = b.rows.map(([media, body, action], i) => {
    const index = i + 1;
    return {
      media: safe(part('media', { index, image: cellValue.image(media), html: safe(cellHtml(media)) })),
      body: safe(part('body', { index, text: safe(cellHtml(body)) })),
      action: safe(part('action', { index, link: cellValue.link(action), html: safe(namedAction(cellHtml(action), cardTitle(body?.html))) })),
    };
  });
  return part('cards', { classes: classList('cards', b.variants), items });
};

const css = `
.cards {
  list-style: none;
  padding: 0;
  margin: var(--space-lg) 0;
  display: grid;
  gap: var(--space);
  /* auto-fit instead of a fixed count: variants set the minimum width, not the number */
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
}

.cards.\\32 -colunas { grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); }
.cards.\\33 -colunas { grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); }

.cards__item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border: 1px solid var(--color-line);
  border-radius: var(--radius);
  padding: var(--space);
}

.cards__item img { border-radius: var(--radius); aspect-ratio: 3 / 2; object-fit: cover; width: 100%; }
.cards__body > :last-child { margin-bottom: 0; }
.cards__item .button { margin-top: auto; align-self: start; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'items',
  fields: [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext', title: true }, { name: 'link', kind: 'link' }, { name: 'source', kind: 'option' }, { name: 'limit', kind: 'option' }, { name: 'sort', kind: 'option' }, { name: 'filter', kind: 'option' }],
  variants: ['2-colunas', '3-colunas'],
  example: [
    [{ image: 'Climbers on a ridge' }, { title: 'Climbing', text: 'Routes for every level.' }, { link: 'See trips', href: 'https://example.com/climbing/' }],
    [{ image: 'Bikes on a forest trail' }, { title: 'Cycling', text: 'Forest and coast.' }, { link: 'See trips', href: 'https://example.com/cycling/' }],
  ],
};

module.exports = { name: 'cards', editor, render, css };
