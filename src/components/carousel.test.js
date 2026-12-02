'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { prepareTree } = require('../resolve-components');
const { renderBlock } = require('../render-blocks');
const { createTranslator } = require('../i18n');
const { CATALOGS } = require('../locales');

const t = createTranslator({ catalogs: CATALOGS, locale: 'en' });
const text = (s, html = `<p>${s}</p>`) => ({ kind: 'richtext', html, text: s });
const link = (href, s) => ({ kind: 'link', href, text: s });
const img = (src) => ({ kind: 'image', src, alt: src });
const slide = (n) => [img(`/s${n}.webp`), text(`Slide ${n} body`, `<h2>Slide ${n}</h2><p>Body ${n}</p>`), link(`/s${n}/`, 'See')];
const prepare = (block) => prepareTree({ regions: [{ name: 'main', blocks: [block] }], warnings: [] });

test('carousel: every slide is in the markup as a labeled group holding a teaser', () => {
  const html = renderBlock({ type: 'carousel', variants: [], rows: [slide(1), slide(2), slide(3)] }, { t });
  assert.match(html, /^<section class="carousel" aria-roledescription="carousel" aria-label="Highlights" data-carousel>/);
  assert.strictEqual((html.match(/class="carousel__slide" role="group" aria-roledescription="slide"/g) || []).length, 3);
  assert.match(html, /aria-label="2 of 3"/);
  assert.match(html, /<div class="teaser teaser--hero hero">/);
  assert.match(html, /<h2 class="teaser__title"><a href="\/s1\/">Slide 1<\/a><\/h2>/);
});

test('carousel: controls exist but stay hidden until the script runs', () => {
  const html = renderBlock({ type: 'carousel', variants: [], rows: [slide(1), slide(2)] }, { t });
  assert.match(html, /<div class="carousel__controls" hidden>/);
  assert.match(html, /<button class="carousel__previous" type="button" aria-controls="carousel-1-slides">Previous<\/button>/);
  assert.match(html, /<button class="carousel__next" type="button" aria-controls="carousel-1-slides">Next<\/button>/);
  assert.match(html, /<button class="carousel__indicator" type="button" aria-label="Show slide 2"><\/button>/);
  assert.doesNotMatch(html, /carousel__pause|data-autoplay/);
});

test('carousel: autoplay adds the pause control and the flag', () => {
  const html = renderBlock({ type: 'carousel', variants: ['autoplay'], rows: [slide(1), slide(2)] }, { t });
  assert.match(html, /data-carousel data-autoplay>/);
  assert.match(html, /<button class="carousel__pause" type="button" data-play="Play" data-pause="Pause">Pause<\/button>/);
});

test('carousel: one slide or an untitled slide warns', () => {
  assert.deepStrictEqual(prepare({ type: 'carousel', variants: [], rows: [slide(1)] }).warnings, [
    { code: 'single_item_container', block: 'carousel' },
  ]);
  const untitled = prepare({ type: 'carousel', variants: [], rows: [slide(1), [img('/x.webp')]] });
  assert.deepStrictEqual(untitled.warnings, [{ code: 'unnamed_item', block: 'carousel', index: 2 }]);
});

test('carousel: each indicator is a 24px tap target around a smaller dot', () => {
  const { css } = require('./carousel');
  const rule = /\.carousel__indicator \{([^}]*)\}/.exec(css)[1];
  assert.match(rule, /width: 1\.5rem; height: 1\.5rem;/);
  assert.match(css, /\.carousel__indicator::before \{[^}]*border-radius: 50%/);
});
