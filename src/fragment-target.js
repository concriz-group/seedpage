'use strict';

/**
 * A fragment edited like a page: its Doc is the content of one open container (`fragment`),
 * framed by a template of that container alone, so the page editor, its writes and its render
 * serve it too. Its address in the author interface is `fragment:<key>`, the key of
 * siteMap.fragments ('header', or 'en/header' on a site with languages).
 */

const { templateFor } = require('./site-context');

const FRAGMENT_PREFIX = 'fragment:';
const FRAGMENT_CONTAINER = 'fragment';
const FRAGMENT_TEMPLATE = Object.freeze({
  name: '__fragment__',
  label: 'Fragment',
  root: FRAGMENT_CONTAINER,
  structure: [{ id: FRAGMENT_CONTAINER, type: 'container', parent: null, editable: true, policy: null, element: 'div', fragment: null, variants: [] }],
  layout: {},
});

const isFragmentAddress = (address) => typeof address === 'string' && address.startsWith(FRAGMENT_PREFIX);

/**
 * fragmentAt({ siteMap, context }, address) -> { page, settingsEntry } | null: the fragment as a page of
 * the language its folder names (the site's main one without), with its settings Sheet entry
 */
function fragmentAt({ siteMap, context }, address) {
  const key = address.slice(FRAGMENT_PREFIX.length);
  const entry = siteMap.fragments[key];
  if (!entry) return null;
  const languages = context.languages.languages;
  const folder = key.includes('/') ? key.split('/')[0] : null;
  const language = (folder && languages.find((l) => l.prefix === `/${folder}/`)) || languages[0];
  const page = { fileId: entry.fileId, path: key, address, local: '/', slug: key.split('/').pop(), language: language.tag, fragment: key };
  return { page, settingsEntry: siteMap.fragmentSettings[key] || null };
}

/**
 * fragmentTemplate(context, key) -> the fragment's own template, its container framed as the
 * templates place that fragment (its element, fragment-<place>), so the theme styles it as on the pages
 */
function fragmentTemplate(context, key) {
  const name = key.split('/').pop();
  const place = Object.values(context.templates || {})
    .flatMap((t) => t.structure)
    .find((n) => n.type === 'fragment' && n.fragment === name);
  if (!place) return FRAGMENT_TEMPLATE;
  return { ...FRAGMENT_TEMPLATE, structure: [{ ...FRAGMENT_TEMPLATE.structure[0], element: place.element || 'div', frame: place.id }] };
}

/** targetTemplate(context, page, properties) -> the template that frames a page, or a fragment's own */
const targetTemplate = (context, page, properties) => (page.fragment ? { template: fragmentTemplate(context, page.fragment), warnings: [] } : templateFor(context, page, properties));

module.exports = { FRAGMENT_PREFIX, FRAGMENT_CONTAINER, FRAGMENT_TEMPLATE, isFragmentAddress, fragmentAt, targetTemplate };
