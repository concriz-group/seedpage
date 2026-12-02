'use strict';

/**
 * The component registry: every block an editor can write, with its markup,
 * CSS and optional browser script. Renderers, styles and theme validation all
 * read from here.
 */

const MODULES = [
  require('./text'),
  require('./hero'),
  require('./cards'),
  require('./columns'),
  require('./cta'),
  require('./image'),
  require('./gallery'),
  require('./table'),
  require('./video'),
  require('./embed'),
  require('./accordion'),
  require('./list-pages'),
  require('./search'),
  require('./site-logo'),
  require('./nav').component,
  require('./title'),
  require('./lead'),
  require('./button').button,
  require('./button').buttons,
  require('./separator'),
  require('./teaser'),
  require('./carousel'),
  require('./tabs'),
  require('./breadcrumb'),
  require('./language-switcher'),
  require('./toc'),
  require('./facts'),
  require('./share'),
  require('./profile'),
  require('./profiles'),
  require('./quote'),
  require('./products'),
  require('./dishes'),
  require('./schedule'),
  require('./code'),
  require('./note'),
  require('./pager'),
  require('./steps'),
];

const COMPONENTS = Object.freeze(Object.fromEntries(MODULES.map((m) => [m.name, m])));

/** Block types editors can write, including `fragment`, which the renderer expands. */
const BLOCK_TYPES = Object.freeze([...Object.keys(COMPONENTS), 'fragment']);

// Blocks SeedPage writes itself: plain paragraphs (text). Editors never write them as tables.
const INTERNAL = ['text'];

const FRAGMENT_EDITOR = {
  root: false,
  form: 'row',
  group: 'layout',
  fields: [{ name: 'fragment', kind: 'link', required: true }],
  variants: [],
  example: [[{ link: 'Footer', href: 'https://docs.google.com/document/d/FRAGMENT_DOC_ID/edit' }]],
};

/** Block types an editor writes as a Doc table, each with its description. */
const EDITOR_TYPES = Object.freeze(BLOCK_TYPES.filter((name) => !INTERNAL.includes(name)));

/** editorOf(name) -> { fields, variants, example, root? } for editors, or undefined */
const editorOf = (name) => (name === 'fragment' ? FRAGMENT_EDITOR : COMPONENTS[name]?.editor);

/** CSS of one component; some components compute it from the build (e.g. nav). */
const componentCss = (name, ctx = {}) => {
  const css = COMPONENTS[name]?.css;
  return typeof css === 'function' ? css(ctx) : css || '';
};

module.exports = { COMPONENTS, BLOCK_TYPES, EDITOR_TYPES, editorOf, componentCss };
