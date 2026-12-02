'use strict';

/**
 * Profile: a person's photo, name, roles and links, usually kept in one
 * fragment per person and reused as an author bio or in a team grid.
 */

const { escapeHtml } = require('../html');
const { image } = require('./atoms');
const { classList } = require('./markup');
const { splitRows } = require('./fields');
const { safe, namesOf } = require('../component-templates');
const { CORE_TEMPLATES } = require('../core-templates');

const KEYS = new Set(['name', 'roles', 'photo']);
const NETWORKS = [
  ['instagram', /(^|\.)instagram\.com$/, 'Instagram'],
  ['facebook', /(^|\.)facebook\.com$/, 'Facebook'],
  ['x', /(^|\.)(x|twitter)\.com$/, 'X'],
  ['linkedin', /(^|\.)linkedin\.com$/, 'LinkedIn'],
  ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  ['tiktok', /(^|\.)tiktok\.com$/, 'TikTok'],
];

function networkOf(href) {
  try {
    const host = new URL(href).hostname;
    return NETWORKS.find(([, re]) => re.test(host)) || null;
  } catch {
    return null;
  }
}

/** profileFields(block) -> { photo, name, roles, links: [{ href, text, network }] } */
function profileFields(block) {
  const f = { photo: null, name: null, roles: null, links: [] };
  const { keyed, loose } = splitRows(block, KEYS);
  for (const [key, cell] of keyed) {
    if (key === 'photo' && cell?.kind === 'image') f.photo = cell;
    else if (key !== 'photo') f[key] = cell?.text || null;
  }
  for (const cell of loose) {
    if (cell?.kind === 'image') f.photo = f.photo || cell;
    else if (cell?.kind === 'link') f.links.push({ href: cell.href, text: cell.text, network: networkOf(cell.href)?.[0] || null });
    else if (cell?.kind === 'richtext' && cell.text) {
      if (!f.name) f.name = cell.text;
      else if (!f.roles) f.roles = cell.text;
    }
  }
  return f;
}

const initials = (name) => {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
};

/** Profile markup: `profile/*.liquid`, the profile and its photo, name, roles and links. */
function renderProfile(f, variants = [], { templates = CORE_TEMPLATES, names = ['profile'] } = {}) {
  const part = templates.parts(names, variants);
  const shown = f.photo && { ...f.photo, alt: f.name || f.photo.alt };
  const photoImage = shown && { src: shown.src, alt: shown.alt || '', html: safe(image(shown, 'profile__image')) };
  const links = f.links.map((l) => {
    const network = NETWORKS.find(([id]) => id === l.network);
    return { href: l.href, text: l.text, network: network ? network[0] : '', label: network ? network[2] : '' };
  });
  const body = [
    part('photo', { image: photoImage, initials: initials(f.name) }),
    f.name ? part('name', { name: f.name }) : '',
    f.roles ? part('roles', { roles: f.roles }) : '',
    links.length ? part('links', { links }) : '',
  ]
    .filter(Boolean)
    .map(safe);
  return part('profile', { classes: classList('profile', variants), body });
}

const render = (b, { templates } = {}) => renderProfile(profileFields(b), b.variants, { templates, names: namesOf(b, 'profile') });

const css = `
.profile { display: grid; justify-items: center; text-align: center; gap: 0.5rem; }
.profile__photo { width: 10rem; aspect-ratio: 1; border-radius: 50%; overflow: hidden; background: var(--color-surface); display: grid; place-items: center; }
.profile__image { width: 100%; height: 100%; object-fit: cover; }
.profile__initials { font-size: 2.5rem; font-weight: 700; color: var(--color-muted); }
.profile__name { margin: 0.5rem 0 0; }
.profile__roles { margin: 0; text-transform: uppercase; font-size: 0.85rem; }
.profile__links { list-style: none; display: flex; gap: 0.25rem; padding: 0; margin: 0.5rem 0 0; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'keyed',
  fields: [
    { name: 'photo', kind: 'image' },
    { name: 'name', kind: 'text', required: true },
    { name: 'roles', kind: 'text' },
    { name: 'link', kind: 'link' },
  ],
  variants: [],
  example: [['photo', { image: 'Portrait of Ana' }], ['name', 'Ana Ruiz'], ['roles', 'Mountain guide']],
};

module.exports = { name: 'profile', editor, render, css, profileFields, renderProfile };
