'use strict';

/**
 * A site built from scratch and through a sequence of incremental builds, the output of both
 * after each step (spec 056, the guarantee every later phase keeps): the incremental output is
 * kept as the service keeps it (workspace-fs.js applyRelease: a full build starts again, any
 * other is written over the last one, and a removed page's index.html goes).
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFilesStore } = require('../src/files-store');
const { starterFolder, writeFolder } = require('../src/files-site');
const { build } = require('../src/pipeline');

const NOW = new Date('2026-12-01T12:00:00Z');
const TEXT_KEYS = new Set(['p', 'text']);

/** The first text of a component or paragraph in a page file, changed in place; false when none. */
function changeText(model) {
  let done = false;
  const walk = (value, key) => {
    if (done || value === null) return value;
    if (typeof value === 'string' && TEXT_KEYS.has(key)) {
      done = true;
      return `${value} (changed)`;
    }
    if (Array.isArray(value)) return value.map((v) => walk(v, key));
    if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
    return value;
  };
  const content = walk(model.content, 'content');
  return done ? { ...model, content } : null;
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const firstJson = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json' && f !== '404.json').sort()[0];

/** The steps of the sequence on a site folder: each changes the folder and says what it did. */
function steps(dir, language) {
  const pages = path.join(dir, 'content', 'pages', language);
  const fragments = path.join(dir, 'content', 'fragments', language);
  const page = firstJson(pages);
  const all = path.join(dir, 'content', 'pages');
  const folder = fs.readdirSync(pages).map((name) => path.join(pages, name)).find((dir) => fs.statSync(dir).isDirectory() && firstJson(dir));
  const otherLanguages = fs.readdirSync(all).filter((name) => name !== language && fs.statSync(path.join(all, name)).isDirectory()).map((name) => path.join(all, name));
  return [
    ['fragment text', () => {
      const file = path.join(fragments, firstJson(fragments));
      writeJson(file, changeText(readJson(file)));
    }],
    ['page text', () => {
      const file = path.join(pages, page);
      writeJson(file, changeText(readJson(file)));
    }],
    ['page added', () => fs.copyFileSync(path.join(pages, page), path.join(pages, 'added.json'))],
    // the same page in another language: the first one's switcher and head now name it
    ['translation added', () => {
      for (const other of otherLanguages) fs.copyFileSync(path.join(pages, page), path.join(other, 'added.json'));
    }],
    ['page moved', () => fs.renameSync(path.join(pages, 'added.json'), path.join(pages, 'moved.json'))],
    // inside a folder a list or a submenu may show (a blog's posts)
    ['page added in a folder', () => {
      if (folder) fs.copyFileSync(path.join(folder, firstJson(folder)), path.join(folder, 'added.json'));
    }],
    ['page removed', () => {
      fs.rmSync(path.join(pages, 'moved.json'));
      if (folder) fs.rmSync(path.join(folder, 'added.json'));
      for (const other of otherLanguages) fs.rmSync(path.join(other, 'added.json'));
    }],
    ['page settings', () => {
      const file = path.join(dir, 'content', 'page-settings', language, page);
      const settings = fs.existsSync(file) ? readJson(file) : { properties: [['key', 'value']] };
      const rows = settings.properties.filter((r) => r[0] !== 'description');
      writeJson(file, { ...settings, properties: [...rows, ['description', 'A description changed by the sequence']] });
    }],
  ];
}

const asMap = (files) => new Map(files.map((f) => [f.path, Buffer.isBuffer(f.content) ? f.content : Buffer.from(String(f.content))]));

/**
 * buildSequence(pkg, { language }) -> [{ step, scratch: Map(path -> Buffer), incremental: Map, full, built: [address] }]
 * the first entry is the first build (both from scratch).
 */
async function buildSequence(pkg, { language = 'en' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seedpage-sequence-'));
  try {
    await writeFolder(dir, starterFolder(pkg, { domain: 'https://site.example', newId: counter() }));
    const run = (previousState) => build({ store: createFilesStore({ dir }), images: { enabled: false }, now: NOW, ...(previousState ? { previousState } : {}) });
    const first = await run();
    let kept = asMap(first.files);
    let state = first.state;
    const out = [{ step: 'first build', scratch: kept, incremental: kept }];
    for (const [name, change] of steps(dir, language)) {
      change();
      const next = await run(state);
      kept = next.report.full ? asMap(next.files) : new Map([...kept, ...asMap(next.files)]);
      for (const page of next.report.removed || []) kept.delete(`${page}index.html`);
      state = next.state;
      out.push({ step: name, scratch: asMap((await run()).files), incremental: kept, full: next.report.full, built: next.report.pages.map((p) => p.path).sort() });
    }
    return out;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function counter() {
  let n = 0;
  return () => `c${(n += 1).toString(16).padStart(6, '0')}`;
}

module.exports = { buildSequence, changeText };
