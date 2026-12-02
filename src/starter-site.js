'use strict';

/**
 * A starter package as an in-memory Drive site (the shape FakeDrive takes), so
 * the gallery and the tests build it with the normal pipeline, and the wizard
 * writes the same folders and files to a real Drive. `{site.name}` in any text
 * becomes the site's name.
 */

const { exampleDoc } = require('./example-doc');
const { driveSite, fileIdFor } = require('./drive-site');

/** Replaces `{site.name}` (and other `{key}`s of values) in every string of a value. */
function fill(value, values) {
  if (typeof value === 'string') return value.replace(/\{(site\.[a-z]+)\}/g, (whole, key) => (key in values ? values[key] : whole));
  if (Array.isArray(value)) return value.map((v) => fill(v, values));
  if (value && typeof value === 'object' && !Buffer.isBuffer(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, values)]));
  return value;
}

const COLOR = /^#[0-9a-f]{6}$/i;

const withRow = (rows, key, value) => {
  const [header = ['key', 'value'], ...rest] = rows || [];
  return rows?.some(([k]) => k === key) ? rows.map((row) => (row[0] === key ? [key, value, ...row.slice(2)] : row)) : [header, ...rest, [key, value]];
};

/**
 * The starter's content with the person's choices, the same for the preview and
 * for Drive: values.name in every text, values.tokens (a color combination of the theme) in its theme tab,
 * values.logo (an asset file name) as the logo, domain as the site's address.
 *   -> the package with conf.site customized
 */
function customize(pkg, values = {}, domain = null) {
  const tokens = Object.entries(values.tokens || {});
  if (!tokens.every(([key, value]) => /^color-[a-z-]+$/.test(key) && COLOR.test(value))) throw new Error('not a color combination');
  const filled = fill({ conf: pkg.conf, pages: pkg.pages, fragments: pkg.fragments, items: pkg.items || [], pageSettings: pkg.pageSettings, fragmentSettings: pkg.fragmentSettings, data: pkg.data }, { 'site.name': values.name || pkg.manifest.title });
  const site = { ...filled.conf.site };
  for (const [key, value] of tokens) site.theme = withRow(site.theme || [['token', 'value']], key, value);
  if (values.logo) site.site = withRow(site.site, 'logo', values.logo);
  if (domain) site.site = withRow(site.site, 'domain', domain);
  return { ...filled, conf: { ...filled.conf, site } };
}

/**
 * starterSite(pkg, { values, images, domain }) -> { rootId, files, docs, sheets, bytes }
 * values: see customize; images: { fileName: Buffer }; domain: the site address.
 */
function starterSite(pkg, { values = {}, images = {}, domain = null } = {}) {
  const id = `STARTER_${pkg.manifest.name}`.replace(/[^A-Za-z0-9_-]/g, '_');
  const filled = customize(pkg, values, domain);
  const docUrl = (fileId) => `https://docs.google.com/document/d/${fileId}/edit`;
  const hrefOf = (link) => (link.page ? docUrl(fileIdFor(id, 'pages', link.page)) : link.fragment ? docUrl(fileIdFor(id, 'fragments', link.fragment)) : link.href);
  const imageUri = (file) => `https://drive.google.com/file/d/${fileIdFor(id, 'asset', file)}/view`;
  const docOf = (model) => exampleDoc({ documentId: '', title: model.title, blocks: model.content || [], imageUri, hrefOf });
  const site = driveSite({
    id,
    conf: { site: filled.conf.site, templates: filled.conf.templates, models: filled.conf.models || {}, ...(filled.conf.policies ? { policies: filled.conf.policies } : {}), ...(filled.conf.resources ? { resources: filled.conf.resources } : {}) },
    content: {
      pages: Object.fromEntries(filled.pages.map((p) => [p.path, docOf(p.model)])),
      pageSettings: filled.pageSettings,
      fragments: Object.fromEntries(filled.fragments.map((f) => [f.path, docOf(f.model)])),
      fragmentSettings: filled.fragmentSettings,
      items: Object.fromEntries((filled.items || []).map((i) => [i.path, docOf(i.model)])),
      assets: images,
      data: Object.fromEntries(Object.entries(filled.data).map(([p, items]) => [p, Buffer.from(JSON.stringify(items))])),
      ...(pkg.tags ? { tags: pkg.tags } : {}),
    },
  });
  return site;
}

module.exports = { starterSite, fill, customize };
