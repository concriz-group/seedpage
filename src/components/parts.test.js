'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { renderBlock } = require('../render-blocks');
const { createTemplates } = require('../component-templates');
const { CORE_SOURCES } = require('../core-templates');

const text = (t, html = `<p>${t}</p>`) => ({ kind: 'richtext', text: t, html });
const img = { kind: 'image', src: '/a.webp', alt: 'Ridge' };
const link = { kind: 'link', href: '/go/', text: 'Go' };
const with_ = (entries) => ({ templates: createTemplates([...CORE_SOURCES, ...entries.map(([key, source]) => ({ key, source, origin: {} }))]) });

test('cards: media, body and action parts per card; the derived name first; untouched parts keep the core markup', () => {
  const block = { type: 'cards', variants: ['x'], rows: [[img, text('Alps'), link], [img, text('Coast'), link]] };
  const core = renderBlock(block);
  assert.strictEqual(renderBlock(block, with_([])), core);
  const html = renderBlock({ ...block, derived: 'trip-cards' }, with_([
    ['cards/media', '<figure>{{ image.html }}</figure>'],
    ['trip-cards/body', '<div class="cards__body">#{{ index }} {{ text }} {{ component }}</div>'],
    ['cards/action', '<p>{{ link.text }}</p>'],
  ]));
  assert.match(html, /<figure><img src="\/a.webp" alt="Ridge"[^>]*><\/figure>/);
  assert.match(html, /<div class="cards__body">#1 <p>Alps<\/p> trip-cards<\/div>/);
  assert.match(html, /#2 <p>Coast<\/p>/);
  assert.match(html, /<p>Go<\/p>/);
});

test('hero: media and content parts', () => {
  const block = { type: 'hero', variants: [], rows: [[img, text('Find your trail'), link]] };
  assert.strictEqual(renderBlock(block, with_([])), renderBlock(block));
  const html = renderBlock(block, with_([['hero/content', '<div class="hero__body"><h1>{{ text }}</h1>{{ link.html }}</div>'], ['hero/media', '[{{ image.alt }}]']]));
  assert.match(html, /<div class="hero__body"><h1><p>Find your trail<\/p><\/h1><a class="button" href="\/go\/">Go<\/a><\/div>/);
  assert.match(html, /\[Ridge\]/);
});

test('profile: photo, name, roles and links parts, in single profiles and in profile lists', () => {
  const person = { type: 'profile', variants: [], rows: [[text('name'), text('Ana Ruiz')], [text('roles'), text('Guide')], [text('photo'), img], [{ kind: 'link', href: 'https://instagram.com/ana', text: 'ig' }]] };
  assert.strictEqual(renderBlock(person, with_([])), renderBlock(person));
  const templates = with_([
    ['profile/name', '<h2>{{ name | upcase }}</h2>'],
    ['profile/roles', '<p>{{ roles }}!</p>'],
    ['profile/photo', '<b>{{ image.alt }}</b>'],
    ['profile/links', '{% for l in links %}<i>{{ l.network }}:{{ l.href }}</i>{% endfor %}'],
  ]);
  const html = renderBlock(person, templates);
  assert.match(html, /<h2>ANA RUIZ<\/h2>\n<p>Guide!<\/p>\n<i>instagram:https:\/\/instagram.com\/ana<\/i>/);
  assert.match(html, /<b>Ana Ruiz<\/b>/);
  assert.match(renderBlock({ type: 'profiles', variants: [], rows: [], resolved: { blocks: [person] } }, templates), /<h2>ANA RUIZ<\/h2>/);
});

test('hero: its picture asks for the width of the screen, whatever the default sizes', () => {
  const block = { type: 'hero', variants: [], rows: [[{ ...img, srcset: '/a-800.webp 800w, /a-1600.webp 1600w', sizes: '(max-width: 800px) 100vw, 800px' }, text('Wide')]] };
  assert.match(renderBlock(block, {}), /sizes="100vw"/);
  assert.doesNotMatch(renderBlock({ ...block, rows: [[img, text('No set')]] }, {}), /sizes=/);
});
