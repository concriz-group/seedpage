'use strict';

const test = require('node:test');
const assert = require('node:assert');

const enhance = require('./carousel.client');
const { createDocument, h } = require('../../fixtures/fake-dom');

function carousel({ autoplay = false, slides = 3 } = {}) {
  const d = createDocument();
  const attrs = autoplay ? { class: 'carousel', 'data-carousel': true, 'data-autoplay': true } : { class: 'carousel', 'data-carousel': true };
  const root = h(d, 'section', attrs,
    h(d, 'div', { class: 'carousel__slides' }, ...Array.from({ length: slides }, () => h(d, 'div', { class: 'carousel__slide' }))),
    h(d, 'div', { class: 'carousel__controls', hidden: true },
      h(d, 'button', { class: 'carousel__previous' }),
      h(d, 'button', { class: 'carousel__next' }),
      ...(autoplay ? [h(d, 'button', { class: 'carousel__pause', 'data-play': 'Play', 'data-pause': 'Pause', text: 'Pause' })] : []),
      h(d, 'div', { class: 'carousel__indicators' }, ...Array.from({ length: slides }, () => h(d, 'button', { class: 'carousel__indicator' })))));
  return { d, root, q: (s) => root.querySelector(s), all: (s) => root.querySelectorAll(s) };
}
const visible = (c) => c.all('.carousel__slide').map((s) => !s.hidden);
const timers = () => {
  const t = { fn: null, ms: null, set: (fn, ms) => ((t.fn = fn), (t.ms = ms), 1), clear: () => (t.fn = null) };
  return t;
};
const env = (opts = {}) => {
  const t = timers();
  return { t, env: { setInterval: t.set, clearInterval: t.clear, reducedMotion: () => !!opts.reduced } };
};

test('carousel client: reveals controls and shows one slide', () => {
  const c = carousel();
  enhance(c.root, env().env);
  assert.strictEqual(c.q('.carousel__controls').hidden, false);
  assert.ok(c.root.classList.contains('carousel--enhanced'));
  assert.deepStrictEqual(visible(c), [true, false, false]);
  assert.strictEqual(c.all('.carousel__indicator')[0].getAttribute('aria-current'), 'true');
  assert.strictEqual(c.q('.carousel__slides').getAttribute('aria-live'), 'polite');
});

test('carousel client: next, previous and indicators move between slides, wrapping around', () => {
  const c = carousel();
  enhance(c.root, env().env);
  c.q('.carousel__previous').click();
  assert.deepStrictEqual(visible(c), [false, false, true]);
  c.q('.carousel__next').click();
  assert.deepStrictEqual(visible(c), [true, false, false]);
  c.all('.carousel__indicator')[1].click();
  assert.deepStrictEqual(visible(c), [false, true, false]);
  assert.strictEqual(c.all('.carousel__indicator')[0].getAttribute('aria-current'), 'false');
});

test('carousel client: without autoplay nothing runs on a timer', () => {
  const { t, env: e } = env();
  enhance(carousel().root, e);
  assert.strictEqual(t.fn, null);
});

test('carousel client: autoplay rotates every 7 s, pauses on hover, focus and the pause button', () => {
  const c = carousel({ autoplay: true });
  const { t, env: e } = env();
  enhance(c.root, e);
  assert.strictEqual(t.ms, 7000);
  assert.strictEqual(c.q('.carousel__slides').getAttribute('aria-live'), 'off');
  t.fn();
  assert.deepStrictEqual(visible(c), [false, true, false]);
  c.root.dispatch('mouseenter', { bubbles: false });
  assert.strictEqual(t.fn, null);
  c.root.dispatch('mouseleave', { bubbles: false });
  assert.ok(t.fn);
  c.root.dispatch('focusin', { bubbles: false });
  assert.strictEqual(t.fn, null);
  c.root.dispatch('focusout', { bubbles: false });
  c.q('.carousel__pause').click();
  assert.strictEqual(t.fn, null);
  assert.strictEqual(c.q('.carousel__pause').textContent, 'Play');
  c.root.dispatch('mouseleave', { bubbles: false });
  assert.strictEqual(t.fn, null, 'stays paused after the visitor paused it');
  c.q('.carousel__pause').click();
  assert.ok(t.fn);
  assert.strictEqual(c.q('.carousel__pause').textContent, 'Pause');
});

test('carousel client: reduced motion never starts the rotation', () => {
  const { t, env: e } = env({ reduced: true });
  enhance(carousel({ autoplay: true }).root, e);
  assert.strictEqual(t.fn, null);
});

test('carousel client: a single slide gets no controls', () => {
  const c = carousel({ slides: 1 });
  enhance(c.root, env().env);
  assert.strictEqual(c.q('.carousel__controls').hidden, true);
});
