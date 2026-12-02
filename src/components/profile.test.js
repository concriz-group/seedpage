'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { profileFields } = require('./profile');
const { renderBlock } = require('../render-blocks');

const text = (s) => ({ kind: 'richtext', html: `<p>${s}</p>`, text: s });
const link = (href, s = href) => ({ kind: 'link', href, text: s });
const photo = { kind: 'image', src: '/p.webp', alt: '' };

test('profileFields: keyed rows or loose cells give photo, name, roles and links', () => {
  const keyed = profileFields({ rows: [[photo], [text('name'), text('Ana Ruiz')], [text('roles'), text('Photographer | Writer')], [link('https://www.instagram.com/ana'), link('https://x.com/ana')]] });
  assert.deepStrictEqual(keyed, {
    photo,
    name: 'Ana Ruiz',
    roles: 'Photographer | Writer',
    links: [
      { href: 'https://www.instagram.com/ana', text: 'https://www.instagram.com/ana', network: 'instagram' },
      { href: 'https://x.com/ana', text: 'https://x.com/ana', network: 'x' },
    ],
  });
  const loose = profileFields({ rows: [[photo, text('Ana Ruiz'), text('Writer'), link('https://example.com/ana', 'Website')]] });
  assert.deepStrictEqual([loose.name, loose.roles, loose.links[0].network], ['Ana Ruiz', 'Writer', null]);
});

test('profile: card with photo named after the person, roles and labeled social links', () => {
  const html = renderBlock({ type: 'profile', variants: [], rows: [[photo], [text('name'), text('Ana <Ruiz>')], [text('roles'), text('Writer')], [link('https://www.instagram.com/ana'), link('https://example.com/ana', 'Website')]] });
  assert.strictEqual(html, [
    '<div class="profile">',
    '<div class="profile__photo"><img class="profile__image" src="/p.webp" alt="Ana &lt;Ruiz&gt;" loading="lazy" decoding="async"></div>',
    '<h3 class="profile__name">Ana &lt;Ruiz&gt;</h3>',
    '<p class="profile__roles">Writer</p>',
    '<ul class="profile__links">',
    '<li><a class="profile__link" href="https://www.instagram.com/ana" data-network="instagram" aria-label="Instagram">Instagram</a></li>',
    '<li><a class="profile__link" href="https://example.com/ana">Website</a></li>',
    '</ul>',
    '</div>',
  ].join('\n'));
});

test('profile: initials when there is no photo', () => {
  const html = renderBlock({ type: 'profile', variants: ['bio'], rows: [[text('name'), text('ana maria ruiz')]] });
  assert.match(html, /^<div class="profile profile--bio bio">\n<div class="profile__photo"><span class="profile__initials" aria-hidden="true">AR<\/span><\/div>/);
});
