'use strict';

/**
 * Products: a shop window. Each row is a product, written in the Doc or read from a collection
 * (`source | products`, see data-sources.js): its photo, name, price and description, a button
 * to buy it on a payment page (Mercado Pago, Stripe, PayPal...) and one to order it on WhatsApp.
 * The site itself sells nothing: payments happen on the provider's page.
 */

const { image } = require('./atoms');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const linkOf = (cell) => (cell?.kind === 'link' && cell.href ? { href: cell.href, text: cell.text } : null);

const render = (b, { templates } = {}) => {
  const items = (b.rows || [])
    .filter((row) => row.some((cell) => cell && cell.kind !== 'empty'))
    .map(([photo, name, price, description, buy, chat]) => ({
      image: photo?.kind === 'image' ? safe(image({ ...photo, alt: photo.alt || name?.text || '' }, 'products__image')) : null,
      name: name?.text || '',
      price: price?.text || '',
      description: description?.text || '',
      buy: linkOf(buy),
      chat: linkOf(chat),
    }));
  return renderTemplate(b, 'products', { items }, templates);
};

const css = `
.products { list-style: none; padding: 0; margin: var(--space-lg) 0; display: grid; gap: var(--space-lg) var(--space); grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); }
.products__item { display: flex; flex-direction: column; gap: 0.75rem; }
.products__image { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: var(--radius); }
.products__body { display: flex; flex-direction: column; gap: 0.35rem; flex: 1; }
.products__name { margin: 0; font-size: 1.15rem; }
.products__price { margin: 0; font-weight: 600; }
.products__description { margin: 0; color: var(--color-muted); font-size: 0.95rem; }
.products__actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: auto; padding-top: 0.5rem; }
.products__chat { background: transparent; color: var(--color-fg); border: 1px solid var(--color-line); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'row',
  fields: [
    { name: 'image', kind: 'image' },
    { name: 'name', kind: 'text', required: true },
    { name: 'price', kind: 'text' },
    { name: 'text', kind: 'text' },
    { name: 'link', kind: 'link' },
    { name: 'source', kind: 'option' },
    { name: 'filter', kind: 'option' },
    { name: 'limit', kind: 'option' },
    { name: 'whatsapp', kind: 'text' },
  ],
  variants: [],
  example: [[{ image: 'A stoneware mug' }, 'Stoneware mug', '€ 24', 'Hand-thrown, glazed in sand white.', { link: 'Buy', href: 'https://example.com/pay/mug' }]],
};

module.exports = { name: 'products', editor, render, css };
