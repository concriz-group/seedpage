'use strict';

/**
 * Carousel: one teaser per row. Every slide is in the markup, so without the
 * script all of them show stacked; controls stay hidden until it runs. It only
 * rotates on its own with the `autoplay` variant (see carousel.client.js).
 */

const { teaserFields, renderTeaser } = require('./teaser');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const slidesOf = (block) => (block.rows || []).map((row) => teaserFields({ rows: [row] }));

function prepare(block) {
  const slides = slidesOf(block);
  const warnings = [];
  if (slides.length === 1) warnings.push({ code: 'single_item_container', block: 'carousel' });
  if (!block.variants.includes('gallery')) {
    slides.forEach((s, i) => {
      if (!s.title) warnings.push({ code: 'unnamed_item', block: 'carousel', index: i + 1 });
    });
  }
  return { block, warnings };
}

function render(b, { t, nextId, templates }) {
  const slides = slidesOf(b);
  const total = slides.length;
  const labels = {
    carousel: t('site.carousel.label'),
    previous: t('site.carousel.previous'),
    next: t('site.carousel.next'),
    play: t('site.carousel.play'),
    pause: t('site.carousel.pause'),
  };
  return renderTemplate(
    b,
    'carousel',
    {
      id: `${nextId('carousel')}-slides`,
      autoplay: b.variants.includes('autoplay'),
      labels,
      slides: slides.map((s, i) => ({
        label: t('site.carousel.slide', { n: i + 1, total }),
        go_to: t('site.carousel.goTo', { n: i + 1 }),
        teaser: safe(renderTeaser(s, { variants: ['hero'], templates })),
      })),
    },
    templates
  );
}

const css = `
.carousel { margin: 0 0 var(--space-lg); }
.carousel__slide > .teaser { margin: 0; }
.carousel__controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: var(--space); }
.carousel__controls[hidden] { display: none; }
.carousel__previous, .carousel__next, .carousel__pause {
  font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--color-line); background: var(--color-bg); cursor: pointer;
}
.carousel__indicators { display: flex; margin-inline-start: auto; }
/* the button is a finger-sized target (24px); the dot inside it stays small */
.carousel__indicator {
  width: 1.5rem; height: 1.5rem; padding: 0; border: 0; background: transparent; cursor: pointer;
  display: inline-grid; place-items: center;
}
.carousel__indicator::before {
  content: ""; box-sizing: border-box; width: 0.75rem; height: 0.75rem; border-radius: 50%;
  border: 1px solid var(--color-fg);
}
.carousel__indicator[aria-current="true"]::before { background: var(--color-fg); }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'media',
  form: 'items',
  fields: [{ name: 'image', kind: 'image' }, { name: 'text', kind: 'richtext', required: true, title: true }, { name: 'link', kind: 'link' }],
  variants: ['gallery', 'autoplay'],
  example: [
    [{ image: 'Alpine lake' }, { title: 'Alps', text: 'Seven days hut to hut.' }, { link: 'See trip', href: 'https://example.com/alps/' }],
    [{ image: 'Desert dunes' }, { title: 'Desert', text: 'Nights under the stars.' }, { link: 'See trip', href: 'https://example.com/desert/' }],
  ],
};

module.exports = { name: 'carousel', editor, prepare, render, css, client: 'carousel.client.js' };
