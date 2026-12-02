'use strict';

/** A grid of profiles, one per linked person fragment, filled by resolvePeople. */

const { profileFields, renderProfile } = require('./profile');
const { renderTemplate } = require('./render-template');
const { safe } = require('../component-templates');

const people = (b, templates) => (b.resolved?.blocks || []).map((p) => renderProfile(profileFields(p), p.variants, { templates }));

const render = (b, { templates } = {}) => {
  const items = people(b, templates);
  return items.length ? renderTemplate(b, 'profiles', { people: items.map(safe) }, templates) : '';
};

const css = `
.profiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); gap: var(--space-lg); margin: var(--space-lg) 0; }
`;

/** What editors see in the component catalog. */
const editor = {
  group: 'lists',
  form: 'items',
  fields: [{ name: 'person', kind: 'link', required: true }],
  variants: [],
  example: [[{ link: 'Ana Ruiz', href: 'https://docs.google.com/document/d/PERSON_DOC_ID/edit' }]],
};

module.exports = { name: 'profiles', editor, render, css, people };
