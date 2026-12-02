'use strict';

const { cellHtml } = require('./atoms');
const { classList } = require('./markup');
const { safe, cellValue, namesOf } = require('../component-templates');
const { CORE_TEMPLATES } = require('../core-templates');

/**
 * The markup is `hero/*.liquid`: the hero, its media and its content (text and
 * button). The root is a div: the semantic tag belongs to the region.
 */
// a hero's picture is wide: half the page or all of it, never a thumbnail
const wide = (cell) => (cell && cell.kind === 'image' && cell.srcset ? { ...cell, sizes: '100vw' } : cell);

const render = (b, { templates = CORE_TEMPLATES } = {}) => {
  const [picture, body, action] = b.rows[0] || [];
  const media = wide(picture);
  const part = templates.parts(namesOf(b, 'hero'), b.variants);
  const parts = {
    media: safe(part('media', { image: cellValue.image(media), html: safe(cellHtml(media)) })),
    content: safe(part('content', { text: safe(cellHtml(body)), link: cellValue.link(action), action: safe(cellHtml(action)) })),
  };
  return part('hero', { classes: classList('hero', b.variants), parts });
};

const css = `
.hero {
  display: grid;
  gap: var(--space);
  align-items: center;
  padding-block: var(--space-lg);
}

@container (min-width: 46rem) {
  .hero { grid-template-columns: 1fr 1fr; gap: var(--space-lg); }
  .hero.full { grid-template-columns: 1fr; text-align: center; justify-items: center; }
}

.hero__body > :last-child { margin-bottom: 0; }
.hero.dark { background: var(--color-fg); color: var(--color-bg); }
.hero.dark a:not(.button) { color: var(--color-bg); }
.hero img { width: 100%; border-radius: var(--radius); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'media',
  form: 'row',
  fields: [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext', title: 1 }, { name: 'link', kind: 'link' }],
  variants: ['full', 'dark'],
  example: [[{ image: 'Mountain ridge at dawn' }, { title: 'Find your trail', text: 'Guided trips for every level.' }, { link: 'Explore trips', href: 'https://example.com/adventures/' }]],
};

module.exports = { name: 'hero', editor, render, css };
