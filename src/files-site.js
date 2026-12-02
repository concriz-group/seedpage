'use strict';

/**
 * A starter package as a site folder of readable files (files-store.js), writing one to disk,
 * and a site folder read back as a package (to move it into Google Drive). The same content the wizard writes to Drive; each component gets the id
 * the author interface keeps it by.
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { customize } = require('./starter-site');

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const isComponent = (block) => block && typeof block === 'object' && typeof block.name === 'string' && Array.isArray(block.rows);

/** A page model with an id on every component that has none. */
function withIds(model, newId) {
  return { ...model, content: (model.content || []).map((block) => (isComponent(block) && !block.id ? { ...block, id: newId() } : block)) };
}

/**
 * starterFolder(pkg, { values, images, domain, newId }) -> { "conf/site.json": text, ..., "content/assets/hero.jpg": Buffer }
 * values and domain as starter-site.js customize; images: { fileName: Buffer }.
 */
function starterFolder(pkg, { values = {}, images = {}, domain = null, newId = () => crypto.randomBytes(6).toString('hex') } = {}) {
  const filled = customize(pkg, values, domain);
  const files = { 'conf/site.json': json(filled.conf.site) };
  for (const [name, tabs] of Object.entries(filled.conf.templates || {})) files[`conf/templates/${name}.json`] = json(tabs);
  for (const [name, tabs] of Object.entries(filled.conf.models || {})) files[`conf/models/${name}.json`] = json(tabs);
  for (const p of filled.pages) files[`content/pages/${p.path}.json`] = json(withIds(p.model, newId));
  for (const f of filled.fragments) files[`content/fragments/${f.path}.json`] = json(withIds(f.model, newId));
  for (const i of filled.items || []) files[`content/items/${i.path}.json`] = json(withIds(i.model, newId));
  for (const [p, tabs] of Object.entries(filled.pageSettings || {})) files[`content/page-settings/${p}.json`] = json(tabs);
  for (const [p, tabs] of Object.entries(filled.fragmentSettings || {})) files[`content/fragment-settings/${p}.json`] = json(tabs);
  for (const [p, items] of Object.entries(filled.data || {})) files[`content/data/${p}.json`] = json(items);
  if (filled.conf.policies) files['conf/policies.json'] = json(filled.conf.policies);
  if (filled.conf.resources) files['conf/resources.json'] = json(filled.conf.resources);
  if (pkg.tags) files['content/tags.json'] = json(pkg.tags);
  for (const [name, bytes] of Object.entries(images)) files[`content/assets/${name}`] = bytes;
  return files;
}

// where each file of a site folder goes in a package: [pattern, (pkg, images, name, value) => void]
const PLACES = [
  [/^conf\/(site|policies|resources)\.json$/, (pkg, name, value) => (pkg.conf[name] = JSON.parse(value))],
  [/^conf\/templates\/(.+)\.json$/, (pkg, name, value) => (pkg.conf.templates[name] = JSON.parse(value))],
  [/^conf\/models\/(.+)\.json$/, (pkg, name, value) => (pkg.conf.models[name] = JSON.parse(value))],
  [/^content\/pages\/(.+)\.json$/, (pkg, name, value) => pkg.pages.push({ path: name, model: JSON.parse(value) })],
  [/^content\/fragments\/(.+)\.json$/, (pkg, name, value) => pkg.fragments.push({ path: name, model: JSON.parse(value) })],
  [/^content\/items\/(.+)\.json$/, (pkg, name, value) => pkg.items.push({ path: name, model: JSON.parse(value) })],
  [/^content\/page-settings\/(.+)\.json$/, (pkg, name, value) => (pkg.pageSettings[name] = JSON.parse(value))],
  [/^content\/fragment-settings\/(.+)\.json$/, (pkg, name, value) => (pkg.fragmentSettings[name] = JSON.parse(value))],
  [/^content\/data\/(.+)\.json$/, (pkg, name, value) => (pkg.data[name] = JSON.parse(value))],
  [/^content\/(tags)\.json$/, (pkg, name, value) => (pkg.tags = JSON.parse(value))],
];

/**
 * folderPackage(files) -> { pkg, images, blocked }: a site folder (files as readFolder gives them)
 * read back as a starter package, the inverse of starterFolder, so it can be written anywhere a
 * starter can (Google Drive). images: content/assets by path; blocked: files of conf/ or content/
 * that have no place in a package. Files at the top (README.md, .gitignore) are not the site's.
 */
function folderPackage(files) {
  const pkg = { manifest: { name: 'site', title: '' }, conf: { site: {}, templates: {}, models: {} }, pages: [], fragments: [], items: [], pageSettings: {}, fragmentSettings: {}, data: {} };
  const images = {};
  const blocked = [];
  for (const [rel, content] of Object.entries(files)) {
    if (!rel.includes('/')) continue;
    if (rel.startsWith('content/assets/')) {
      images[rel.slice('content/assets/'.length)] = Buffer.isBuffer(content) ? content : Buffer.from(content);
      continue;
    }
    const place = PLACES.find(([pattern]) => pattern.test(rel));
    if (!place) blocked.push(rel);
    else place[1](pkg, rel.match(place[0])[1], String(content));
  }
  const nameRow = (pkg.conf.site.site || []).find((row) => row[0] === 'name');
  pkg.manifest.title = nameRow ? String(nameRow[1]) : '';
  return { pkg, images, blocked: blocked.sort() };
}

// a site folder's own files: not Git's, not SeedPage's trash
const NOT_THE_SITE = new Set(['.git', '.trash']);

/** readFolder(dir) -> { "conf/site.json": Buffer, ... } every file of a site folder */
async function readFolder(dir, sub = '') {
  const out = {};
  for (const entry of await fs.readdir(path.join(dir, sub), { withFileTypes: true })) {
    if (!sub && NOT_THE_SITE.has(entry.name)) continue;
    const rel = sub ? `${sub}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(out, await readFolder(dir, rel));
    else out[rel] = await fs.readFile(path.join(dir, rel));
  }
  return out;
}

/** writeFolder(dir, files) -> the files written under dir, their folders made */
async function writeFolder(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, ...rel.split('/'));
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, content);
  }
}

module.exports = { starterFolder, writeFolder, withIds, folderPackage, readFolder };
